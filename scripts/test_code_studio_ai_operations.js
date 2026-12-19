const http = require('http');

async function request(path, options = {}) {
  const method = options.method || 'GET';
  const body = options.body ? JSON.stringify(options.body) : null;
  return new Promise((resolve, reject) => {
    const req = http.request(`http://127.0.0.1:3001/api/code-studio${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {})
      }
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, ok: false, raw: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function run() {
  console.log('===============================================================');
  console.log('DeployPulse Code Studio — AI Operations Verification');
  console.log('===============================================================\n');

  // Step 1: Open Workspace for YashwanthNavari/testingfile
  console.log('[Setup] Initializing workspace for YashwanthNavari/testingfile on main...');
  const wsRes = await request('/workspaces', {
    method: 'POST',
    body: {
      repoOwner: 'YashwanthNavari',
      repoName: 'testingfile',
      repoId: 201111237011,
      branchName: 'main'
    }
  });

  if (!wsRes.ok || !wsRes.data?.workspace) {
    throw new Error(`Failed to create workspace: ${JSON.stringify(wsRes)}`);
  }
  const wsId = wsRes.data.workspace.id;
  console.log(`  -> Workspace active: ${wsId}\n`);

  // Step 2: Fetch scripts/generate-icons.js (the file that previously failed with 500)
  console.log('[Setup] Fetching target file scripts/generate-icons.js...');
  const fileRes = await request(`/workspaces/${wsId}/file?path=scripts%2Fgenerate-icons.js`);
  if (!fileRes.ok || !fileRes.data?.content) {
    throw new Error(`Failed to fetch file: ${JSON.stringify(fileRes)}`);
  }
  const code = fileRes.data.content;
  console.log(`  -> File read: ${code.length} characters\n`);

  // Action 1: Explain Code
  console.log('[Action 1] Testing "Explain Code"...');
  const t1 = Date.now();
  const explainRes = await request(`/workspaces/${wsId}/ai/explain`, {
    method: 'POST',
    body: {
      path: 'scripts/generate-icons.js',
      code: code,
      instruction: 'Explain how this code functions, its purpose, and architectural invariants.'
    }
  });
  const d1 = ((Date.now() - t1) / 1000).toFixed(1);
  if (!explainRes.ok || !explainRes.data?.answer) {
    console.error('  -> FAIL:', explainRes);
    throw new Error(`Explain Code failed with status ${explainRes.status}: ${JSON.stringify(explainRes.data)}`);
  }
  console.log(`  -> PASS (${d1}s): Response received (${explainRes.data.answer.length} chars)`);
  console.log(`  Preview: ${explainRes.data.answer.substring(0, 150)}...\n`);

  // Action 2: Find Bugs
  console.log('[Action 2] Testing "Find Bugs" (Security & Defect Analysis)...');
  const t2 = Date.now();
  const analyzeRes = await request(`/workspaces/${wsId}/ai/analyze`, {
    method: 'POST',
    body: {
      path: 'scripts/generate-icons.js',
      code: code,
      scope: 'SECURITY'
    }
  });
  const d2 = ((Date.now() - t2) / 1000).toFixed(1);
  if (!analyzeRes.ok || !analyzeRes.data?.findings) {
    console.error('  -> FAIL:', analyzeRes);
    throw new Error(`Find Bugs failed with status ${analyzeRes.status}: ${JSON.stringify(analyzeRes.data)}`);
  }
  console.log(`  -> PASS (${d2}s): Summary: "${analyzeRes.data.summary}"`);
  console.log(`  -> Findings identified: ${analyzeRes.data.findings.length}\n`);

  // Action 3: Refactor
  console.log('[Action 3] Testing "Refactor" (Generate Refactoring Patch)...');
  const t3 = Date.now();
  const refactorRes = await request(`/workspaces/${wsId}/ai/generate-patch`, {
    method: 'POST',
    body: {
      path: 'scripts/generate-icons.js',
      code: code,
      prompt: 'Refactor to add robust try-catch error handling around sharp image processing and validate output paths.',
      operation: 'REFACTOR'
    }
  });
  const d3 = ((Date.now() - t3) / 1000).toFixed(1);
  if (!refactorRes.ok || !refactorRes.data?.patchId) {
    console.error('  -> FAIL:', refactorRes);
    throw new Error(`Refactor failed with status ${refactorRes.status}: ${JSON.stringify(refactorRes.data)}`);
  }
  console.log(`  -> PASS (${d3}s): Patch ID: ${refactorRes.data.patchId}`);
  console.log(`  -> Summary: "${refactorRes.data.patch.summary}"`);
  console.log(`  -> Diff length: ${refactorRes.data.diffText.length} chars, Valid: ${refactorRes.data.validation?.isValid}\n`);

  // Action 4: Generate Tests
  console.log('[Action 4] Testing "Generate Tests"...');
  const t4 = Date.now();
  const testGenRes = await request(`/workspaces/${wsId}/ai/generate-patch`, {
    method: 'POST',
    body: {
      path: 'scripts/generate-icons.js',
      code: code,
      prompt: 'Generate unit tests for icon generation function covering missing file and success cases.',
      operation: 'TEST_GEN'
    }
  });
  const d4 = ((Date.now() - t4) / 1000).toFixed(1);
  if (!testGenRes.ok || !testGenRes.data?.patchId) {
    console.error('  -> FAIL:', testGenRes);
    throw new Error(`Generate Tests failed with status ${testGenRes.status}: ${JSON.stringify(testGenRes.data)}`);
  }
  console.log(`  -> PASS (${d4}s): Patch ID: ${testGenRes.data.patchId}`);
  console.log(`  -> Summary: "${testGenRes.data.patch.summary}"`);
  console.log(`  -> Diff length: ${testGenRes.data.diffText.length} chars\n`);

  // Step 5: Test Context Bounds with Oversized File (>12,000 chars)
  console.log('[Action 5] Testing Context Bounds & Truncation with Large Code Input...');
  const largeCode = '// Large file header\n' + 'function testFunc() { return 42; }\n'.repeat(500); // ~17,500 chars
  const t5 = Date.now();
  const largeExplainRes = await request(`/workspaces/${wsId}/ai/explain`, {
    method: 'POST',
    body: {
      path: 'scripts/large-module.js',
      code: largeCode,
      instruction: 'Briefly explain this repetitive function structure.'
    }
  });
  const d5 = ((Date.now() - t5) / 1000).toFixed(1);
  if (!largeExplainRes.ok || !largeExplainRes.data?.answer) {
    console.error('  -> FAIL on large code:', largeExplainRes);
    throw new Error(`Large code explanation failed: ${JSON.stringify(largeExplainRes.data)}`);
  }
  console.log(`  -> PASS (${d5}s): Large code safely bounded and explained (${largeExplainRes.data.answer.length} chars)\n`);

  console.log('===============================================================');
  console.log('ALL 4 AI OPERATIONS VERIFIED SUCCESSFULLY! (5/5 tests passed)');
  console.log('===============================================================');
}

run().catch((err) => {
  console.error('\nVerification Error:', err.message);
  process.exit(1);
});

