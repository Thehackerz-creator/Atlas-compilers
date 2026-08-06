/**
 * test_suite.c — Formal Verification for the Atlas Compiler Engine
 */

#include "plc_compiler.h"
#include "security.h"
#include <assert.h>

int tests_passed = 0;
int total_tests = 0;

#define ASSERT_TEST(cond, msg) \
    total_tests++; \
    if (cond) { \
        printf("\033[32m[PASS]\033[0m %s\n", msg); \
        tests_passed++; \
    } else { \
        printf("\033[31m[FAIL]\033[0m %s\n", msg); \
    }

/* ─── TEST 1: Lexer Tokenization ────────────────────────────────────────── */
void test_lexer() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    const char *src = "IF motor = ON THEN pump = OFF END";
    
    lexer_tokenize(ctx, src);
    
    ASSERT_TEST(ctx->token_count > 5, "Lexer: Correct token count produced");
    ASSERT_TEST(ctx->tokens[0].type == TOK_IF, "Lexer: First token is TOK_IF");
    ASSERT_TEST(ctx->tokens[1].type == TOK_IDENTIFIER, "Lexer: Second token is identifier");
    
    compiler_destroy(ctx);
}

/* ─── TEST 2: Parser AST Generation ─────────────────────────────────────── */
void test_parser() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    const char *src = "IF motor = ON THEN pump = OFF END";
    
    lexer_tokenize(ctx, src);
    ctx->ast_root = parser_parse(ctx);
    
    ASSERT_TEST(ctx->ast_root != NULL, "Parser: AST root created");
    ASSERT_TEST(ctx->ast_root->child_count > 0, "Parser: Root has children");
    ASSERT_TEST(ctx->ast_root->children[0]->type == NODE_IF, "Parser: First node is NODE_IF");
    
    compiler_destroy(ctx);
}

/* ─── TEST 3a: Constant-time hash compare (case-insensitive hex) ─────────── */
void test_security_hash_compare() {
    const char *lower =
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    const char *upper =
        "BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD";

    ASSERT_TEST(sec_hash_equal(lower, upper),
                "Security: SHA-256 hex compare is case-insensitive");
    ASSERT_TEST(!sec_hash_equal(lower,
                                "0000000000000000000000000000000000000000000000000000000000000000"),
                "Security: SHA-256 hex compare rejects mismatch");
}

/* ─── TEST 3: Safety Engine Conflict Detection ──────────────────────────── */
void test_safety() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    /* Conflicting code: motor is ON and OFF at same time */
    const char *src = "IF x = 1 THEN motor = ON END IF x = 1 THEN motor = OFF END";
    
    lexer_tokenize(ctx, src);
    ctx->ast_root = parser_parse(ctx);
    semantic_analyze(ctx);
    
    SafetyResult res;
    safety_analyze(ctx, &res);
    
    ASSERT_TEST(res.critical_count > 0, "Safety: Conflict detected in overlapping rules");
    ASSERT_TEST(res.sil_rating < SIL_3, "Safety: SIL rating penalized for conflicts");
    
    compiler_destroy(ctx);
}

/* TEST 3b: Write-write conflict when many rules drive the same output ──── */
void test_safety_write_write() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    const char *src =
        "IF a = ON THEN motor = ON END "
        "IF b = ON THEN motor = ON END "
        "IF c = ON THEN motor = ON END ";

    lexer_tokenize(ctx, src);
    ctx->ast_root = parser_parse(ctx);
    semantic_analyze(ctx);

    SafetyResult res;
    safety_analyze(ctx, &res);

    ASSERT_TEST(res.has_write_write_conflict,
                "Safety: Three-rule write-write conflict detected");
    ASSERT_TEST(res.warning_count > 0 || res.critical_count > 0,
                "Safety: Write-write conflict emits an issue");

    compiler_destroy(ctx);
}

