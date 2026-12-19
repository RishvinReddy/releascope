/**
 * Directional Diff Grounder
 * 
 * Deterministic unified-diff parser that rigorously separates:
 * - Removed lines: PREVIOUS CODE (baseline behavior before commit)
 * - Added lines: INTRODUCED CODE (new behavior introduced by commit)
 * - Context lines: UNCHANGED CODE (surrounding context)
 * 
 * Accurately detects operator-level deltas to prevent small-model diff bias
 * and directional inversion (e.g. confusing baseline XOR with introduced addition).
 */

export const KNOWN_OPERATORS: Record<string, string> = {
  '===': 'Strict equality (===)',
  '!==': 'Strict inequality (!==)',
  '>>>': 'Unsigned right shift (>>>)',
  '>>': 'Right shift (>>)',
  '<<': 'Left shift (<<)',
  '&&': 'Logical AND (&&)',
  '||': 'Logical OR (||)',
  '??': 'Nullish coalescing (??)',
  '++': 'Increment (++)',
  '--': 'Decrement (--)',
  '==': 'Loose equality (==)',
  '!=': 'Loose inequality (!=)',
  '>=': 'Greater than or equal (>=)',
  '<=': 'Less than or equal (<=)',
  '^': 'Bitwise XOR (^)',
  '+': 'Arithmetic addition (+)',
  '-': 'Arithmetic subtraction (-)',
  '*': 'Multiplication (*)',
  '/': 'Division (/)',
  '%': 'Modulo (%)',
  '&': 'Bitwise AND (&)',
  '|': 'Bitwise OR (|)',
  '~': 'Bitwise NOT (~)',
  '>': 'Greater than (>)',
  '<': 'Less than (<)',
  '!': 'Logical NOT (!)'
};

// Sorted by length descending for greedy tokenization (e.g. '===' before '==')
const SORTED_OPERATORS = Object.keys(KNOWN_OPERATORS).sort((a, b) => b.length - a.length);

export interface DiffHunkLine {
  type: 'context' | 'removed' | 'added';
  content: string;
  raw: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface OperatorDelta {
  previousCode: string;
  introducedCode: string;
  previousOperator: string;
  introducedOperator: string;
  description: string;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: DiffHunkLine[];
  previousCode: string[];
  introducedCode: string[];
  unchangedCode: string[];
  operatorDeltas: OperatorDelta[];
}

export interface GroundedFileDiff {
  oldPath: string;
  newPath: string;
  changeType: 'modified' | 'added' | 'deleted' | 'renamed' | 'binary';
  isBinary: boolean;
  hunks: DiffHunk[];
  allPreviousCode: string[];
  allIntroducedCode: string[];
  allOperatorDeltas: OperatorDelta[];
  summary: string;
}

export interface GroundedCommitDiff {
  files: GroundedFileDiff[];
  totalFiles: number;
  totalHunks: number;
  totalRemovedLines: number;
  totalAddedLines: number;
  allOperatorDeltas: OperatorDelta[];
  hasOperatorChanges: boolean;
  formattedExplanation: string;
}

export class DirectionalDiffGrounder {
  /**
   * Parse a full git diff (potentially multiple files and hunks) into structured GroundedCommitDiff
   */
  public parseCommitDiff(rawDiff: string): GroundedCommitDiff {
    if (!rawDiff || typeof rawDiff !== 'string' || !rawDiff.trim()) {
      return {
        files: [],
        totalFiles: 0,
        totalHunks: 0,
        totalRemovedLines: 0,
        totalAddedLines: 0,
        allOperatorDeltas: [],
        hasOperatorChanges: false,
        formattedExplanation: 'No code changes in diff.'
      };
    }

    const fileSections = this.splitFiles(rawDiff);
    const files: GroundedFileDiff[] = [];

    let totalHunks = 0;
    let totalRemoved = 0;
    let totalAdded = 0;
    const allDeltas: OperatorDelta[] = [];

    for (const section of fileSections) {
      const parsedFile = this.parseFileSection(section);
      if (parsedFile) {
        files.push(parsedFile);
        totalHunks += parsedFile.hunks.length;
        totalRemoved += parsedFile.allPreviousCode.length;
        totalAdded += parsedFile.allIntroducedCode.length;
        allDeltas.push(...parsedFile.allOperatorDeltas);
      }
    }

    const explanation = this.formatExplanation(files);

    return {
      files,
      totalFiles: files.length,
      totalHunks,
      totalRemovedLines: totalRemoved,
      totalAddedLines: totalAdded,
      allOperatorDeltas: allDeltas,
      hasOperatorChanges: allDeltas.length > 0,
      formattedExplanation: explanation
    };
  }

