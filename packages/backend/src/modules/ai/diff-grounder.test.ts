import { describe, it, expect } from 'vitest';
import { DirectionalDiffGrounder } from './diff-grounder.js';

describe('Phase 12.6 Step 2 — Directional Diff Grounder', () => {
  const grounder = new DirectionalDiffGrounder();

  // Test 1: XOR replaced by addition (The exact controlled CRC32 case)
  it('correctly identifies XOR replaced by addition', () => {
    const rawDiff = `diff --git a/src/lib/checksum.ts b/src/lib/checksum.ts
--- a/src/lib/checksum.ts
+++ b/src/lib/checksum.ts
@@ -21,7 +21,7 @@ const crcTable = makeCRCTable();
 export function calculateCRC32(data: Uint8Array): string {
   let crc = 0 ^ -1;
   for (let i = 0; i < data.length; i++) {
-    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];
   }
   crc = (crc ^ -1) >>> 0;
   return crc.toString(16).padStart(8, "0");`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.totalFiles).toBe(1);
    expect(result.files[0].allPreviousCode).toEqual([
      '    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];'
    ]);
    expect(result.files[0].allIntroducedCode).toEqual([
      '    crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];'
    ]);
    expect(result.allOperatorDeltas).toHaveLength(1);
    expect(result.allOperatorDeltas[0].previousOperator).toBe('^');
    expect(result.allOperatorDeltas[0].introducedOperator).toBe('+');
    expect(result.allOperatorDeltas[0].description).toBe(
      'Bitwise XOR (^) replaced by Arithmetic addition (+).'
    );
  });

  // Test 2: Addition replaced by XOR
  it('correctly identifies addition replaced by XOR (remediation direction)', () => {
    const rawDiff = `diff --git a/src/lib/checksum.ts b/src/lib/checksum.ts
--- a/src/lib/checksum.ts
+++ b/src/lib/checksum.ts
@@ -21,7 +21,7 @@
-    crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.allOperatorDeltas).toHaveLength(1);
    expect(result.allOperatorDeltas[0].previousOperator).toBe('+');
    expect(result.allOperatorDeltas[0].introducedOperator).toBe('^');
    expect(result.allOperatorDeltas[0].description).toBe(
      'Arithmetic addition (+) replaced by Bitwise XOR (^).'
    );
  });

  // Test 3: Multiple operators changed
  it('identifies multiple operator replacements on a line or hunk', () => {
    const rawDiff = `diff --git a/src/math.ts b/src/math.ts
--- a/src/math.ts
+++ b/src/math.ts
@@ -10,3 +10,3 @@
-const val = a ^ b & c;
+const val = a + b | c;`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.allOperatorDeltas).toHaveLength(2);
    expect(result.allOperatorDeltas[0].description).toBe(
      'Bitwise XOR (^) replaced by Arithmetic addition (+).'
    );
    expect(result.allOperatorDeltas[1].description).toBe(
      'Bitwise AND (&) replaced by Bitwise OR (|).'
    );
  });

  // Test 4: Multiple files
  it('handles diffs with multiple changed files', () => {
    const rawDiff = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,3 +1,3 @@
-const a = 1;
+const a = 2;
diff --git a/src/b.ts b/src/b.ts
--- a/src/b.ts
+++ b/src/b.ts
@@ -1,3 +1,3 @@
-const b = x === y;
+const b = x !== y;`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.totalFiles).toBe(2);
    expect(result.files[0].newPath).toBe('src/a.ts');
    expect(result.files[1].newPath).toBe('src/b.ts');
    expect(result.files[1].allOperatorDeltas).toHaveLength(1);
    expect(result.files[1].allOperatorDeltas[0].description).toBe(
      'Strict equality (===) replaced by Strict inequality (!==).'
    );
  });

  // Test 5: Multiple hunks in a single file
  it('processes multiple hunks in a single file with independent line tracking', () => {
    const rawDiff = `diff --git a/src/module.ts b/src/module.ts
--- a/src/module.ts
+++ b/src/module.ts
@@ -10,3 +10,3 @@
-const first = a + b;
+const first = a - b;
@@ -50,3 +50,3 @@
-const second = x && y;
+const second = x || y;`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.totalFiles).toBe(1);
    expect(result.totalHunks).toBe(2);
    expect(result.files[0].hunks).toHaveLength(2);
    expect(result.files[0].hunks[0].operatorDeltas[0].description).toBe(
      'Arithmetic addition (+) replaced by Arithmetic subtraction (-).'
    );
    expect(result.files[0].hunks[1].operatorDeltas[0].description).toBe(
      'Logical AND (&&) replaced by Logical OR (||).'
    );
  });

  // Test 6: Added file
  it('parses newly added files where previous code is empty', () => {
    const rawDiff = `diff --git a/src/new-file.ts b/src/new-file.ts
new file mode 100644
--- /dev/null
+++ b/src/new-file.ts
@@ -0,0 +1,3 @@
+export function hello(): string {
+  return 'world';
+}`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.totalFiles).toBe(1);
    expect(result.files[0].changeType).toBe('added');
    expect(result.files[0].allPreviousCode).toHaveLength(0);
    expect(result.files[0].allIntroducedCode).toEqual([
      'export function hello(): string {',
      "  return 'world';",
      '}'
    ]);
  });

  // Test 7: Deleted file
  it('parses deleted files where introduced code is empty', () => {
    const rawDiff = `diff --git a/src/deprecated.ts b/src/deprecated.ts
deleted file mode 100644
--- a/src/deprecated.ts
+++ /dev/null
@@ -1,2 +0,0 @@
-export function oldFunction() {}
-export const legacy = true;`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.totalFiles).toBe(1);
    expect(result.files[0].changeType).toBe('deleted');
    expect(result.files[0].allPreviousCode).toEqual([
      'export function oldFunction() {}',
      'export const legacy = true;'
    ]);
    expect(result.files[0].allIntroducedCode).toHaveLength(0);
  });

  // Test 8: Renamed file
  it('parses renamed files preserving old and new paths', () => {
    const rawDiff = `diff --git a/src/old-name.ts b/src/new-name.ts
similarity index 100%
rename from src/old-name.ts
rename to src/new-name.ts`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.totalFiles).toBe(1);
    expect(result.files[0].changeType).toBe('renamed');
    expect(result.files[0].oldPath).toBe('src/old-name.ts');
    expect(result.files[0].newPath).toBe('src/new-name.ts');
  });

  // Test 9: Context-only lines
  it('identifies unchanged context lines and does not treat them as added or removed', () => {
    const rawDiff = `diff --git a/src/context.ts b/src/context.ts
--- a/src/context.ts
+++ b/src/context.ts
@@ -1,5 +1,5 @@
 function test() {
   const a = 1;
-  const b = a + 2;
+  const b = a - 2;
   return b;
 }`;

    const result = grounder.parseCommitDiff(rawDiff);
    const hunk = result.files[0].hunks[0];
    expect(hunk.unchangedCode).toEqual([
      'function test() {',
      '  const a = 1;',
      '  return b;',
      '}'
    ]);
    expect(hunk.previousCode).toEqual(['  const b = a + 2;']);
    expect(hunk.introducedCode).toEqual(['  const b = a - 2;']);
  });

  // Test 10: Empty diff
  it('handles empty diff string safely without errors', () => {
    const result = grounder.parseCommitDiff('');
    expect(result.totalFiles).toBe(0);
    expect(result.totalHunks).toBe(0);
    expect(result.hasOperatorChanges).toBe(false);
    expect(result.formattedExplanation).toBe('No code changes in diff.');
  });

  // Test 11: Malformed diff
  it('handles malformed or truncated diffs gracefully without crashing', () => {
    const malformed = 'Not a diff header\nJust random text\n@@ invalid hunk @@\n+random added line';
    const result = grounder.parseCommitDiff(malformed);
    expect(result).toBeDefined();
    expect(Array.isArray(result.files)).toBe(true);
  });

  // Test 12: Binary diff
  it('handles binary file diffs safely without attempting text hunk parsing', () => {
    const rawDiff = `diff --git a/assets/image.png b/assets/image.png
Binary files a/assets/image.png and b/assets/image.png differ`;

    const result = grounder.parseCommitDiff(rawDiff);
    expect(result.totalFiles).toBe(1);
    expect(result.files[0].isBinary).toBe(true);
    expect(result.files[0].changeType).toBe('binary');
    expect(result.files[0].hunks).toHaveLength(0);
    expect(result.files[0].summary).toBe('Binary file assets/image.png changed.');
  });
});
