import { useCallback, useEffect, useMemo, useState } from "react";
import { Sidebar } from "./Sidebar";
import { EditorPanel } from "./EditorPanel";
import { OutputPanel, type RightTab } from "./OutputPanel";
import { LadderView } from "./LadderView";
import {
  compileSource,
  downloadText,
  fetchFile,
  fetchHealth,
  fetchProjects,
  saveFile,
} from "../lib/compilerApi";
import { previewRungsFromDsl } from "../lib/ladderParser";
import type {
  CompileOptions,
  CompileResult,
  OutputFormat,
  PLCTarget,
  ProjectFile,
  ThemeId,
} from "../lib/types";
import "../styles/app.css";

const DEFAULT_SOURCE = `# ATLAS PLC program
IF switch = ON FOR 5 SECONDS THEN motor = ON ELSE motor = OFF END
IF temp >= 50 AND switch = ON THEN fan = ON ELSE fan = OFF END
IF e_stop = ON THEN motor = OFF ELSE motor = ON END
`;

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    return (localStorage.getItem("atlas-theme") as ThemeId) || "dark";
  });
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [source, setSource] = useState(DEFAULT_SOURCE);
  const [target, setTarget] = useState<PLCTarget>("siemens");
  const [format, setFormat] = useState<OutputFormat>("st");
  const [safety, setSafety] = useState(true);
  const [optimize, setOptimize] = useState(true);
  const [diagnostics, setDiagnostics] = useState(true);
  const [industrial, setIndustrial] = useState(false);
  const [sim, setSim] = useState(false);
  const [deterministic, setDeterministic] = useState(false);
  const [compiling, setCompiling] = useState(false);
  const [result, setResult] = useState<CompileResult | null>(null);
  const [rightTab, setRightTab] = useState<RightTab>("st");
  const [compilerReady, setCompilerReady] = useState(false);
  const [status, setStatus] = useState("Ready");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("atlas-theme", theme);
  }, [theme]);

  useEffect(() => {
    fetchHealth().then((h) => setCompilerReady(h.compiler));
    fetchProjects().then(setFiles);
  }, []);

  const liveRungs = useMemo(() => previewRungsFromDsl(source), [source]);
  const compiledLadder = result?.outputs?.ladder ?? "";

  const openFile = useCallback(async (path: string) => {
    try {
      const content = await fetchFile(path);
      setSource(content);
      setActivePath(path);
      setStatus(`Opened ${path}`);
    } catch {
      setStatus(`Failed to open ${path}`);
    }
  }, []);

  const insertSnippet = useCallback((text: string) => {
    setSource((s) => (s.endsWith("\n") ? s + text : `${s}\n${text}`));
  }, []);

  const runCompile = useCallback(async () => {
    setCompiling(true);
    setStatus("Compiling…");
    const opts: CompileOptions = {
      source,
      target,
      format,
      safety,
      optimize,
      diagnostics,
      industrial,
      sim,
      deterministic,
      securityReport: industrial,
    };
    try {
      const res = await compileSource(opts);
      setResult(res);
      if (res.ok) {
        setStatus(`Compile OK (${target} / ${format})`);
        if (format === "ladder") setRightTab("ladder");
        else setRightTab("st");
      } else {
        setStatus(res.error || res.stderr || `Compile failed (${res.status})`);
      }
    } catch (e) {
      setStatus(String(e));
    } finally {
      setCompiling(false);
    }
  }, [
    source,
    target,
    format,
    safety,
    optimize,
    diagnostics,
    industrial,
    sim,
    deterministic,
  ]);

  const onSave = useCallback(async () => {
    const name = activePath?.split("/").pop() || "untitled.dsl";
    const path = await saveFile(name, source);
    setActivePath(path);
    const list = await fetchProjects();
    setFiles(list);
    setStatus(`Saved ${path}`);
  }, [activePath, source]);

  const exportActive = useCallback(() => {
    if (rightTab === "ladder" && compiledLadder) {
      downloadText("program.ladder", compiledLadder);
    } else if (rightTab === "plcopen" && result?.outputs?.plcopen) {
      downloadText("program.xml", result.outputs.plcopen);
    } else if (result?.outputs?.st) {
      downloadText("program.st", result.outputs.st);
    }
  }, [rightTab, compiledLadder, result]);

  return (
    <div className="app-shell">
      <header className="toolbar">
        <div className="brand">
          ATLAS <span>PLC IDE</span>
        </div>
        <div className="toolbar-group">
          <label htmlFor="target">Target</label>
          <select
            id="target"
            value={target}
            onChange={(e) => setTarget(e.target.value as PLCTarget)}
          >
            <option value="siemens">Siemens TIA</option>
            <option value="codesys">CODESYS</option>
            <option value="rockwell">Rockwell</option>
          </select>
        </div>
        <div className="toolbar-group">
          <label htmlFor="format">Export</label>
          <select
            id="format"
            value={format}
            onChange={(e) => setFormat(e.target.value as OutputFormat)}
          >
            <option value="st">Structured Text</option>
            <option value="ladder">Ladder</option>
            <option value="plcopen">PLCopen XML</option>
          </select>
        </div>
        <div className="toolbar-group">
          <label htmlFor="theme">Theme</label>
          <select
            id="theme"
            value={theme}
            onChange={(e) => setTheme(e.target.value as ThemeId)}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="industrial">Industrial grey</option>
          </select>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={safety} onChange={(e) => setSafety(e.target.checked)} />
          Safety
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={optimize}
            onChange={(e) => setOptimize(e.target.checked)}
          />
          Optimize
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={diagnostics}
            onChange={(e) => setDiagnostics(e.target.checked)}
          />
          Diagnostics
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={industrial}
            onChange={(e) => setIndustrial(e.target.checked)}
          />
          Industrial
        </label>
        <label className="toggle">
          <input type="checkbox" checked={sim} onChange={(e) => setSim(e.target.checked)} />
          Sim
        </label>
        <button type="button" onClick={onSave}>
          Save
        </button>
        <button type="button" onClick={exportActive} disabled={!result?.ok}>
          Download
        </button>
        <button
          type="button"
          className="primary"
          onClick={runCompile}
          disabled={compiling || !compilerReady}
        >
          {compiling ? "Compiling…" : "Compile"}
        </button>
      </header>

      <div className="main-grid">
        <Sidebar
          files={files}
          activePath={activePath}
          onOpen={openFile}
          onInsert={insertSnippet}
        />
        <div className="center-column">
          <section className="editor-pane">
            <div className="pane-title">ATLAS DSL</div>
            <EditorPanel
              value={source}
              onChange={setSource}
              theme={theme}
            />
          </section>
          <section className="preview-pane">
            <div className="pane-title">Ladder diagram (live)</div>
            <LadderView rungs={liveRungs} mode="live" />
          </section>
        </div>
        <OutputPanel
          tab={rightTab}
          onTab={setRightTab}
          result={result}
          compiling={compiling}
          compiledLadder={compiledLadder}
        />
      </div>

      <footer className="status-bar">
        <span>{status}</span>
        <span>
          Compiler:{" "}
          <span className={`badge ${compilerReady ? "ok" : "fail"}`}>
            {compilerReady ? "ready" : "run make debug"}
          </span>
          {result?.ok != null && (
            <>
              {" "}
              · Last build:{" "}
              <span className={`badge ${result.ok ? "ok" : "fail"}`}>
                {result.ok ? "pass" : "fail"}
              </span>
            </>
          )}
        </span>
      </footer>
    </div>
  );
}
