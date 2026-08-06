/**
 * ATLAS IDE compile API — invokes plc_compiler_debug from repo root.
 */
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import http from "node:http";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const WORKSPACE = path.join(REPO_ROOT, "ide", "workspace");
const EXAMPLES = path.join(REPO_ROOT, "examples");
const PORT = 4177;

function compilerPath() {
  const debug = path.join(REPO_ROOT, "plc_compiler_debug");
  const release = path.join(REPO_ROOT, "plc_compiler");
  return fs.access(debug).then(() => debug).catch(() => release);
}

function extForFormat(format) {
  if (format === "ladder") return ".ladder";
  if (format === "plcopen") return ".xml";
  return ".st";
}

function runCompiler(bin, args) {
  const r = spawnSync(bin, args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
  return {
    ok: r.status === 0,
    status: r.status ?? 1,
    stdout: r.stdout || "",
    stderr: r.stderr || "",
  };
}

async function compileJob(body) {
  const bin = await compilerPath().catch(() => null);
  if (!bin) {
    return {
      ok: false,
      error: "Compiler not built. Run `make debug` in the project root.",
    };
  }

  const source = body.source ?? "";
  const target = body.target ?? "siemens";
  const format = body.format ?? "st";
  const safety = !!body.safety;
  const optimize = !!body.optimize;
  const diagnostics = !!body.diagnostics;
  const industrial = !!body.industrial;
  const sim = !!body.sim;
  const deterministic = !!body.deterministic;

  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "atlas-ide-"));
  const base = path.join(tmp, "program");
  const srcPath = `${base}.dsl`;
  const outPath = `${base}${extForFormat(format)}`;
  const safetyReport = path.join(tmp, "safety.txt");
  const diagReport = path.join(tmp, "diagnostics.json");
  const secReport = path.join(tmp, "security.json");

  await fs.writeFile(srcPath, source, "utf8");

  const args = [
    srcPath,
    outPath,
    "--target",
    target,
    "--format",
    format,
    "--quiet",
    "--no-print-output",
    "--allow-overwrite",
  ];
  if (safety) {
    args.push("--safety", "--safety-report", safetyReport);
  }
  if (optimize) args.push("--optimize");
  if (diagnostics) {
    args.push(
      "--diagnostics",
      "--diagnostics-report",
      diagReport,
      "--diagnostics-format",
      "json",
    );
  }
  if (industrial) args.push("--industrial");
  if (sim) args.push("--sim");
  if (deterministic) args.push("--deterministic");
  if (body.securityReport) {
    args.push("--security-report", secReport);
  }

  const primary = runCompiler(bin, args);

  let stText = "";
  let ladderText = "";
  let plcopenText = "";
  if (primary.ok || (await fileExists(outPath))) {
    const mainOut = await fs.readFile(outPath, "utf8").catch(() => "");
    if (format === "st") stText = mainOut;
    else if (format === "ladder") ladderText = mainOut;
    else plcopenText = mainOut;
  }

  if (format !== "st") {
    const stOut = `${base}.st`;
    const stRun = runCompiler(bin, [
      srcPath,
      stOut,
      "--target",
      target,
      "--format",
      "st",
      "--quiet",
      "--no-print-output",
      "--allow-overwrite",
      ...(safety ? ["--safety"] : []),
      ...(optimize ? ["--optimize"] : []),
    ]);
    if (stRun.ok || (await fileExists(stOut))) {
      stText = await fs.readFile(stOut, "utf8").catch(() => stText);
    }
  }

  if (format !== "ladder") {
    const ladOut = `${base}.ladder`;
    runCompiler(bin, [
      srcPath,
      ladOut,
      "--target",
      target,
      "--format",
      "ladder",
      "--quiet",
      "--no-print-output",
      "--allow-overwrite",
    ]);
    ladderText = await fs.readFile(ladOut, "utf8").catch(() => ladderText);
  }

  if (format !== "plcopen") {
    const xmlOut = `${base}.xml`;
    runCompiler(bin, [
      srcPath,
      xmlOut,
      "--target",
      target,
      "--format",
      "plcopen",
      "--quiet",
      "--no-print-output",
      "--allow-overwrite",
    ]);
    plcopenText = await fs.readFile(xmlOut, "utf8").catch(() => plcopenText);
  }

  const safetyText = await fs.readFile(safetyReport, "utf8").catch(() => "");
  const diagnosticsText = await fs.readFile(diagReport, "utf8").catch(() => "");
  const securityText = await fs.readFile(secReport, "utf8").catch(() => "");
  const logText = await fs.readFile(path.join(REPO_ROOT, "plc_compiler.log"), "utf8").catch(() => "");

  await fs.rm(tmp, { recursive: true, force: true }).catch(() => {});

  return {
    ok: primary.ok,
    status: primary.status,
    stdout: primary.stdout,
    stderr: primary.stderr,
    outputs: { st: stText, ladder: ladderText, plcopen: plcopenText },
    safetyReport: safetyText,
    diagnosticsJson: diagnosticsText,
    securityJson: securityText,
    logTail: logText.split("\n").slice(-80).join("\n"),
  };
}