/* ─── TEST 4: Circular Dependency Detection (V2.0) ───────────────────────── */
void test_circular() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    /* Circular logic: motor depends on pump, pump depends on motor */
    const char *src = "IF motor = ON THEN pump = ON END IF pump = ON THEN motor = ON END";
    
    lexer_tokenize(ctx, src);
    ctx->ast_root = parser_parse(ctx);
    semantic_analyze(ctx);
    
    SafetyResult res;
    safety_analyze(ctx, &res);
    
    ASSERT_TEST(res.critical_count > 0, "Safety: Circular dependency detected");
    
    compiler_destroy(ctx);
}

/* TEST 5: Scoped type declarations must not corrupt symbol count */
void test_scope_accounting() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    const char *src = "STRUCT Config speed; enable; END_STRUCT";

    lexer_tokenize(ctx, src);
    ctx->ast_root = parser_parse(ctx);

    ASSERT_TEST(ctx->ast_root != NULL, "Parser: Struct AST root created");
    ASSERT_TEST(semantic_analyze(ctx), "Semantic: Struct analysis succeeds");
    ASSERT_TEST(ctx->sym_count == 2, "Semantic: Scope IDs do not inflate symbol count");

    compiler_destroy(ctx);
}

/* TEST 6: Vendor translation Siemens -> Rockwell */
void test_translate_siemens_to_rockwell() {
    const char *src =
        "(*  Target  : Siemens TIA Portal (S7-1200/1500)               *)\n"
        "ORGANIZATION_BLOCK OB1\n"
        "TITLE = 'Main Program'\n"
        "VERSION : '0.1'\n"
        "\n"
        "(* === Variable Declarations === *)\n"
        "VAR\n"
        "    (* VAR_INPUT *) SWITCH AT %I0.0 : BOOL;  (* Physical Input *)\n"
        "    _TIMER_0 AT T0 : TON;  (* Timer On-Delay #0 *)\n"
        "END_VAR\n"
        "\n"
        "_TIMER_0(IN := SWITCH = TRUE, PT := T#5000ms);\n"
        "IF _TIMER_0.Q THEN\n"
        "END_IF;\n"
        "END_ORGANIZATION_BLOCK\n";

    ASSERT_TEST(file_write("translate_siemens_input.st", src), "Translator: Wrote Siemens input");
    ASSERT_TEST(translate_vendor_code("translate_siemens_input.st", "translate_rockwell_output.st",
                                      PLC_SIEMENS_TIA, PLC_ROCKWELL_AOI, 1),
                "Translator: Siemens to Rockwell succeeds");

    char *out = file_read("translate_rockwell_output.st");
    ASSERT_TEST(out != NULL, "Translator: Rockwell output readable");
    ASSERT_TEST(out && strstr(out, "ROUTINE MainRoutine") != NULL, "Translator: Rockwell wrapper emitted");
    ASSERT_TEST(out && strstr(out, "SWITCH AT I:0/0 : BOOL;") != NULL, "Translator: Input address converted");
    ASSERT_TEST(out && strstr(out, "_TIMER_0 : TIMER;") != NULL, "Translator: Timer declaration converted");
    ASSERT_TEST(out && strstr(out, "TON(_TIMER_0, SWITCH = TRUE, T#5000ms);") != NULL, "Translator: Timer call converted");
    ASSERT_TEST(out && strstr(out, "IF _TIMER_0.DN THEN") != NULL, "Translator: Timer done bit converted");
    free(out);
}

