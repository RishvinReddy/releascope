import type { NormalizedLogResult } from './log.types.js';

// Regex for matching ANSI escape sequences (CSI, OSC, SGR color codes, cursor movement, etc.)
// Matches ESC [ ... m or ESC [ ... K etc.
const ANSI_ESCAPE_REGEX = /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g;

// Control characters to remove (ASCII 0-8, 11-12, 14-31, 127), preserving \t (9) and \n (10)
const CONTROL_CHARACTERS_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

export class LogNormalizer {
  /**
   * Normalize raw log text by stripping ANSI escape sequences,
   * standardizing line endings, trimming excessive blank lines,
   * while strictly preserving file paths, stack traces, and line indices.
   */
  public normalize(rawText: string): NormalizedLogResult {
    if (!rawText) {
      return { content: '', linesCount: 0 };
    }

    // 1. Standardize line breaks: CRLF and isolated CR to LF
    let cleaned = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    // 2. Strip ANSI escape sequences (terminal styling, colors, and cursor codes)
    cleaned = cleaned.replace(ANSI_ESCAPE_REGEX, '');

    // 3. Strip non-printable control characters (preserving tab \t and newline \n)
    cleaned = cleaned.replace(CONTROL_CHARACTERS_REGEX, '');

    // 4. Collapse excessive consecutive blank lines (> 2) to at most 2 to reduce bloat
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

    // Count lines
    const lines = cleaned.split('\n');

    return {
      content: cleaned,
      linesCount: lines.length
    };
  }
}

export const logNormalizer = new LogNormalizer();
