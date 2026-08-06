# PLC DSL Compiler v2.0 — Makefile
# Targets: Linux, macOS. For Windows use CMakeLists.txt or cross-compile.

CC      = gcc
CFLAGS  = -std=c99 -Wall -Wextra -Wpedantic -Isrc/core -Isrc/cli -Isrc/safety -Isrc/targets -Isrc/diagnostics -Isrc/security
DBGFLAGS= -g -O0 -DDEBUG
RELFLAGS= -O2 -DNDEBUG
SRCS    = src/cli/main.c src/cli/logger.c \
          src/core/lexer.c src/core/parser.c src/core/symtable.c \
          src/core/semantic.c src/core/compiler.c src/core/gc.c \
          src/core/optimizer.c \
          src/diagnostics/diagnostics.c \
          src/security/security.c \
          src/safety/safety.c \
          src/targets/codegen.c src/targets/export_plcopen.c src/targets/st_gen.c \
          src/targets/translator.c
LIBS    = -lm

TEST_SRCS = tests/test_suite.c $(filter-out src/cli/main.c, $(SRCS))

.PHONY: all debug release clean stress_gen test formal_test

all: debug

debug:
	$(CC) $(CFLAGS) $(DBGFLAGS) $(SRCS) -o plc_compiler_debug $(LIBS)
	@echo "Debug build: ./plc_compiler_debug"

formal_test:
	$(CC) $(CFLAGS) $(DBGFLAGS) $(TEST_SRCS) -o test_runner $(LIBS)
	./test_runner

release:
	$(CC) $(CFLAGS) $(RELFLAGS) $(SRCS) -o plc_compiler $(LIBS)
	@echo "Release build: ./plc_compiler"

stress_gen:
	$(CC) -O2 -std=c99 tools/stress_gen.c -o tools/stress_gen
	@echo "Stress generator: ./tools/stress_gen"

test: debug stress_gen
	@echo "=== Running test suite ==="
	./plc_compiler_debug examples/program.dsl /tmp/test_siemens.st --quiet
	./plc_compiler_debug examples/program.dsl /tmp/test_codesys.st --target codesys --quiet
	./plc_compiler_debug examples/program.dsl /tmp/test_rockwell.ladder --target rockwell --format ladder --quiet
	./plc_compiler_debug examples/program.dsl /tmp/test_plcopen.xml --format plcopen --quiet
	./plc_compiler_debug examples/program_advanced.dsl /tmp/test_adv.st --safety --optimize --quiet
	./plc_compiler_debug examples/program_advanced.dsl /tmp/test_diag.st --diagnostics --diagnostics-report /tmp/test_diag.json --diagnostics-format json --quiet --no-print-output
	./plc_compiler_debug examples/program.dsl /tmp/test_secure.st --security-report /tmp/test_secure_report.json --quiet --no-print-output
	@echo "=== All tests passed ==="

clean:
	rm -f plc_compiler plc_compiler_debug plc_compiler_asan test_runner tools/stress_gen *.log *.st *.xml *.ladder *.json
	rm -f codegen_control_flow.dsl codegen_rockwell_timer.dsl diagnostics_test.dsl security_test.dsl
	rm -f product_language_test.dsl product_language_test.st
	rm -f metadata_test.dsl gate_test.dsl gate_existing.st gate_limited.st metadata_test.st metadata_test_report.json
	rm -f translate_siemens_input.st translate_rockwell_input.st translate_rockwell_output.st translate_codesys_output.st
	rm -rf CMakeFiles CMakeCache.txt build build_* cmake-build-debug cmake-build-release
