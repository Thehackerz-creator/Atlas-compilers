import type { LadderRung, LadderContact } from "./types";

/** Parse compiler ladder textual output into drawable rungs. */
export function parseLadderOutput(text: string): LadderRung[] {
  const rungs: LadderRung[] = [];
  const blocks = text.split(/;;\s*RUNG\s+/i).slice(1);

  for (const block of blocks) {
    const header = block.match(/^(\d+)[^\n]*\n/);
    const rungNo = header ? header[1] : String(rungs.length + 1);
    const lineMatch = block.match(/\[line\s+(\d+)\]/i);
    const line = lineMatch ? parseInt(lineMatch[1], 10) : 0;

    const contacts: LadderContact[] = [];
    const coils: { label: string; nc: boolean }[] = [];

    for (const rawLine of block.split("\n")) {
      const lineTrim = rawLine.trim();
      if (!lineTrim.startsWith(";;")) continue;
      const body = lineTrim.slice(2).trim();

      const contactRe = /\|--\[([^\]]+)\]--/g;
      let m;
      while ((m = contactRe.exec(body)) !== null) {
        contacts.push({ kind: "contact", label: m[1].trim() });
      }

      if (body.includes("+--")) {
        contacts.push({ kind: "branch", label: "OR branch", parallel: true });
      }

      const ton = body.match(/\[TON\s+([^\s]+)\s+PT=([^\]]+)\]/i);
      if (ton) {
        contacts.push({ kind: "timer", label: `TON ${ton[1]} PT=${ton[2]}` });
      }

      const coilRe = /--\(\s*([^/)]+)\s*\)--/g;
      while ((m = coilRe.exec(body)) !== null) {
        coils.push({ label: m[1].trim(), nc: false });
      }
      const ncCoilRe = /--\(\/([^/]+)\/\)--/g;
      while ((m = ncCoilRe.exec(body)) !== null) {
        coils.push({ label: m[1].trim(), nc: true });
      }
      const mov = body.match(/\[MOV\s+([^->]+)->([^\]]+)\]/);
      if (mov) {
        coils.push({ label: `${mov[2].trim()} := ${mov[1].trim()}`, nc: false });
      }
    }

    if (contacts.length || coils.length) {
      rungs.push({
        id: rungNo,
        line,
        title: `Rung ${rungNo}`,
        contacts,
        coils,
        raw: block,
      });
    }
  }
  return rungs;
}

/** Lightweight live preview from DSL IF rules (before compile). */
export function previewRungsFromDsl(source: string): LadderRung[] {
  const rungs: LadderRung[] = [];
  const re =
    /IF\s+(.+?)\s+THEN\s+(.+?)(?:\s+ELSE\s+(.+?))?\s+END/gi;
  let m;
  let idx = 1;
  while ((m = re.exec(source)) !== null) {
    const cond = m[1].replace(/\s+FOR\s+.+/i, "").trim();
    const thenActs = m[2].split(";").map((s) => s.trim()).filter(Boolean);
    const elseActs = m[3]?.split(";").map((s) => s.trim()).filter(Boolean) ?? [];

    const timer = /FOR\s+(\d+)\s+(SECONDS|MINUTES|MILLISECONDS)/i.exec(m[1]);
    const contacts: LadderContact[] = [
      { kind: "contact", label: cond },
    ];
    if (timer) {
      contacts.push({
        kind: "timer",
        label: `TON PT=${timer[1]} ${timer[2]}`,
      });
    }

    const coils = thenActs
      .filter((a) => /=/.test(a))
      .map((a) => {
        const [v, val] = a.split("=").map((x) => x.trim());
        const nc = /off|false/i.test(val);
        return { label: v, nc };
      });

    rungs.push({
      id: String(idx++),
      line: 0,
      title: `Preview ${idx - 1}`,
      contacts,
      coils,
      raw: m[0],
    });

    if (elseActs.length) {
      rungs.push({
        id: `${idx - 1}-E`,
        line: 0,
        title: `Preview ${idx - 1} (ELSE)`,
        contacts: [{ kind: "contact", label: `NOT (${cond})` }],
        coils: elseActs
          .filter((a) => /=/.test(a))
          .map((a) => {
            const [v, val] = a.split("=").map((x) => x.trim());
            return { label: v, nc: /off|false/i.test(val) };
          }),
        raw: "",
      });
    }
  }
  return rungs;
}
