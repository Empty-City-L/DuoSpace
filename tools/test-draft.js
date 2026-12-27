'use strict';

/** 留言草稿：保存 → 刷新恢复 → 发送后清除。 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const PORT = 9343;
const OUT = path.join(__dirname, 'shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
let seq = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression, awaitPromise = false) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true
  });
  if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
  return result.value;
};
const waitFor = async (expr, timeout = 15000) => {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      if (await evaluate(`!!(${expr})`)) return;
    } catch {
      /* navigation */
    }
    await sleep(200);
  }
  throw new Error('超时: ' + expr);
};
const shot = async (name) => {
  await sleep(500);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('  ✓', name);
};

(async () => {
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + path.join(__dirname, '.chrome-draft'),
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1440,1000',
    'about:blank'
  ], { stdio: 'ignore' });

  try {
    let ready = false;
    for (let i = 0; i < 60 && !ready; i += 1) {
      try {
        ready = (await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok;
      } catch {
        await sleep(200);
      }
    }
    if (!ready) throw new Error('chrome 未启动');

    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res) => ws.addEventListener('open', res, { once: true }));
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
      }
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    await send('Page.navigate', { url: BASE + '/#/notes' });
    await waitFor("document.querySelector('#auth-form')");
    await evaluate(
      "fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'xiaoman',password:'love520',remember:true})}).then(r=>r.status)",
      true
    );
    await send('Page.navigate', { url: BASE + '/#/notes' });
    await send('Page.reload');
    await waitFor("document.querySelector('#note-input')");

    const text = '草稿测试：明天想和你一起去看晚霞。';
    await evaluate(`(() => {
      const input = document.querySelector('#note-input');
      input.value = ${JSON.stringify(text)};
      input.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('[data-act="save-draft"]').click();
      return 1;
    })()`);
    await sleep(400);
    const status = await evaluate("document.querySelector('#draft-status').textContent");
    const stored = await evaluate("Object.keys(localStorage).filter(k=>k.startsWith('cs_note_draft_')).map(k=>localStorage.getItem(k))");
    console.log('status:', status);
    console.log('stored:', stored);
    await shot('51-note-draft.png');

    await send('Page.reload');
    await waitFor("document.querySelector('#note-input')");
    await sleep(500);
    const restored = await evaluate("document.querySelector('#note-input').value");
    const restoredStatus = await evaluate("document.querySelector('#draft-status').textContent");
    console.log('restored:', restored === text, '|', restoredStatus);

    // 发送，确认草稿被清掉
    await evaluate("document.querySelector('[data-act=\"send-note\"]').click()");
    await waitFor("[...document.querySelectorAll('.note-text')].some(el => el.textContent.includes('草稿测试'))");
    const afterSend = await evaluate("Object.keys(localStorage).filter(k=>k.startsWith('cs_note_draft_')).length");
    console.log('draft keys after send:', afterSend);

    // 清理测试留言
    await evaluate(`(async () => {
      const data = await (await fetch('/api/notes')).json();
      const note = data.notes.find(n => n.content.includes('草稿测试'));
      if (note) await fetch('/api/notes/' + note.id, { method: 'DELETE' });
      return 'cleaned';
    })()`, true);
    console.log('cleaned');
  } finally {
    try { ws && ws.close(); } catch { /* ignore */ }
    chrome.kill();
    await sleep(300);
    fs.rmSync(path.join(__dirname, '.chrome-draft'), { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
