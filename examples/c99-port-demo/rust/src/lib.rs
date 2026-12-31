pub const FNV1A_OFFSET_BASIS: u32 = 2_166_136_261;
pub const FNV1A_PRIME: u32 = 16_777_619;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TextStats {
    pub lines: u64,
    pub words: u64,
    pub bytes: u64,
    pub checksum: u32,
}

impl Default for TextStats {
    fn default() -> Self {
        Self::new()
    }
}

impl TextStats {
    pub fn new() -> Self {
        Self {
            lines: 0,
            words: 0,
            bytes: 0,
            checksum: fnv1a_init(),
        }
    }

    pub fn feed(&mut self, data: &[u8], in_word: &mut bool) {
        self.bytes += data.len() as u64;
        self.checksum = fnv1a_update(self.checksum, data);

        for &ch in data {
            if ch == b'\n' {
                self.lines += 1;
            }
            if is_ascii_space(ch) {
                *in_word = false;
            } else if !*in_word {
                *in_word = true;
                self.words += 1;
            }
        }
    }

    pub fn format_line(&self) -> String {
        format!(
            "lines={} words={} bytes={} checksum={:08x}\n",
            self.lines, self.words, self.bytes, self.checksum
        )
    }
}

pub fn fnv1a_init() -> u32 {
    FNV1A_OFFSET_BASIS
}

pub fn fnv1a_update(mut hash: u32, data: &[u8]) -> u32 {
    for &byte in data {
        hash ^= u32::from(byte);
        hash = hash.wrapping_mul(FNV1A_PRIME);
    }
    hash
}

fn is_ascii_space(ch: u8) -> bool {
    matches!(ch, b' ' | b'\t' | b'\n' | b'\r' | 0x0b | 0x0c)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_input_matches_fnv_offset_basis() {
        let mut stats = TextStats::new();
        let mut in_word = false;
        stats.feed(b"", &mut in_word);
        assert_eq!(stats.lines, 0);
        assert_eq!(stats.words, 0);
        assert_eq!(stats.bytes, 0);
        assert_eq!(stats.checksum, FNV1A_OFFSET_BASIS);
    }

    #[test]
    fn counts_chunked_words_across_boundary() {
        let mut stats = TextStats::new();
        let mut in_word = false;
        stats.feed(b"hel", &mut in_word);
        stats.feed(b"lo world\n", &mut in_word);
        assert_eq!(stats.lines, 1);
        assert_eq!(stats.words, 2);
        assert_eq!(stats.bytes, 12);
    }
}
