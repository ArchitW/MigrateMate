#include "stats.h"

#include <stdio.h>
#include <string.h>

#define READ_BUF_SIZE 4096

static int process_stream(FILE *fp, TextStats *stats) {
    unsigned char buf[READ_BUF_SIZE];
    int in_word = 0;
    size_t n;

    stats_init(stats);
    while ((n = fread(buf, 1, sizeof(buf), fp)) > 0) {
        stats_feed(stats, buf, n, &in_word);
    }
    if (ferror(fp)) {
        return -1;
    }
    return 0;
}

static void print_stats(const TextStats *stats) {
    printf(
        "lines=%lu words=%lu bytes=%lu checksum=%08x\n",
        stats->lines,
        stats->words,
        stats->bytes,
        (unsigned int)stats->checksum
    );
}

int main(int argc, char **argv) {
    TextStats stats;
    FILE *fp = stdin;
    int close_fp = 0;

    if (argc > 2) {
        fprintf(stderr, "usage: textstats [file]\n");
        return 2;
    }

    if (argc == 2 && strcmp(argv[1], "-") != 0) {
        fp = fopen(argv[1], "rb");
        if (fp == NULL) {
            fprintf(stderr, "error: cannot open input file\n");
            return 1;
        }
        close_fp = 1;
    }

    if (process_stream(fp, &stats) != 0) {
        if (close_fp) {
            fclose(fp);
        }
        fprintf(stderr, "error: failed to read input\n");
        return 1;
    }

    if (close_fp) {
        fclose(fp);
    }

    print_stats(&stats);
    return 0;
}
