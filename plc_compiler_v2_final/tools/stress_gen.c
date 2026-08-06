/*
 * stress_gen.c — Generate huge DSL programs for stress testing.
 *
 * Example:
 *   stress_gen --lines 1000000 --out big.dsl
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void usage(const char *prog) {
    fprintf(stderr, "Usage: %s --lines <N> --out <file.dsl>\n", prog);
}

static int arg_eq(const char *a, const char *b) { return a && b && strcmp(a, b) == 0; }

int main(int argc, char **argv) {
    long lines = 0;
    const char *out_path = NULL;

    for (int i = 1; i < argc; i++) {
        if (arg_eq(argv[i], "--lines") && i + 1 < argc) {
            lines = atol(argv[++i]);
        } else if (arg_eq(argv[i], "--out") && i + 1 < argc) {
            out_path = argv[++i];
        } else if (arg_eq(argv[i], "--help") || arg_eq(argv[i], "-h")) {
            usage(argv[0]);
            return 0;
        }
    }

    if (lines <= 0 || !out_path) {
        usage(argv[0]);
        return 1;
    }

    FILE *f = fopen(out_path, "wb");
    if (!f) {
        fprintf(stderr, "ERROR: cannot write '%s'\n", out_path);
        return 1;
    }

    fprintf(f, "# Stress DSL generated: %ld lines\n\n", lines);

    // Keep it valid DSL but diverse enough for lexer/parser/symbol table.
    // Pattern: IF IN_i = ON THEN OUT_i = ON ELSE OUT_i = OFF END
    for (long i = 1; i <= lines; i++) {
        fprintf(f, "IF in_%ld = ON THEN out_%ld = ON ELSE out_%ld = OFF END\n", i, i, i);
    }

    fclose(f);
    return 0;
}

