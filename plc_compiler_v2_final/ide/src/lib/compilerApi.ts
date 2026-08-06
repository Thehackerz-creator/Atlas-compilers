import type { CompileOptions, CompileResult, ProjectFile } from "./types";

const API = "/api";

export async function fetchHealth(): Promise<{ ok: boolean; compiler: boolean }> {
  const r = await fetch(`${API}/health`);
  return r.json();
}

export async function fetchProjects(): Promise<ProjectFile[]> {
  const r = await fetch(`${API}/projects`);
  const data = await r.json();
  return data.files ?? [];
}

export async function fetchFile(path: string): Promise<string> {
  const r = await fetch(`${API}/file?path=${encodeURIComponent(path)}`);
  const data = await r.json();
  return data.content ?? "";
}

export async function saveFile(name: string, content: string): Promise<string> {
  const r = await fetch(`${API}/save`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, content }),
  });
  const data = await r.json();
  return data.path;
}

export async function compileSource(opts: CompileOptions): Promise<CompileResult> {
  const r = await fetch(`${API}/compile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(opts),
  });
  return r.json();
}

export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
