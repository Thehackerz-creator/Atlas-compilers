import type { ProjectFile } from "../lib/types";
import { SNIPPETS } from "../lib/dslLanguage";

interface Props {
  files: ProjectFile[];
  activePath: string | null;
  onOpen: (path: string) => void;
  onInsert: (text: string) => void;
}

export function Sidebar({ files, activePath, onOpen, onInsert }: Props) {
  const groups = ["examples", "workspace"] as const;

  return (
    <aside className="sidebar">
      <div className="sidebar-header">Project</div>
      <div className="file-list">
        {groups.map((g) => {
          const items = files.filter((f) => f.group === g);
          if (!items.length) return null;
          return (
            <div key={g}>
              <div className="file-group">{g}</div>
              {items.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  className={`file-item ${activePath === f.path ? "active" : ""}`}
                  onClick={() => onOpen(f.path)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div className="sidebar-header">Logic blocks</div>
      <div className="palette">
        {SNIPPETS.map((s) => (
          <button key={s.label} type="button" onClick={() => onInsert(s.insert)}>
            {s.label}
            <small>{s.detail}</small>
          </button>
        ))}
      </div>
    </aside>
  );
}