/* TEST 7: Vendor translation Rockwell -> CODESYS */
void test_translate_rockwell_to_codesys() {
    const char *src =
        "(*  Target  : Rockwell Studio 5000 (AOI)                      *)\n"
        "(* Add-On Instruction (AOI) Block *)\n"
        "ROUTINE MainRoutine\n"
        "\n"
        "(* === Variable Declarations === *)\n"
        "VAR\n"
        "    (* VAR_OUTPUT *) MOTOR AT O:0/3 : BOOL;  (* Physical Output *)\n"
        "    _TIMER_1 : TIMER;  (* T4:1 *)\n"
        "END_VAR\n"
        "\n"
        "TON(_TIMER_1, MOTOR = TRUE, T#2000ms);\n"
        "IF _TIMER_1.DN THEN\n"
        "END_IF;\n"
        "END_ROUTINE\n";

    ASSERT_TEST(file_write("translate_rockwell_input.st", src), "Translator: Wrote Rockwell input");
    ASSERT_TEST(translate_vendor_code("translate_rockwell_input.st", "translate_codesys_output.st",
                                      PLC_ROCKWELL_AOI, PLC_CODESYS, 1),
                "Translator: Rockwell to CODESYS succeeds");

    char *out = file_read("translate_codesys_output.st");
    ASSERT_TEST(out != NULL, "Translator: CODESYS output readable");
    ASSERT_TEST(out && strstr(out, "PROGRAM PLC_PRG") != NULL, "Translator: CODESYS wrapper emitted");
    ASSERT_TEST(out && strstr(out, "MOTOR AT %QX0.3 : BOOL;") != NULL, "Translator: Output address converted");
    ASSERT_TEST(out && strstr(out, "_TIMER_1 : TON;") != NULL, "Translator: Timer type converted");
    ASSERT_TEST(out && strstr(out, "_TIMER_1(IN := MOTOR = TRUE, PT := T#2000ms);") != NULL, "Translator: Timer call normalized");
    ASSERT_TEST(out && strstr(out, "IF _TIMER_1.Q THEN") != NULL, "Translator: Done bit normalized");
    free(out);
}

