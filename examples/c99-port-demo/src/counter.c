#include "stats.h"

static int is_ascii_space(unsigned char ch) {
    return ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r' || ch == '\v' || ch == '\f';
}

void stats_init(TextStats *stats) {
    stats->lines = 0;
    stats->words = 0;
    stats->bytes = 0;
    stats->checksum = fnv1a_init();
}

void stats_feed(TextStats *stats, const unsigned char *data, size_t len, int *in_word) {
    size_t i;
    stats->bytes += (unsigned long)len;
    stats->checksum = fnv1a_update(stats->checksum, data, len);

    for (i = 0; i < len; i++) {
        unsigned char ch = data[i];
        if (ch == '\n') {
            stats->lines += 1;
        }
        if (is_ascii_space(ch)) {
            *in_word = 0;
        } else if (!*in_word) {
            *in_word = 1;
            stats->words += 1;
        }
    }
}
