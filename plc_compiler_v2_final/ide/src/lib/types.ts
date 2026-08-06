export type PLCTarget = "siemens" | "codesys" | "rockwell";
export type OutputFormat = "st" | "ladder" | "plcopen";
export type ThemeId = "dark" | "light" | "industrial";

export interface ProjectFile {
  path: string;
  label: string;
  group: string;
}

export interface CompileOptions {
  source: string;
  target: PLCTarget;
  format: OutputFormat;
  safety: boolean;
  optimize: boolean;
  diagnostics: boolean;
  industrial: boolean;
  sim: boolean;
  deterministic: boolean;
  securityReport: boolean;
}

export interface CompileResult {
  ok: boolean;
  status?: number;
  error?: string;
  stdout?: string;
  stderr?: string;
  outputs?: { st: string; ladder: string; plcopen: string };
  safetyReport?: string;
  diagnosticsJson?: string;
  securityJson?: string;
  logTail?: string;
}

export interface LadderContact {
  kind: "contact" | "timer" | "branch";
  label: string;
  parallel?: boolean;
}

export interface LadderRung {
  id: string;
  line: number;
  title: string;
  contacts: LadderContact[];
  coils: { label: string; nc: boolean }[];
  raw: string;
}