async function fileExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function listDsl(dir, prefix = "") {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const out = [];
  for (const e of entries) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await listDsl(full, rel)));
    } else if (e.name.endsWith(".dsl")) {
      out.push({ path: rel, label: e.name, group: prefix || "root" });
    }
  }
  return out;
}

function safeReadPath(requested, roots) {
  const normalized = path.normalize(requested).replace(/^(\.\.(\/|\\|$))+/, "");
  for (const root of roots) {
    const full = path.join(root, normalized);
    if (full.startsWith(root) && !full.includes("..")) return full;
  }
  return null;
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);

  try {
    if (url.pathname === "/api/health" && req.method === "GET") {
      const bin = await compilerPath().catch(() => null);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, compiler: !!bin, repo: REPO_ROOT }));
      return;
    }

    if (url.pathname === "/api/projects" && req.method === "GET") {
      await fs.mkdir(WORKSPACE, { recursive: true });
      const examples = (await listDsl(EXAMPLES)).map((f) => ({
        ...f,
        group: "examples",
        path: `examples/${f.path}`,
      }));
      const workspace = (await listDsl(WORKSPACE)).map((f) => ({
        ...f,
        group: "workspace",
        path: `workspace/${f.path}`,
      }));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ files: [...examples, ...workspace] }));
      return;
    }

    if (url.pathname === "/api/file" && req.method === "GET") {
      const rel = url.searchParams.get("path") || "";
      const full =
        safeReadPath(rel.replace(/^examples\//, ""), [EXAMPLES]) ||
        safeReadPath(rel.replace(/^workspace\//, ""), [WORKSPACE]);
      if (!full) {
        res.writeHead(400);
        res.end("Invalid path");
        return;
      }
      const content = await fs.readFile(full, "utf8");
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ path: rel, content }));
      return;
    }

    if (url.pathname === "/api/save" && req.method === "POST") {
      const body = await readBody(req);
      const name = (body.name || "untitled.dsl").replace(/[^\w.\-]/g, "_");
      await fs.mkdir(WORKSPACE, { recursive: true });
      const full = path.join(WORKSPACE, name);
      await fs.writeFile(full, body.content ?? "", "utf8");
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, path: `workspace/${name}` }));
      return;
    }

    if (url.pathname === "/api/compile" && req.method === "POST") {
      const body = await readBody(req);
      const result = await compileJob(body);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result));
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  } catch (e) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: String(e) }));
  }
});

await fs.mkdir(WORKSPACE, { recursive: true });
server.listen(PORT, "127.0.0.1", () => {
  console.log(`ATLAS IDE API http://127.0.0.1:${PORT} (repo: ${REPO_ROOT})`);
});
