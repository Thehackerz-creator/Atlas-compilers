import Editor, { OnMount } from "@monaco-editor/react";
import type { Monaco } from "@monaco-editor/react";
import { registerAtlasLanguage } from "../lib/dslLanguage";

interface Props {
  value: string;
  onChange: (v: string) => void;
  theme: string;
}

export function EditorPanel({ value, onChange, theme }: Props) {
  const onMount: OnMount = (editor, monaco: Monaco) => {
    const lang = registerAtlasLanguage(monaco);
    monaco.editor.setModelLanguage(editor.getModel()!, lang);
    editor.updateOptions({
      fontSize: 13,
      fontFamily: "IBM Plex Mono, monospace",
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      wordWrap: "on",
      padding: { top: 12 },
    });
  };

  return (
    <Editor
      height="100%"
      defaultLanguage="atlas-dsl"
      theme={theme === "light" ? "vs" : "vs-dark"}
      value={value}
      onChange={(v) => onChange(v ?? "")}
      onMount={onMount}
      options={{ automaticLayout: true }}
    />
  );
}
