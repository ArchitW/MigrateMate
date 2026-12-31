#ifndef STATS_H
#define STATS_H

#include <stddef.h>
#include <stdint.h>

typedef struct TextStats {
    unsigned long lines;
    unsigned long words;
    unsigned long bytes;
    uint32_t checksum;
} TextStats;

uint32_t fnv1a_init(void);
uint32_t fnv1a_update(uint32_t hash, const unsigned char *data, size_t len);

void stats_init(TextStats *stats);
void stats_feed(TextStats *stats, const unsigned char *data, size_t len, int *in_word);

#endif /* STATS_H */
