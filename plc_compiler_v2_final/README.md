# PLC DSL Compiler v2.0

Industrial PLC compiler targeting IEC 61131-3 / IEC 61508.

It converts a compact human-readable DSL into:

- Structured Text
- Ladder-style textual output
- PLCopen XML

Supported vendor targets:

- Siemens TIA Portal
- CODESYS V3
- Rockwell Studio 5000

Supported deployment CPU profiles:

- x86_64 / x86
- ARMv7 / AArch64
- RISC-V RV32 / RV64
- PowerPC64, MIPS32, MIPS64, SPARC64
- WASM32 metadata profile

The compiler remains a PLC DSL compiler that emits IEC 61131-3 artifacts,
not a native GCC replacement. CPU profiles are used for deployment metadata,
security manifests, reproducible builds, and industrial review evidence.

---

## Quick Start

```bash
# Build a debug binary
make debug

# Compile the sample program
./plc_compiler_debug examples/program.dsl output.st

# Run the formal test suite
make formal_test
```

General CLI shape:

```bash
./plc_compiler_debug <input.dsl> <output> [flags]
```

---

## DSL Syntax

```text
# Simple IF / THEN / ELSE
IF sensor = ON THEN motor = ON ELSE motor = OFF END

# Timer-guarded condition (5 second delay)
IF switch = ON FOR 5 SECONDS THEN motor = ON ELSE motor = OFF END

# Compound condition
IF temp >= 50 AND switch = ON THEN fan = ON ELSE fan = OFF END

# Documentation comments are preserved into generated ST
/// Boiler startup interlock

# Named constants
MAX_TEMP = 95
CONST MIN_PRESSURE = 2 IN bar

# Units on variables
VAR_INPUT
  temp IN celsius
  pressure : REAL IN bar
END_VAR

# NOT condition
IF NOT emergency_stop = ON THEN pump = ON ELSE pump = OFF END

# WHILE loop
WHILE system_active = ON DO
  IF temp >= 95 THEN cooling = ON END
END

# CASE / multi-state
CASE mode OF
  1: motor = ON; fan = OFF
  2: motor = ON; fan = ON
  DEFAULT: motor = OFF; fan = OFF
END_CASE

# IDE recipe/template hook
USE boiler_startup_sequence

# Spanish alias example
SI temp >= MAX_TEMP ENTONCES alarm = ON SINO alarm = OFF FIN
```

Operators: `=`, `!=`, `>=`, `<=`, `>`, `<`

Logic: `AND`, `OR`, `NOT`

Timer units: `SECONDS`, `MINUTES`, `MILLISECONDS`

Values: `ON`, `OFF`, numeric literals such as `3.14` and `100`

Comments: `#`, `//`, and `/* ... */`

Documentation comments: `///`, `##`, and `/** ... */`

Multilingual aliases are available for the core logic words in Spanish,
Hindi, and Arabic. Variable names remain PLC-safe identifiers; generated ST
sanitizes names for the target platform.

The ATLAS IDE product roadmap is tracked in
[`docs/ATLAS_IDE_PRODUCT_PLAN.md`](docs/ATLAS_IDE_PRODUCT_PLAN.md).

---

## CLI Flags

