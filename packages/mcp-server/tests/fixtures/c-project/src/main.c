#include <stdio.h>
#include <iostream>
#include "types.h"
#include "parser.h"
#include "guarded_a.h"
#include "raw_a.h"
#include PLATFORM_HEADER

// #include "line_comment.h"
/*
 * #include "block_comment.h"
 */
#if 0
#include "dead_branch.h"
#endif

int main(void) {
  Record rec;
  if (parse_record("1", &rec) == 0) {
    printf("%d\n", rec.id);
  }
  return 0;
}
