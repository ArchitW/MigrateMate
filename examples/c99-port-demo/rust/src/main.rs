use std::env;
use std::fs::File;
use std::io::{self, Read, Write};
use std::process::ExitCode;

use textstats::TextStats;

const READ_BUF_SIZE: usize = 4096;

fn process_stream<R: Read>(mut reader: R) -> io::Result<TextStats> {
    let mut buf = [0u8; READ_BUF_SIZE];
    let mut stats = TextStats::new();
    let mut in_word = false;

    loop {
        let n = reader.read(&mut buf)?;
        if n == 0 {
            break;
        }
        stats.feed(&buf[..n], &mut in_word);
    }

    Ok(stats)
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().collect();
    if args.len() > 2 {
        let _ = writeln!(io::stderr(), "usage: textstats [file]");
        return ExitCode::from(2);
    }

    let stats_result = if args.len() == 2 && args[1] != "-" {
        match File::open(&args[1]) {
            Ok(file) => process_stream(file),
            Err(_) => {
                let _ = writeln!(io::stderr(), "error: cannot open input file");
                return ExitCode::from(1);
            }
        }
    } else {
        process_stream(io::stdin().lock())
    };

    match stats_result {
        Ok(stats) => {
            if io::stdout().write_all(stats.format_line().as_bytes()).is_err() {
                return ExitCode::from(1);
            }
            ExitCode::SUCCESS
        }
        Err(_) => {
            let _ = writeln!(io::stderr(), "error: failed to read input");
            ExitCode::from(1)
        }
    }
}
