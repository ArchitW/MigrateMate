#include "stats.h"

#define FNV1A_OFFSET_BASIS 2166136261u
#define FNV1A_PRIME 16777619u

uint32_t fnv1a_init(void) {
    return FNV1A_OFFSET_BASIS;
}

uint32_t fnv1a_update(uint32_t hash, const unsigned char *data, size_t len) {
    size_t i;
    for (i = 0; i < len; i++) {
        hash ^= (uint32_t)data[i];
        hash *= FNV1A_PRIME;
    }
    return hash;
}