  /**
   * Split raw diff by file boundaries (diff --git or Index: headers)
   */
  private splitFiles(rawDiff: string): string[] {
    const lines = rawDiff.split(/\r?\n/);
    const sections: string[] = [];
    let currentLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('diff --git ') || line.startsWith('Index: ')) {
        if (currentLines.length > 0) {
          sections.push(currentLines.join('\n'));
          currentLines = [];
        }
      }
      currentLines.push(line);
    }

    if (currentLines.length > 0) {
      sections.push(currentLines.join('\n'));
    }

    return sections;
  }

  /**
   * Parse a single file diff section
   */
  public parseFileSection(fileDiffText: string): GroundedFileDiff | null {
    if (!fileDiffText.trim()) return null;

    const lines = fileDiffText.split(/\r?\n/);
    let oldPath = 'unknown';
    let newPath = 'unknown';
    let changeType: GroundedFileDiff['changeType'] = 'modified';
    let isBinary = false;

    // Check header lines
    for (const line of lines) {
      if (line.startsWith('diff --git ')) {
        const parts = line.slice(11).split(' ');
        if (parts.length >= 2) {
          oldPath = parts[0].replace(/^a\//, '');
          newPath = parts[1].replace(/^b\//, '');
        }
      } else if (line.startsWith('--- ')) {
        const p = line.slice(4).trim();
        if (p === '/dev/null') {
          changeType = 'added';
        } else {
          oldPath = p.replace(/^(a\/|\/)/, '');
        }
      } else if (line.startsWith('+++ ')) {
        const p = line.slice(4).trim();
        if (p === '/dev/null') {
          changeType = 'deleted';
        } else {
          newPath = p.replace(/^(b\/|\/)/, '');
        }
      } else if (line.startsWith('new file mode ')) {
        changeType = 'added';
      } else if (line.startsWith('deleted file mode ')) {
        changeType = 'deleted';
      } else if (line.startsWith('similarity index ') || line.startsWith('rename from ')) {
        changeType = 'renamed';
      } else if (line.includes('Binary files ') || line.includes('GIT binary patch')) {
        isBinary = true;
        changeType = 'binary';
      }
    }

    if (newPath === 'unknown' && oldPath !== 'unknown') newPath = oldPath;
    if (oldPath === 'unknown' && newPath !== 'unknown') oldPath = newPath;

    if (isBinary) {
      return {
        oldPath,
        newPath,
        changeType: 'binary',
        isBinary: true,
        hunks: [],
        allPreviousCode: [],
        allIntroducedCode: [],
        allOperatorDeltas: [],
        summary: `Binary file ${newPath} changed.`
      };
    }

    // Split hunks
    const hunks: DiffHunk[] = [];
    let currentHunkLines: string[] = [];
    let currentHeader = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('@@ ')) {
        if (currentHeader) {
          const parsed = this.parseHunk(currentHeader, currentHunkLines);
          if (parsed) hunks.push(parsed);
          currentHunkLines = [];
        }
        currentHeader = line;
      } else if (currentHeader) {
        currentHunkLines.push(line);
      }
    }

    if (currentHeader) {
      const parsed = this.parseHunk(currentHeader, currentHunkLines);
      if (parsed) hunks.push(parsed);
    }

    const allPrevious: string[] = [];
    const allIntroduced: string[] = [];
    const allDeltas: OperatorDelta[] = [];

    for (const h of hunks) {
      allPrevious.push(...h.previousCode);
      allIntroduced.push(...h.introducedCode);
      allDeltas.push(...h.operatorDeltas);
    }

    let summary = `File ${newPath} modified: ${allPrevious.length} line(s) removed, ${allIntroduced.length} line(s) introduced across ${hunks.length} hunk(s).`;
    if (changeType === 'added') {
      summary = `File ${newPath} added: ${allIntroduced.length} line(s) introduced.`;
    } else if (changeType === 'deleted') {
      summary = `File ${oldPath} deleted: ${allPrevious.length} line(s) removed.`;
    } else if (changeType === 'renamed') {
      summary = `File renamed from ${oldPath} to ${newPath}.`;
    }

    return {
      oldPath,
      newPath,
      changeType,
      isBinary,
      hunks,
      allPreviousCode: allPrevious,
      allIntroducedCode: allIntroduced,
      allOperatorDeltas: allDeltas,
      summary
    };
  }

  /**
   * Parse a single hunk given header `@@ -start,count +start,count @@` and lines
   */
  public parseHunk(header: string, lines: string[]): DiffHunk | null {
    const match = header.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    const oldStart = match ? parseInt(match[1], 10) : 1;
    const oldCount = match ? (match[2] !== undefined ? parseInt(match[2], 10) : 1) : 0;
    const newStart = match ? parseInt(match[3], 10) : 1;
    const newCount = match ? (match[4] !== undefined ? parseInt(match[4], 10) : 1) : 0;

    let curOld = oldStart;
    let curNew = newStart;

    const hunkLines: DiffHunkLine[] = [];
    const previousCode: string[] = [];
    const introducedCode: string[] = [];
    const unchangedCode: string[] = [];

    // Pending blocks for delta comparison
    const pairedChanges: Array<{ removed: string[]; added: string[] }> = [];
    let currentRemovedBlock: string[] = [];
    let currentAddedBlock: string[] = [];

    const flushBlock = () => {
      if (currentRemovedBlock.length > 0 || currentAddedBlock.length > 0) {
        pairedChanges.push({
          removed: [...currentRemovedBlock],
          added: [...currentAddedBlock]
        });
        currentRemovedBlock = [];
        currentAddedBlock = [];
      }
    };

    for (const raw of lines) {
      if (raw.startsWith('+')) {
        const content = raw.slice(1);
        hunkLines.push({
          type: 'added',
          content,
          raw,
          newLineNumber: curNew
        });
        introducedCode.push(content);
        currentAddedBlock.push(content);
        curNew++;
      } else if (raw.startsWith('-')) {
        const content = raw.slice(1);
        hunkLines.push({
          type: 'removed',
          content,
          raw,
          oldLineNumber: curOld
        });
        previousCode.push(content);
        currentRemovedBlock.push(content);
        curOld++;
      } else if (raw.startsWith(' ') || raw === '') {
        flushBlock();
        const content = raw.startsWith(' ') ? raw.slice(1) : raw;
        hunkLines.push({
          type: 'context',
          content,
          raw,
          oldLineNumber: curOld,
          newLineNumber: curNew
        });
        unchangedCode.push(content);
        curOld++;
        curNew++;
      }
    }
    flushBlock();

    // Detect operator deltas across paired change blocks
    const operatorDeltas: OperatorDelta[] = [];
    for (const block of pairedChanges) {
      if (block.removed.length > 0 && block.added.length > 0) {
        const deltas = this.findOperatorDeltasInBlock(block.removed, block.added);
        operatorDeltas.push(...deltas);
      }
    }

    return {
      header,
      oldStart,
      oldCount,
      newStart,
      newCount,
      lines: hunkLines,
      previousCode,
      introducedCode,
      unchangedCode,
      operatorDeltas
    };
  }

  /**
   * Compare lines in a change block to find exact operator replacements
   */
  public findOperatorDeltasInBlock(removedLines: string[], addedLines: string[]): OperatorDelta[] {
    const deltas: OperatorDelta[] = [];

    // Pair 1-to-1 if single line or matching line count
    const minLen = Math.min(removedLines.length, addedLines.length);

    for (let i = 0; i < minLen; i++) {
      const prev = removedLines[i];
      const intro = addedLines[i];

      const lineDeltas = this.compareSingleLineOperators(prev, intro);
      deltas.push(...lineDeltas);
    }

    return deltas;
  }

  /**
   * Compare two lines for operator differences
   */
  public compareSingleLineOperators(previousLine: string, introducedLine: string): OperatorDelta[] {
    const deltas: OperatorDelta[] = [];

    const prevTokens = this.tokenizeOperators(previousLine);
    const introTokens = this.tokenizeOperators(introducedLine);

    // If structure has same number of tokens and non-operator parts match
    if (prevTokens.nonOperators.length === introTokens.nonOperators.length) {
      const matchNonOps = prevTokens.nonOperators.every(
        (part, idx) => part === introTokens.nonOperators[idx]
      );

      if (matchNonOps && prevTokens.operators.length === introTokens.operators.length) {
        for (let idx = 0; idx < prevTokens.operators.length; idx++) {
          const prevOp = prevTokens.operators[idx];
          const introOp = introTokens.operators[idx];

          if (prevOp !== introOp) {
            const prevDesc = KNOWN_OPERATORS[prevOp] || `'${prevOp}'`;
            const introDesc = KNOWN_OPERATORS[introOp] || `'${introOp}'`;

            deltas.push({
              previousCode: previousLine.trim(),
              introducedCode: introducedLine.trim(),
              previousOperator: prevOp,
              introducedOperator: introOp,
              description: `${prevDesc} replaced by ${introDesc}.`
            });
          }
        }
        return deltas;
      }
    }

    // Fallback: character-level prefix/suffix matching to isolate operator
    const pTrim = previousLine.trim();
    const iTrim = introducedLine.trim();

    let prefixLen = 0;
    while (
      prefixLen < pTrim.length &&
      prefixLen < iTrim.length &&
      pTrim[prefixLen] === iTrim[prefixLen]
    ) {
      prefixLen++;
    }

    let pSuffix = pTrim.length - 1;
    let iSuffix = iTrim.length - 1;
    while (
      pSuffix >= prefixLen &&
      iSuffix >= prefixLen &&
      pTrim[pSuffix] === iTrim[iSuffix]
    ) {
      pSuffix--;
      iSuffix--;
    }

    const prevDiff = pTrim.slice(prefixLen, pSuffix + 1).trim();
    const introDiff = iTrim.slice(prefixLen, iSuffix + 1).trim();

    if (prevDiff && introDiff && prevDiff !== introDiff) {
      const prevDesc = KNOWN_OPERATORS[prevDiff] || `'${prevDiff}'`;
      const introDesc = KNOWN_OPERATORS[introDiff] || `'${introDiff}'`;

      deltas.push({
        previousCode: pTrim,
        introducedCode: iTrim,
        previousOperator: prevDiff,
        introducedOperator: introDiff,
        description: `${prevDesc} replaced by ${introDesc}.`
      });
    }

    return deltas;
  }

  /**
   * Tokenize line into operators and non-operator chunks
   */
  private tokenizeOperators(line: string): { operators: string[]; nonOperators: string[] } {
    const operators: string[] = [];
    const nonOperators: string[] = [];

    let pos = 0;
    let lastPos = 0;

    while (pos < line.length) {
      let matchedOp: string | null = null;

      for (const op of SORTED_OPERATORS) {
        if (line.startsWith(op, pos)) {
          // Avoid matching '-' inside variable identifiers (though rare in TS/JS)
          matchedOp = op;
          break;
        }
      }

      if (matchedOp) {
        nonOperators.push(line.slice(lastPos, pos));
        operators.push(matchedOp);
        pos += matchedOp.length;
        lastPos = pos;
      } else {
        pos++;
      }
    }

    nonOperators.push(line.slice(lastPos));

    return { operators, nonOperators };
  }

  /**
   * Produce a human-readable and LLM-ready directional grounding block
   */
  public formatExplanation(files: GroundedFileDiff[]): string {
    const sections: string[] = [];

    for (const file of files) {
      const fileHeader = `### FILE: ${file.newPath} (${file.changeType.toUpperCase()})`;
      const hunksText: string[] = [];

      for (let hIdx = 0; hIdx < file.hunks.length; hIdx++) {
        const hunk = file.hunks[hIdx];
        const hunkLines: string[] = [`Hunk #${hIdx + 1} (${hunk.header}):`];

        if (hunk.previousCode.length > 0) {
          hunkLines.push(`  PREVIOUS CODE (Baseline before this commit):`);
          for (const line of hunk.previousCode) {
            hunkLines.push(`    ${line}`);
          }
        }

        if (hunk.introducedCode.length > 0) {
          hunkLines.push(`  INTRODUCED CODE (New code added by this commit):`);
          for (const line of hunk.introducedCode) {
            hunkLines.push(`    ${line}`);
          }
        }

        if (hunk.operatorDeltas.length > 0) {
          hunkLines.push(`  EXACT CHANGE:`);
          for (const d of hunk.operatorDeltas) {
            hunkLines.push(`    ${d.description}`);
          }
        }

        hunksText.push(hunkLines.join('\n'));
      }

      sections.push(`${fileHeader}\n${hunksText.join('\n\n')}`);
    }

    return sections.join('\n\n');
  }
}

export const directionalDiffGrounder = new DirectionalDiffGrounder();

