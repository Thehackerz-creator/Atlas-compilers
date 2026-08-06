import type { CompileResult } from "../lib/types";

interface Props {
  result: CompileResult | null;
  compiling: boolean;
}

export function SafetyPanel({ result, compiling }: Props) {
  if (compiling) return <div className="report-block">Running safety analysis…</div>;
  const text = result?.safetyReport?.trim();
  if (!text) {
    return (
      <div className="empty-hint">
        Enable <strong>Safety</strong> on the toolbar and compile to generate an IEC 61508 report.
      </div>
    );
  }
  return <pre className="code-view">{text}</pre>;
}

export function DiagnosticsPanel({ result, compiling }: Props) {
  if (compiling) return <div className="report-block">Running diagnostics…</div>;
  const raw = result?.diagnosticsJson?.trim();
  if (!raw) {
    return (
      <div className="empty-hint">
        Enable <strong>Diagnostics</strong> and compile for quality metrics and lint findings.
      </div>
    );
  }
  try {
    const json = JSON.parse(raw);
    return (
      <div className="report-block">
        <p>
          Quality score:{" "}
          <strong>{json.quality_score ?? json.qualityScore ?? "—"}</strong> / 100
        </p>
        {Array.isArray(json.findings) && json.findings.length > 0 ? (
          <ul>
            {json.findings.slice(0, 20).map((f: { message?: string; category?: string }, i: number) => (
              <li key={i}>
                [{f.category}] {f.message}
              </li>
            ))}
          </ul>
        ) : (
          <pre className="code-view">{JSON.stringify(json, null, 2)}</pre>
        )}
      </div>
    );
  } catch {
    return <pre className="code-view">{raw}</pre>;
  }
}

export function LogPanel({ result }: Props) {
  const tail = result?.logTail?.trim();
  if (!tail) return <div className="empty-hint">Compile to append compiler log output.</div>;
  return <pre className="code-view">{tail}</pre>;
}