| Flag | Description |
|------|-------------|
| `--target siemens` | Siemens TIA Portal S7-1200/1500 (default) |
| `--target codesys` | CODESYS V3 |
| `--target rockwell` | Rockwell Studio 5000 |
| `--format st` | Structured Text (default) |
| `--format ladder` | Ladder-style textual output |
| `--format plcopen` | PLCopen XML |
| `--safety` | Run IEC 61508 safety analysis |
| `--safety-report <path>` | Write the safety report to a file |
| `--optimize` | Run the AST optimizer |
| `--diagnostics` | Run maintainability and code-quality diagnostics |
| `--diagnostics-report <path>` | Write diagnostics report to a file |
| `--diagnostics-format <text/json/markdown/html>` | Select diagnostics report format |
| `--security-report <path>` | Write source/output SHA-256 integrity report |
| `--expect-source-hash <sha256>` | Fail if the input source hash does not match |
| `--cpu <arch>` | Select deployment CPU profile (`x86_64`, `armv7`, `aarch64`, `riscv32`, `riscv64`, `ppc64`, `mips32`, `mips64`, `sparc64`, `wasm32`) |
| `--list-cpus` | Print supported CPU profiles |
| `--hardening <standard/strict/paranoid>` | Apply security/resource hardening profile |
| `--industrial` | Paranoid hardening plus safety, diagnostics, deterministic output, and no-overwrite gates |
| `--strict` | Fail on compiler/diagnostics warnings and safety-critical findings |
| `--min-sil <1-4>` | Fail unless safety analysis reaches the requested SIL level |
| `--require-estop` | Fail unless an emergency-stop rule is present |
| `--require-else` | Fail if output rules omit ELSE/default safe-state paths |
| `--fail-on-safety` | Fail on safety-critical findings |
| `--fail-on-warnings` | Fail on compiler or diagnostics warnings |
| `--deterministic` | Emit reproducible timestamps in generated artifacts |
| `--no-overwrite` | Refuse to replace an existing output file |
| `--allow-overwrite` | Re-enable overwriting after a stricter profile disables it |
| `--sandbox-paths` | Require relative paths and reject `..` traversal |
| `--max-source-bytes <n>` | Limit accepted source file size |
| `--max-tokens <n>` | Limit lexer tokens |
| `--max-ast-nodes <n>` | Limit AST node allocation |
| `--max-symbols <n>` | Limit symbol table entries |
| `--sim` | Run the simulator pass |
| `--dump-tokens` | Print the token stream |
| `--dump-ast` | Print the AST |
| `--dump-symbols` | Print the symbol table |
| `--json` | Emit machine-readable diagnostics |
| `--quiet` | Suppress INFO/WARN console output |
| `--log <path>` | Write compiler logs to a file |
| `--no-print-output` | Do not echo generated code to stdout |
| `--translate-from <vendor>` | Translate existing vendor ST from Siemens, CODESYS, or Rockwell |
| `--translate-to <vendor>` | Translate existing vendor ST to Siemens, CODESYS, or Rockwell |

---

## Build

### Linux / macOS

```bash
make debug
make release
make formal_test
make test
make stress_gen
```

### Windows (MSVC via CMake)

```cmd
cmake -S . -B build\vs2022 -G "Visual Studio 17 2022" -A x64
cmake --build build\vs2022 --config Debug
ctest --test-dir build\vs2022 -C Debug --output-on-failure
```

### Windows (MinGW via CMake)

```cmd
cmake -S . -B build\mingw -G "MinGW Makefiles" -DCMAKE_BUILD_TYPE=Debug
cmake --build build\mingw --target plc_compiler_debug test_runner
ctest --test-dir build\mingw --output-on-failure
```

### Direct GCC Build

```bash
gcc -g -O0 -DDEBUG -std=c99 \
  -Isrc/core -Isrc/cli -Isrc/safety -Isrc/targets -Isrc/diagnostics -Isrc/security \
  src/cli/main.c src/cli/logger.c \
  src/core/lexer.c src/core/parser.c src/core/symtable.c \
  src/core/semantic.c src/core/compiler.c src/core/gc.c src/core/optimizer.c \
  src/diagnostics/diagnostics.c \
  src/security/security.c \
  src/safety/safety.c \
  src/targets/codegen.c src/targets/export_plcopen.c src/targets/st_gen.c \
  src/targets/translator.c \
  -o plc_compiler_debug -lm
```

If CMake selects a generator that is not installed in your shell, pass `-G`
explicitly as shown above.

---

## Testing

### Makefile path

```bash
make formal_test
make test
```

