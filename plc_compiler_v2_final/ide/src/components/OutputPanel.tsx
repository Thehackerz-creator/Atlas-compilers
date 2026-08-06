import { useMemo } from "react";
import { LadderView } from "./LadderView";
import { SafetyPanel, DiagnosticsPanel, LogPanel } from "./ReportPanels";
import type { CompileResult } from "../lib/types";
import { parseLadderOutput } from "../lib/ladderParser";

export type RightTab =
  | "st"
  | "ladder"
  | "plcopen"
  | "safety"
  | "diagnostics"
  | "log";

interface Props {
  tab: RightTab;
  onTab: (t: RightTab) => void;
  result: CompileResult | null;
  compiling: boolean;
  compiledLadder: string;
}

export function OutputPanel({
  tab,
  onTab,
  result,
  compiling,
  compiledLadder,
}: Props) {
  const compiledRungs = useMemo(
    () => parseLadderOutput(compiledLadder),
    [compiledLadder],
  );

  const tabs: { id: RightTab; label: string }[] = [
    { id: "st", label: "Structured Text" },
    { id: "ladder", label: "Ladder (text)" },
    { id: "plcopen", label: "PLCopen XML" },
    { id: "safety", label: "Safety" },
    { id: "diagnostics", label: "Diagnostics" },
    { id: "log", label: "Log" },
  ];

  let body: JSX.Element;
  switch (tab) {
    case "st":
      body = result?.outputs?.st ? (
        <pre className="code-view">{result.outputs.st}</pre>
      ) : (
        <div className="empty-hint">Compile to generate Structured Text.</div>
      );
      break;
    case "ladder":
      body = compiledLadder ? (
        <>
          <LadderView rungs={compiledRungs} mode="compiled" />
          <details style={{ padding: "0 1rem 1rem" }}>
            <summary style={{ cursor: "pointer", color: "var(--text-muted)" }}>
              Raw ladder export
            </summary>
            <pre className="code-view">{compiledLadder}</pre>
          </details>
        </>
      ) : (
        <div className="empty-hint">Compile to generate ladder output.</div>
      );
      break;
    case "plcopen":
      body = result?.outputs?.plcopen ? (
        <pre className="code-view">{result.outputs.plcopen}</pre>
      ) : (
        <div className="empty-hint">Compile to generate PLCopen XML.</div>
      );
      break;
    case "safety":
      body = <SafetyPanel result={result} compiling={compiling} />;
      break;
    case "diagnostics":
      body = <DiagnosticsPanel result={result} compiling={compiling} />;
      break;
    default:
      body = <LogPanel result={result} compiling={compiling} />;
  }

  return (
    <aside className="right-panel">
      <div className="tab-bar">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? "active" : ""}
            onClick={() => onTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="tab-body">{body}</div>
    </aside>
  );
}
