#include "parser.h"
#include "types.h"

int parse_record(const char *input, Record *out) {
  if (!input || !out) {
    return -1;
  }
  out->id = 1;
  out->label = input;
  return 0;
}