/* TEST 8: ST generation keeps advertised WHILE and CASE constructs */
void test_codegen_control_flow() {
    const char *src =
        "WHILE system_active = ON DO\n"
        "  IF temp >= 95 THEN cooling = ON ELSE cooling = OFF END\n"
        "END\n"
        "CASE mode OF\n"
        "  1: motor = ON; fan = OFF\n"
        "  DEFAULT: motor = OFF; fan = OFF\n"
        "END_CASE\n";

    ASSERT_TEST(file_write("codegen_control_flow.dsl", src), "CodeGen: Wrote control-flow DSL");

    CompilerCtx *ctx = compiler_create(PLC_SIEMENS_TIA, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    ctx->print_generated_output = 0;
    ASSERT_TEST(compiler_compile(ctx, "codegen_control_flow.dsl", "codegen_control_flow.st"),
                "CodeGen: Control-flow compile succeeds");
    compiler_destroy(ctx);

    char *out = file_read("codegen_control_flow.st");
    ASSERT_TEST(out != NULL, "CodeGen: Control-flow output readable");
    ASSERT_TEST(out && strstr(out, "WHILE SYSTEM_ACTIVE = TRUE DO") != NULL,
                "CodeGen: WHILE emitted");
    ASSERT_TEST(out && strstr(out, "IF TEMP >= 95 THEN") != NULL,
                "CodeGen: Nested IF in WHILE emitted");
    ASSERT_TEST(out && strstr(out, "COOLING AT %Q") != NULL,
                "Semantic: Nested WHILE output declared");
    ASSERT_TEST(out && strstr(out, "CASE MODE OF") != NULL,
                "CodeGen: CASE emitted");
    ASSERT_TEST(out && strstr(out, "    1:") != NULL,
                "CodeGen: CASE branch emitted");
    ASSERT_TEST(out && strstr(out, "    ELSE") != NULL,
                "CodeGen: CASE default emitted");
    ASSERT_TEST(out && strstr(out, "FAN := FALSE;\n        FAN := FALSE;") == NULL,
                "CodeGen: CASE actions are not duplicated");
    free(out);
}

/* TEST 9: Rockwell timer ST uses Studio 5000 timer syntax */
void test_codegen_rockwell_timer() {
    const char *src =
        "IF switch = ON FOR 5 SECONDS THEN motor = ON ELSE motor = OFF END\n";

    ASSERT_TEST(file_write("codegen_rockwell_timer.dsl", src), "CodeGen: Wrote Rockwell timer DSL");

    CompilerCtx *ctx = compiler_create(PLC_ROCKWELL_AOI, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    ctx->print_generated_output = 0;
    ASSERT_TEST(compiler_compile(ctx, "codegen_rockwell_timer.dsl", "codegen_rockwell_timer.st"),
                "CodeGen: Rockwell timer compile succeeds");
    compiler_destroy(ctx);

    char *out = file_read("codegen_rockwell_timer.st");
    ASSERT_TEST(out != NULL, "CodeGen: Rockwell timer output readable");
    ASSERT_TEST(out && strstr(out, "TON(_TIMER_0, SWITCH = TRUE, T#5000ms);") != NULL,
                "CodeGen: Rockwell TON call emitted");
    ASSERT_TEST(out && strstr(out, "IF _TIMER_0.DN THEN") != NULL,
                "CodeGen: Rockwell done bit emitted");
    ASSERT_TEST(out && strstr(out, "_TIMER_0.Q") == NULL,
                "CodeGen: Rockwell output avoids IEC .Q timer bit");
    free(out);
}

/* TEST 10: Quality diagnostics can be emitted for CI/review workflows */
void test_diagnostics_report() {
    const char *src =
        "IF temp >= 80 THEN alarm = ON ELSE alarm = OFF END\n"
        "IF temp >= 80 THEN light = ON ELSE light = OFF END\n"
        "WHILE system_active = ON DO\n"
        "  IF pressure >= 10 THEN valve = OFF ELSE valve = ON END\n"
        "END\n"
        "CASE mode OF\n"
        "  1: motor = ON\n"
        "  DEFAULT: motor = OFF\n"
        "END_CASE\n";

    ASSERT_TEST(file_write("diagnostics_test.dsl", src), "Diagnostics: Wrote DSL input");

    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    ctx->print_generated_output = 0;
    ctx->run_diagnostics = 1;
    ctx->diagnostics_format = 1;
    strncpy(ctx->diagnostics_report_path, "diagnostics_test.json", MAX_LOG_PATH - 1);
    ASSERT_TEST(compiler_compile(ctx, "diagnostics_test.dsl", "diagnostics_test.st"),
                "Diagnostics: Compile with diagnostics succeeds");
    ASSERT_TEST(ctx->diagnostics_quality_score >= 0 && ctx->diagnostics_quality_score <= 100,
                "Diagnostics: Quality score captured");
    compiler_destroy(ctx);

    char *out = file_read("diagnostics_test.json");
    ASSERT_TEST(out != NULL, "Diagnostics: JSON report readable");
    ASSERT_TEST(out && strstr(out, "\"quality_score\"") != NULL,
                "Diagnostics: JSON quality score emitted");
    ASSERT_TEST(out && strstr(out, "\"while_count\": 1") != NULL,
                "Diagnostics: WHILE metric emitted");
    ASSERT_TEST(out && strstr(out, "\"case_count\": 1") != NULL,
                "Diagnostics: CASE metric emitted");
    ASSERT_TEST(out && strstr(out, "\"category\": \"duplicate\"") != NULL,
                "Diagnostics: Duplicate condition finding emitted");
    free(out);
}

/* TEST 11: Security hashes and compile integrity report */
void test_security_integrity() {
    char hash[SEC_SHA256_HEX_LEN];
    char source_hash[SEC_SHA256_HEX_LEN];
    const char *src = "IF switch = ON THEN motor = ON ELSE motor = OFF END\n";

    sec_sha256_string("abc", hash);
    ASSERT_TEST(strcmp(hash, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") == 0,
                "Security: SHA-256 known-answer test passes");

    ASSERT_TEST(file_write("security_test.dsl", src), "Security: Wrote DSL input");
    ASSERT_TEST(sec_sha256_file("security_test.dsl", source_hash),
                "Security: Source hash computed");

    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    ctx->print_generated_output = 0;
    strncpy(ctx->security_report_path, "security_test_report.json", MAX_LOG_PATH - 1);
    strncpy(ctx->expected_source_hash, source_hash, sizeof(ctx->expected_source_hash) - 1);
    ASSERT_TEST(compiler_compile(ctx, "security_test.dsl", "security_test.st"),
                "Security: Compile succeeds with matching expected hash");
    compiler_destroy(ctx);

    char *report = file_read("security_test_report.json");
    ASSERT_TEST(report != NULL, "Security: Integrity report readable");
    ASSERT_TEST(report && strstr(report, "\"source_sha256\"") != NULL,
                "Security: Source hash emitted");
    ASSERT_TEST(report && strstr(report, "\"output_sha256\"") != NULL,
                "Security: Output hash emitted");
    free(report);

    CompilerCtx *bad_ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    bad_ctx->quiet_mode = 1;
    bad_ctx->print_generated_output = 0;
    strcpy(bad_ctx->expected_source_hash,
           "0000000000000000000000000000000000000000000000000000000000000000");
    ASSERT_TEST(!compiler_compile(bad_ctx, "security_test.dsl", "security_bad.st"),
                "Security: Compile fails on source hash mismatch");
    compiler_destroy(bad_ctx);
}

/* TEST 12: CPU profiles and hardening profile switches */
void test_cpu_profiles_and_hardening() {
    CPUArch arch = CPU_ARCH_AUTO;
    ASSERT_TEST(cpu_arch_parse("riscv64", &arch) && arch == CPU_ARCH_RISCV64,
                "CPU: RISC-V 64 profile parsed");
    ASSERT_TEST(cpu_arch_parse("arm64", &arch) && arch == CPU_ARCH_AARCH64,
                "CPU: ARM64 alias parsed");
    ASSERT_TEST(cpu_arch_bits(CPU_ARCH_RISCV32) == 32,
                "CPU: 32-bit profile reports width");
    ASSERT_TEST(strcmp(cpu_arch_endian(CPU_ARCH_X86_64), "little") == 0,
                "CPU: x86_64 endian metadata emitted");

    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    compiler_apply_hardening_profile(ctx, HARDENING_PARANOID);
    ASSERT_TEST(ctx->run_safety && ctx->run_diagnostics,
                "Hardening: paranoid profile enables safety and diagnostics");
    ASSERT_TEST(ctx->deterministic_output && !ctx->allow_output_overwrite,
                "Hardening: paranoid profile enables reproducible no-overwrite output");
    ASSERT_TEST(ctx->require_estop && ctx->require_else && ctx->min_sil == 3,
                "Hardening: paranoid profile enables SIL/e-stop/ELSE gates");
    compiler_destroy(ctx);
}

/* TEST 13: Generated artifacts carry CPU and reproducible-build metadata */
void test_metadata_and_security_report() {
    const char *src = "IF switch = ON THEN motor = ON ELSE motor = OFF END\n";

    ASSERT_TEST(file_write("metadata_test.dsl", src), "Metadata: Wrote DSL input");

    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    ctx->print_generated_output = 0;
    ctx->cpu_arch = CPU_ARCH_RISCV64;
    ctx->deterministic_output = 1;
    strncpy(ctx->security_report_path, "metadata_test_report.json", MAX_LOG_PATH - 1);
    ASSERT_TEST(compiler_compile(ctx, "metadata_test.dsl", "metadata_test.st"),
                "Metadata: Compile succeeds with RISC-V profile");
    compiler_destroy(ctx);

    char *out = file_read("metadata_test.st");
    ASSERT_TEST(out != NULL, "Metadata: Output readable");
    ASSERT_TEST(out && strstr(out, "RISC-V RV64") != NULL,
                "Metadata: CPU profile emitted in ST header");
    ASSERT_TEST(out && strstr(out, "1970-01-01 00:00:00 UTC") != NULL,
                "Metadata: Deterministic timestamp emitted");
    free(out);

    char *report = file_read("metadata_test_report.json");
    ASSERT_TEST(report != NULL, "Metadata: Security report readable");
    ASSERT_TEST(report && strstr(report, "\"cpu_arch\": \"riscv64\"") != NULL,
                "Metadata: Security report records CPU profile");
    ASSERT_TEST(report && strstr(report, "\"hardening_controls\"") != NULL,
                "Metadata: Security report lists hardening controls");
    free(report);
}

/* TEST 14: Output overwrite and source-size gates fail closed */
void test_resource_and_overwrite_gates() {
    const char *src = "IF switch = ON THEN motor = ON ELSE motor = OFF END\n";

    ASSERT_TEST(file_write("gate_test.dsl", src), "Gates: Wrote DSL input");
    ASSERT_TEST(file_write("gate_existing.st", "existing"), "Gates: Existing output prepared");

    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    ctx->print_generated_output = 0;
    ctx->allow_output_overwrite = 0;
    ASSERT_TEST(!compiler_compile(ctx, "gate_test.dsl", "gate_existing.st"),
                "Gates: No-overwrite mode refuses existing output");
    compiler_destroy(ctx);

    CompilerCtx *limited = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    limited->quiet_mode = 1;
    limited->print_generated_output = 0;
    limited->max_source_bytes = 8;
    ASSERT_TEST(!compiler_compile(limited, "gate_test.dsl", "gate_limited.st"),
                "Gates: Source-size limit fails closed");
    compiler_destroy(limited);
}

/* TEST 15: Lexer rejects truncated identifiers and unterminated comments */
void test_lexer_hard_errors() {
    CompilerCtx *comment_ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    comment_ctx->json_mode = 1;
    ASSERT_TEST(!lexer_tokenize(comment_ctx, "IF switch = ON THEN motor = ON /* missing close"),
                "Lexer: Unterminated block comment is a hard error");
    ASSERT_TEST(comment_ctx->error_count > 0,
                "Lexer: Unterminated block comment records an error");
    compiler_destroy(comment_ctx);

    CompilerCtx *ident_ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ident_ctx->json_mode = 1;
    char src[512];
    int pos = snprintf(src, sizeof(src), "IF ");
    for (int i = 0; i < MAX_IDENTIFIER_LEN + 8 && pos < (int)sizeof(src) - 1; i++)
        src[pos++] = 'a';
    src[pos] = '\0';
    strncat(src, " = ON THEN motor = ON END", sizeof(src) - strlen(src) - 1);

    ASSERT_TEST(lexer_tokenize(ident_ctx, src),
                "Lexer: Long identifier tokenization completes for diagnostics");
    ASSERT_TEST(ident_ctx->error_count > 0,
                "Lexer: Overlong identifier records an error");
    compiler_destroy(ident_ctx);
}

/* TEST 16: Deep condition nesting reports an error instead of exhausting stack */
void test_parser_depth_guard() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->json_mode = 1;

    char src[4096];
    int pos = snprintf(src, sizeof(src), "IF ");
    for (int i = 0; i < MAX_PARSE_CONDITION_DEPTH + 8 && pos < (int)sizeof(src) - 1; i++)
        src[pos++] = '(';
    pos += snprintf(src + pos, sizeof(src) - (size_t)pos, "sensor = ON");
    for (int i = 0; i < MAX_PARSE_CONDITION_DEPTH + 8 && pos < (int)sizeof(src) - 1; i++)
        src[pos++] = ')';
    snprintf(src + pos, sizeof(src) - (size_t)pos, " THEN motor = ON END");

    ASSERT_TEST(lexer_tokenize(ctx, src), "Parser: Deep condition source lexes");
    ctx->ast_root = parser_parse(ctx);
    ASSERT_TEST(ctx->error_count > 0,
                "Parser: Deep condition nesting hits depth guard");
    compiler_destroy(ctx);
}

/* TEST 17: Semantic guards catch CASE duplicates and numeric type hazards */
void test_semantic_hardening_guards() {
    CompilerCtx *case_ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    case_ctx->json_mode = 1;
    const char *case_src =
        "CASE mode OF\n"
        "  1: motor = ON\n"
        "  1: motor = OFF\n"
        "END_CASE\n";
    ASSERT_TEST(lexer_tokenize(case_ctx, case_src), "Semantic: Duplicate CASE source lexes");
    case_ctx->ast_root = parser_parse(case_ctx);
    ASSERT_TEST(case_ctx->ast_root != NULL, "Semantic: Duplicate CASE source parses");
    ASSERT_TEST(!semantic_analyze(case_ctx),
                "Semantic: Duplicate CASE branch values fail analysis");
    compiler_destroy(case_ctx);

    CompilerCtx *int_ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    int_ctx->json_mode = 1;
    const char *int_src =
        "VAR_OUTPUT count : INT END_VAR\n"
        "count = 100000000000000000\n";
    ASSERT_TEST(lexer_tokenize(int_ctx, int_src), "Semantic: Large INT source lexes");
    int_ctx->ast_root = parser_parse(int_ctx);
    ASSERT_TEST(int_ctx->ast_root != NULL, "Semantic: Large INT source parses");
    ASSERT_TEST(!semantic_analyze(int_ctx),
                "Semantic: Out-of-range INT assignment fails analysis");
    compiler_destroy(int_ctx);

    CompilerCtx *real_ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    real_ctx->json_mode = 1;
    const char *real_src =
        "VAR_INPUT pressure : REAL END_VAR\n"
        "IF pressure >= 3 THEN alarm = ON END\n";
    ASSERT_TEST(lexer_tokenize(real_ctx, real_src), "Semantic: REAL comparison source lexes");
    real_ctx->ast_root = parser_parse(real_ctx);
    ASSERT_TEST(real_ctx->ast_root != NULL, "Semantic: REAL comparison source parses");
    ASSERT_TEST(semantic_analyze(real_ctx),
                "Semantic: REAL compared to INT literal remains compilable");
    ASSERT_TEST(real_ctx->warning_count > 0,
                "Semantic: REAL compared to INT literal emits a type warning");
    compiler_destroy(real_ctx);
}

/* TEST 18: Optimizer reports dead branches without changing AST node kind */
void test_optimizer_preserves_ast_shape() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    const char *src = "IF switch = ON THEN motor = ON ELSE motor = ON END";

    ASSERT_TEST(lexer_tokenize(ctx, src), "Optimizer: Dead-branch source lexes");
    ctx->ast_root = parser_parse(ctx);
    ASSERT_TEST(ctx->ast_root && ctx->ast_root->child_count == 1,
                "Optimizer: Dead-branch source parses");
    ASSERT_TEST(optimizer_run(ctx), "Optimizer: Dead-branch analysis runs");
    ASSERT_TEST(ctx->ast_root->children[0]->type == NODE_IF,
                "Optimizer: IF node kind is preserved");
    compiler_destroy(ctx);
}

/* TEST 19: Explicit safety annotations drive criticality and e-stop metadata */
void test_safety_annotations() {
    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->json_mode = 1;
    const char *src =
        "VAR_INPUT guard : ESTOP_BOOL END_VAR\n"
        "VAR_OUTPUT hazard : SAFE_BOOL END_VAR\n"
        "IF guard = ON THEN hazard = OFF END\n";

    ASSERT_TEST(lexer_tokenize(ctx, src), "Safety: Annotated source lexes");
    ctx->ast_root = parser_parse(ctx);
    ASSERT_TEST(ctx->ast_root != NULL, "Safety: Annotated source parses");
    ASSERT_TEST(semantic_analyze(ctx), "Safety: Annotated source analyzes");

    SafetyResult res;
    ASSERT_TEST(safety_analyze(ctx, &res), "Safety: Annotated safety analysis runs");
    ASSERT_TEST(res.has_estop, "Safety: ESTOP_BOOL declaration marks e-stop coverage");
    ASSERT_TEST(res.critical_count > 0,
                "Safety: SAFE_BOOL output is treated as safety-critical");
    compiler_destroy(ctx);
}

/* TEST 20: Product language features for ATLAS IDE authoring */
void test_product_language_features() {
    const char *src =
        "/// Boiler startup interlock\n"
        "MAX_TEMP = 95\n"
        "VAR_INPUT temp IN celsius END_VAR\n"
        "VAR_OUTPUT alarm : BOOL END_VAR\n"
        "IF temp >= MAX_TEMP THEN alarm = ON ELSE alarm = OFF END\n"
        "USE boiler_startup_sequence\n";

    ASSERT_TEST(file_write("product_language_test.dsl", src),
                "Product: Wrote DSL feature input");

    CompilerCtx *ctx = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    ctx->quiet_mode = 1;
    ctx->print_generated_output = 0;
    ASSERT_TEST(compiler_compile(ctx, "product_language_test.dsl", "product_language_test.st"),
                "Product: DSL docs/constants/units/recipes compile");
    compiler_destroy(ctx);

    char *out = file_read("product_language_test.st");
    ASSERT_TEST(out != NULL, "Product: Feature output readable");
    ASSERT_TEST(out && strstr(out, "VAR CONSTANT") != NULL,
                "Product: Constant declaration section emitted");
    ASSERT_TEST(out && strstr(out, "MAX_TEMP : INT := 95") != NULL,
                "Product: Named constant emitted");
    ASSERT_TEST(out && strstr(out, "unit: celsius") != NULL,
                "Product: Variable unit metadata emitted");
    ASSERT_TEST(out && strstr(out, "Boiler startup interlock") != NULL,
                "Product: Documentation comment emitted");
    ASSERT_TEST(out && strstr(out, "USE recipe/template: boiler_startup_sequence") != NULL,
                "Product: Recipe/template hook emitted");
    free(out);
}

/* TEST 21: Multilingual aliases lex and parse into the same AST semantics */
void test_multilingual_dsl_aliases() {
    CompilerCtx *spanish = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    const char *spanish_src =
        "SI sensor = ENCENDIDO ENTONCES motor = ENCENDIDO SINO motor = APAGADO FIN\n";
    ASSERT_TEST(lexer_tokenize(spanish, spanish_src),
                "Multilingual: Spanish aliases lex");
    spanish->ast_root = parser_parse(spanish);
    ASSERT_TEST(spanish->ast_root && spanish->ast_root->child_count == 1 &&
                spanish->ast_root->children[0]->type == NODE_IF,
                "Multilingual: Spanish aliases parse to IF");
    compiler_destroy(spanish);

    CompilerCtx *hindi = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    const char *hindi_src = "अगर sensor = चालू तब motor = बंद अंत\n";
    ASSERT_TEST(lexer_tokenize(hindi, hindi_src),
                "Multilingual: Hindi aliases lex");
    hindi->ast_root = parser_parse(hindi);
    ASSERT_TEST(hindi->ast_root && hindi->ast_root->child_count == 1 &&
                hindi->ast_root->children[0]->type == NODE_IF,
                "Multilingual: Hindi aliases parse to IF");
    compiler_destroy(hindi);

    CompilerCtx *arabic = compiler_create(PLC_CODESYS, FMT_STRUCTURED_TEXT);
    const char *arabic_src = "إذا sensor = تشغيل ثم motor = إيقاف نهاية\n";
    ASSERT_TEST(lexer_tokenize(arabic, arabic_src),
                "Multilingual: Arabic aliases lex");
    arabic->ast_root = parser_parse(arabic);
    ASSERT_TEST(arabic->ast_root && arabic->ast_root->child_count == 1 &&
                arabic->ast_root->children[0]->type == NODE_IF,
                "Multilingual: Arabic aliases parse to IF");
    compiler_destroy(arabic);
}

int main() {
    printf("\n--- ATLAS TEST SUITE START ---\n\n");
    
    test_lexer();
    test_parser();
    test_security_hash_compare();
    test_safety();
    test_safety_write_write();
    test_circular();
    test_scope_accounting();
    test_translate_siemens_to_rockwell();
    test_translate_rockwell_to_codesys();
    test_codegen_control_flow();
    test_codegen_rockwell_timer();
    test_diagnostics_report();
    test_security_integrity();
    test_cpu_profiles_and_hardening();
    test_metadata_and_security_report();
    test_resource_and_overwrite_gates();
    test_lexer_hard_errors();
    test_parser_depth_guard();
    test_semantic_hardening_guards();
    test_optimizer_preserves_ast_shape();
    test_safety_annotations();
    test_product_language_features();
    test_multilingual_dsl_aliases();
    
    printf("\n--- RESULTS: %d/%d TESTS PASSED ---\n", tests_passed, total_tests);
    return (tests_passed == total_tests) ? 0 : 1;
}
