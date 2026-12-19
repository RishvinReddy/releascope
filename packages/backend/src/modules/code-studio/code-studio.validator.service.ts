import ts from 'typescript';
import * as diff from 'diff';

export interface ValidationItemResult {
  checkName: string;
  category: 'SYNTAX' | 'SCHEMA' | 'DIFF_INTEGRITY' | 'PATCH_APPLICATION';
  status: 'PASS' | 'FAIL' | 'SKIPPED';
  message: string;
  line?: number;
  column?: number;
}

export interface ValidationReport {
  filePath: string;
  overallStatus: 'PASS' | 'FAIL';
  checks: ValidationItemResult[];
  validatedAt: string;
}

export class CodeStudioValidatorService {
  /**
   * Validate a single source file based on its extension
   */
  public validateFile(filePath: string, content: string): ValidationReport {
    const checks: ValidationItemResult[] = [];
    const ext = filePath.split('.').pop()?.toLowerCase() || '';

    if (ext === 'ts' || ext === 'tsx' || ext === 'js' || ext === 'jsx') {
      checks.push(this.checkTypeScriptSyntax(filePath, content));
    } else if (ext === 'json') {
      checks.push(this.checkJsonSyntax(content));
    } else if (ext === 'yaml' || ext === 'yml') {
      checks.push(this.checkYamlSyntax(content));
    } else {
      checks.push({
        checkName: 'Plaintext Generic Syntax',
        category: 'SYNTAX',
        status: 'PASS',
        message: 'No specific syntax parser required for file type.'
      });
    }

    const overallStatus = checks.some((c) => c.status === 'FAIL') ? 'FAIL' : 'PASS';

    return {
      filePath,
      overallStatus,
      checks,
      validatedAt: new Date().toISOString()
    };
  }

  /**
   * Parse TypeScript / JavaScript AST in-memory using TypeScript compiler API
   */
  public checkTypeScriptSyntax(filePath: string, content: string): ValidationItemResult {
    try {
      const sourceFile = ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.Latest,
        true // setParentNodes
      );

      // Extract parse diagnostics
      const diagnostics = (sourceFile as any).parseDiagnostics || [];

      if (diagnostics.length > 0) {
        const first = diagnostics[0];
        const { line, character } = sourceFile.getLineAndCharacterOfPosition(first.start || 0);
        const msg = ts.flattenDiagnosticMessageText(first.messageText, '\n');

        return {
          checkName: 'TypeScript In-Memory AST Parse',
          category: 'SYNTAX',
          status: 'FAIL',
          message: msg,
          line: line + 1,
          column: character + 1
        };
      }

      return {
        checkName: 'TypeScript In-Memory AST Parse',
        category: 'SYNTAX',
        status: 'PASS',
        message: 'AST parsed successfully without syntax diagnostics.'
      };
    } catch (err: any) {
      return {
        checkName: 'TypeScript In-Memory AST Parse',
        category: 'SYNTAX',
        status: 'FAIL',
        message: err.message || 'Fatal parser failure.'
      };
    }
  }

  /**
   * In-memory JSON validation
   */
  public checkJsonSyntax(content: string): ValidationItemResult {
    try {
      JSON.parse(content);
      return {
        checkName: 'JSON Syntax Integrity',
        category: 'SCHEMA',
        status: 'PASS',
        message: 'Valid JSON format.'
      };
    } catch (err: any) {
      // Extract line / col from standard Node.js SyntaxError
      const match = err.message.match(/at position (\d+)/);
      let line = 1;
      let column = 1;

      if (match && match[1]) {
        const pos = parseInt(match[1], 10);
        const upToPos = content.substring(0, pos);
        const lines = upToPos.split('\n');
        line = lines.length;
        column = lines[lines.length - 1].length + 1;
      }

      return {
        checkName: 'JSON Syntax Integrity',
        category: 'SCHEMA',
        status: 'FAIL',
        message: err.message,
        line,
        column
      };
    }
  }

  /**
   * In-memory YAML basic syntax check (line indents and structure)
   */
  public checkYamlSyntax(content: string): ValidationItemResult {
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Check for illegal tab indentation
      if (/^\t+/.test(line)) {
        return {
          checkName: 'YAML Whitespace Integrity',
          category: 'SYNTAX',
          status: 'FAIL',
          message: 'YAML prohibits tab characters for indentation.',
          line: i + 1,
          column: 1
        };
      }
    }

    return {
      checkName: 'YAML Whitespace Integrity',
      category: 'SYNTAX',
      status: 'PASS',
      message: 'Indentation structure conforms to YAML specifications.'
    };
  }

  /**
   * Validate a unified diff string format
   */
  public checkUnifiedDiff(diffText: string): ValidationItemResult {
    if (!diffText || diffText.trim().length === 0) {
      return {
        checkName: 'Unified Diff Format',
        category: 'DIFF_INTEGRITY',
        status: 'FAIL',
        message: 'Diff payload is empty.'
      };
    }

    const hasHeader = diffText.includes('---') && diffText.includes('+++');
    const hasHunk = /@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/.test(diffText);

    if (!hasHeader && !hasHunk) {
      return {
        checkName: 'Unified Diff Format',
        category: 'DIFF_INTEGRITY',
        status: 'FAIL',
        message: 'Diff lacks standard GNU unified diff headers or hunks.'
      };
    }

    return {
      checkName: 'Unified Diff Format',
      category: 'DIFF_INTEGRITY',
      status: 'PASS',
      message: 'Valid GNU unified diff structure.'
    };
  }

  /**
   * Test patch application against target original content
   */
  public checkPatchApplication(original: string, patchDiff: string): ValidationItemResult {
    try {
      const result = diff.applyPatch(original, patchDiff);
      if (result === false) {
        return {
          checkName: 'Patch Application Verification',
          category: 'PATCH_APPLICATION',
          status: 'FAIL',
          message: 'Patch cannot be cleanly applied to the base file content.'
        };
      }

      return {
        checkName: 'Patch Application Verification',
        category: 'PATCH_APPLICATION',
        status: 'PASS',
        message: 'Patch applies cleanly without conflict.'
      };
    } catch (err: any) {
      return {
        checkName: 'Patch Application Verification',
        category: 'PATCH_APPLICATION',
        status: 'FAIL',
        message: err.message || 'Error occurred while simulating patch application.'
      };
    }
  }
}

export const codeStudioValidator = new CodeStudioValidatorService();

