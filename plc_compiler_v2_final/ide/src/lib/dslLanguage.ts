import type { Monaco } from "@monaco-editor/react";

const KEYWORDS = [
  "IF",
  "THEN",
  "ELSE",
  "END",
  "WHILE",
  "DO",
  "CASE",
  "OF",
  "DEFAULT",
  "END_CASE",
  "VAR_INPUT",
  "VAR_OUTPUT",
  "VAR",
  "END_VAR",
  "STRUCT",
  "END_STRUCT",
  "FUNCTION_BLOCK",
  "END_FUNCTION_BLOCK",
  "STATE_MACHINE",
  "END_STATE_MACHINE",
  "STATE",
  "END",
  "TRANSITION",
  "TO",
  "ENTRY",
  "EXIT",
  "ASSERT",
  "USE",
  "CONST",
  "PRE",
  "POST",
  "AND",
  "OR",
  "NOT",
  "FOR",
  "SECONDS",
  "MINUTES",
  "MILLISECONDS",
  "ON",
  "OFF",
  "SI",
  "ENTONCES",
  "SINO",
  "FIN",
];

export function registerAtlasLanguage(monaco: Monaco) {
  const id = "atlas-dsl";
  if (monaco.languages.getLanguages().some((l) => l.id === id)) return id;

  monaco.languages.register({ id });

  monaco.languages.setMonarchTokensProvider(id, {
    keywords: KEYWORDS,
    tokenizer: {
      root: [
        [/\/\/.*$/, "comment"],
        [/#.*$/, "comment"],
        [/\/\*[\s\S]*?\*\//, "comment"],
        [/\/{3}.*/, "comment.doc"],
        [/\b\d+(\.\d+)?\b/, "number"],
        [
          /[a-zA-Z_\u0080-\uFFFF][\w\u0080-\uFFFF]*/,
          {
            cases: {
              "@keywords": "keyword",
              "@default": "identifier",
            },
          },
        ],
        [/[=!<>]=?|[:]/, "operator"],
        [/[@][A-Z0-9]+/, "annotation"],
      ],
    },
  });

  monaco.languages.setLanguageConfiguration(id, {
    comments: {
      lineComment: "#",
      blockComment: ["/*", "*/"],
    },
    brackets: [
      ["(", ")"],
      ["[", "]"],
    ],
    autoClosingPairs: [
      { open: "(", close: ")" },
      { open: "[", close: "]" },
      { open: '"', close: '"' },
    ],
  });

  return id;
}

export const SNIPPETS: { label: string; detail: string; insert: string }[] = [
  {
    label: "IF / THEN / ELSE",
    detail: "Basic interlock",
    insert:
      "IF sensor = ON THEN output = ON ELSE output = OFF END\n",
  },
  {
    label: "Timer rule",
    detail: "TON-guarded condition",
    insert:
      "IF switch = ON FOR 5 SECONDS THEN motor = ON ELSE motor = OFF END\n",
  },
  {
    label: "VAR_OUTPUT @CRITICAL",
    detail: "Safety annotation",
    insert:
      "VAR_OUTPUT\n  drive_enable : BOOL @CRITICAL\n  e_stop_relay : BOOL @ESTOP\nEND_VAR\n",
  },
  {
    label: "WHILE loop",
    detail: "Scan loop body",
    insert:
      "WHILE system_active = ON DO\n  IF temp >= 95 THEN cooling = ON END\nEND\n",
  },
  {
    label: "CASE",
    detail: "Multi-state selector",
    insert:
      "CASE mode OF\n  1: motor = ON; fan = OFF\n  2: motor = ON; fan = ON\n  DEFAULT: motor = OFF; fan = OFF\nEND_CASE\n",
  },
  {
    label: "STATE_MACHINE",
    detail: "Industrial sequencer",
    insert:
      "STATE_MACHINE MixerControl\n  STATE Idle\n    ENTRY motor = OFF\n    TRANSITION TO Running IF start = ON\n  END\n  STATE Running\n    ENTRY motor = ON\n    TRANSITION TO Idle IF stop = ON\n  END\nEND_STATE_MACHINE\n",
  },
];