### CMake path

`PLC_BUILD_TESTS` defaults to `ON`, so CMake builds `test_runner` and registers
the `formal_test` CTest case automatically.

Example:

```bash
cmake --build build/mingw --target test_runner
ctest --test-dir build/mingw --output-on-failure
```

---

## Source Layout

```text
src/
  cli/
    main.c               - CLI entry point and flag parsing
    logger.c             - Structured logger
  core/
    plc_compiler.h       - Shared types, enums, and public API
    gc.h / gc.c          - Arena allocator
    lexer.c              - Tokenizer
    parser.c             - Recursive-descent parser
    symtable.c           - Symbol table and PLC address assignment
    semantic.c           - Semantic analysis and type inference
    compiler.c           - Compiler orchestration, file I/O, simulator
    optimizer.c          - AST optimization pass
    atlas_runtime.c      - Experimental soft-PLC runtime prototype
  diagnostics/
    diagnostics.c / .h   - Quality metrics, lint checks, CI reports
  security/
    security.c / .h      - SHA-256 integrity checks and evidence reports
  safety/
    safety.h / safety.c  - IEC 61508 safety analysis engine
  targets/
    codegen.c            - ST / Ladder generation
    export_plcopen.c     - PLCopen XML export
    st_gen.c             - Shared Structured Text generation helpers
    translator.c         - Vendor-to-vendor ST translation
tests/
  test_suite.c           - Formal regression suite
tools/
  stress_gen.c           - Stress test generator
examples/
  program.dsl
  program_advanced.dsl
  secure_control.dsl
  comprehensive_test.dsl
docs/
  ATLAS_IDE_PRODUCT_PLAN.md
```

---

## Industrial Hardening Pack

`--industrial` enables a 30-control evidence pack:

source SHA-256, output SHA-256, expected-source hash gate, constant-time hash
compare, bounded source read, binary source rejection, token limit, AST node
limit, symbol limit, safe numeric parsing, path control-character rejection,
sandbox path mode, parent traversal rejection, absolute path rejection, symlink
output rejection, atomic temp-file writes, output overwrite refusal, write error
checking, deterministic timestamps, CPU profile manifest, strict warning gate,
safety-critical gate, minimum SIL gate, required e-stop gate, required ELSE gate,
diagnostics quality score, IEC 61508 safety report, resource-limit manifest,
vendor target manifest, and machine-readable JSON evidence.

---

## Stress Test Results

| Input Size | DSL Size | AST Nodes | Time | Status |
|-----------|----------|-----------|------|--------|
| 100 lines | 5 KB | 601 | 12 ms | PASS |
| 1,000 lines | 54 KB | 6,001 | 18 ms | PASS |
| 10,000 lines | 572 KB | 60,001 | 111 ms | PASS |
| 50,000 lines | 2.9 MB | 300,001 | 340 ms | PASS |
| 100,000 lines | 5.9 MB | 600,001 | 677 ms | PASS |

Reported throughput: about `150,000 DSL lines/second` on a standard Linux VM.

---

## Architecture

```text
DSL source
  -> Lexer
  -> Parser
  -> Semantic analysis
  -> Safety analysis (optional)
  -> Optimizer (optional)
  -> Simulator (optional)
  -> Code generation / translation
```

Key subsystems:

- Lexer: turns DSL text into tokens
- Parser: builds the AST
- Semantic analyzer: discovers symbols, directions, timers, and types
- Safety engine: checks for conflicts, missing safe states, e-stop coverage, and related issues
- Optimizer: reduces redundant or dead logic
- Targets: emit Structured Text, Ladder-style output, PLCopen XML, and vendor translations

---

## Standards Alignment

- IEC 61131-3: Structured Text, Ladder-oriented output, variable sections
- IEC 61508: safety analysis, issue categorization, SIL-style reporting
- PLCopen XML: interchange/export path for IEC tooling

---

## License

MIT
