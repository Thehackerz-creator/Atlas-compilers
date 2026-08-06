import type { LadderRung } from "../lib/types";

function ContactSymbol({ x, label }: { x: number; label: string }) {
  const w = Math.max(56, label.length * 6.5);
  return (
    <g transform={`translate(${x}, 24)`}>
      <line x1={0} y1={12} x2={8} y2={12} stroke="var(--ladder-wire)" strokeWidth={2} />
      <rect
        x={8}
        y={2}
        width={w}
        height={20}
        rx={3}
        fill="var(--bg-input)"
        stroke="var(--ladder-rail)"
        strokeWidth={1.5}
      />
      <text
        x={8 + w / 2}
        y={15}
        textAnchor="middle"
        fontSize={9}
        fill="var(--text)"
        fontFamily="var(--font-mono)"
      >
        {label.length > 18 ? `${label.slice(0, 16)}…` : label}
      </text>
      <line x1={8 + w} y1={12} x2={8 + w + 8} y2={12} stroke="var(--ladder-wire)" strokeWidth={2} />
    </g>
  );
}

function CoilSymbol({ x, label, nc }: { x: number; label: string; nc: boolean }) {
  const w = Math.max(48, label.length * 6);
  return (
    <g transform={`translate(${x}, 24)`}>
      <line x1={0} y1={12} x2={10} y2={12} stroke="var(--ladder-wire)" strokeWidth={2} />
      <circle
        cx={10 + w / 2}
        cy={12}
        r={14}
        fill="none"
        stroke="var(--ladder-coil)"
        strokeWidth={2}
        strokeDasharray={nc ? "4 3" : undefined}
      />
      <text
        x={10 + w / 2}
        y={15}
        textAnchor="middle"
        fontSize={9}
        fill="var(--text)"
        fontFamily="var(--font-mono)"
      >
        {label}
      </text>
      <line x1={10 + w} y1={12} x2={10 + w + 10} y2={12} stroke="var(--ladder-wire)" strokeWidth={2} />
    </g>
  );
}

function RungSvg({ rung }: { rung: LadderRung }) {
  let x = 16;
  const parts: JSX.Element[] = [];
  for (const c of rung.contacts) {
    parts.push(<ContactSymbol key={`${rung.id}-c-${x}`} x={x} label={c.label} />);
    x += Math.max(80, c.label.length * 7 + 40);
  }
  for (const coil of rung.coils) {
    parts.push(<CoilSymbol key={`${rung.id}-o-${x}`} x={x} label={coil.label} nc={coil.nc} />);
    x += Math.max(90, coil.label.length * 7 + 50);
  }
  const width = Math.max(320, x + 24);
  return (
    <svg className="ladder-svg" width={width} height={72} aria-label={rung.title}>
      <line x1={8} y1={36} x2={width - 8} y2={36} stroke="var(--ladder-rail)" strokeWidth={3} />
      {parts}
    </svg>
  );
}

export function LadderView({ rungs, mode }: { rungs: LadderRung[]; mode: "live" | "compiled" }) {
  if (!rungs.length) {
    return (
      <div className="empty-hint">
        No ladder rungs yet. Add IF/THEN rules in the DSL editor
        {mode === "compiled" ? " and compile" : ""}.
      </div>
    );
  }
  return (
    <div className="ladder-scroll">
      <p style={{ margin: "0 0 0.75rem", fontSize: "0.78rem", color: "var(--text-muted)" }}>
        {mode === "live"
          ? "Live ladder preview (parsed from DSL). Compile for vendor-accurate rungs."
          : "Compiled ladder rungs from IEC 61131-3 generator."}
      </p>
      {rungs.map((r) => (
        <article className="ladder-rung" key={r.id}>
          <h4>
            {r.title}
            {r.line > 0 ? ` · line ${r.line}` : ""}
          </h4>
          <div className="ladder-svg-wrap">
            <RungSvg rung={r} />
          </div>
        </article>
      ))}
    </div>
  );
}
