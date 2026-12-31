CC ?= gcc
CFLAGS ?= -std=c99 -Wall -Wextra -Werror -O2
SANFLAGS ?= -std=c99 -Wall -Wextra -Werror -g -O1 -fsanitize=address,undefined

SRCS := src/checksum.c src/counter.c src/main.c
OBJS := $(SRCS:src/%.c=build/%.o)
TARGET := build/textstats
SAN_TARGET := build/textstats-san

.PHONY: all clean sanitize

all: $(TARGET)

build:
	mkdir -p build

build/%.o: src/%.c src/stats.h | build
	$(CC) $(CFLAGS) -c $< -o $@

$(TARGET): $(OBJS)
	$(CC) $(CFLAGS) $(OBJS) -o $@

sanitize: | build
	$(CC) $(SANFLAGS) $(SRCS) -o $(SAN_TARGET)

clean:
	rm -rf build
