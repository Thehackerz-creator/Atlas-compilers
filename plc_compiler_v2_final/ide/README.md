# ATLAS PLC IDE

Web IDE for the PLC DSL compiler: edit ATLAS DSL, preview ladder rungs live, compile to
Structured Text / ladder / PLCopen XML, and run safety & diagnostics against the real C compiler.

## Prerequisites

1. Build the compiler in the repo root:

```bash
make debug
```

2. Node.js 18+ and npm.

## Run

```bash
cd ide
npm install
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The Vite dev server proxies `/api` to the compile
service on port `4177`.

## Features

| Area | Support |
|------|---------|
| DSL editor | Monaco with ATLAS syntax highlighting |
| Ladder | Live SVG rungs from DSL + compiled ladder export |
| Targets | Siemens, CODESYS, Rockwell |
| Formats | ST, ladder text, PLCopen XML |
| Safety | IEC 61508 report panel (`--safety`) |
| Diagnostics | Quality JSON panel |
| Industrial | Full `--industrial` hardening profile |
| Projects | `examples/` + `ide/workspace/` |
| Logic blocks | Snippet palette (IF, timer, CASE, state machine, …) |
| Themes | Dark, light, industrial grey |

## Production build

```bash
npm run build
npm run server   # serve API only; host dist/ with any static file server
```

## Architecture

```text
Browser (React + Monaco)
  → /api/compile → Node server → plc_compiler_debug
  → ST + ladder + PLCopen + safety + diagnostics artifacts
```

See also [`docs/ATLAS_IDE_PRODUCT_PLAN.md`](../docs/ATLAS_IDE_PRODUCT_PLAN.md) for the long-term roadmap
(LSP, drag-and-drop blocks, sign-off workflows, PLC upload connectors).
