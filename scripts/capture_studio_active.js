// Automated interaction script using Chrome DevTools Protocol & Node native WebSocket
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const userDataDir = 'C:\\Users\\EikoMotsu\\AppData\\Local\\Temp\\chrome_cdp_temp';
const outputPath = 'C:\\Users\\EikoMotsu\\.gemini\\antigravity\\brain\\fe15eca1-c7d2-4701-9c35-f52586272159\\code_studio_active.png';

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function main() {
  console.log('[CDP] Launching Chrome in headless debug mode...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--user-data-dir=${userDataDir}`,
    '--remote-debugging-port=9222',
    '--window-size=1440,900',
    'http://localhost:3001/app/code-studio'
  ]);

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const targets = await fetchJson('http://localhost:9222/json');
      const pageTarget = targets.find((t) => t.type === 'page');
      if (pageTarget && pageTarget.webSocketDebuggerUrl) {
        wsUrl = pageTarget.webSocketDebuggerUrl;
        break;
      }
    } catch {}
  }

  if (!wsUrl) {
    chrome.kill();
    throw new Error('Failed to find Chrome WebSocket URL');
  }

  console.log('[CDP] Connecting to Chrome debugger WebSocket:', wsUrl);
  const ws = new WebSocket(wsUrl);

  let idCounter = 1;
  const pending = new Map();

  function sendCommand(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await new Promise((resolve) => {
    ws.onopen = resolve;
  });

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };

  await sendCommand('Page.enable');
  await sendCommand('Runtime.enable');

  console.log('[CDP] Waiting for Code Studio tree nodes to load...');
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    const evalRes = await sendCommand('Runtime.evaluate', {
      expression: 'document.querySelectorAll(".cs-tree-item").length'
    });
    const count = evalRes.result?.value || 0;
    if (count > 5) {
      console.log(`[CDP] Detected ${count} tree items in DOM.`);
      break;
    }
  }

  // Click on an SVG/code file in the tree to open in Monaco
  console.log('[CDP] Clicking on a code/svg file node to open Monaco Editor...');
  await sendCommand('Runtime.evaluate', {
    expression: `
      (() => {
        const items = Array.from(document.querySelectorAll('.cs-tree-item'));
        const fileItem = items.find(el => el.textContent.includes('ai-pipeline-flow.svg') || el.textContent.includes('.svg') || el.textContent.includes('.md'));
        if (fileItem) {
          fileItem.click();
          return fileItem.textContent;
        }
        return 'none';
      })()
    `
  });

  // Wait for Monaco Editor to mount and render
  console.log('[CDP] Waiting for Monaco editor to mount...');
  await sleep(2500);

  // Click Run Static Checks
  console.log('[CDP] Clicking Run Static Checks in bottom panel...');
  await sendCommand('Runtime.evaluate', {
    expression: `
      (() => {
        const runBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Run Static Checks'));
        if (runBtn) runBtn.click();
        const toggleBtn = document.querySelector('button[aria-label="Toggle Bottom Panel"]');
        if (toggleBtn) toggleBtn.click();
      })()
    `
  });

  await sleep(1500);

  // Capture screenshot
  console.log('[CDP] Capturing screenshot of active Code Studio IDE workspace...');
  const shotRes = await sendCommand('Page.captureScreenshot', { format: 'png' });
  const buffer = Buffer.from(shotRes.data, 'base64');
  fs.writeFileSync(outputPath, buffer);
  console.log(`[CDP] Screenshot saved successfully: ${outputPath} (${buffer.length} bytes)`);

  ws.close();
  chrome.kill();
}

main().catch((err) => {
  console.error('[CDP Error]', err);
  process.exit(1);
});
