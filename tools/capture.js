// 逐帧抓取巡览画面：CDP 驱动 seek + captureScreenshot，帧数据以 base64 逐行输出到 stdout
// 用法: node capture.js <configJsonPath>
const fs = require('fs');
const http = require('http');

const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } }); });
    req.on('error', reject); req.setTimeout(1500, () => req.destroy(new Error('timeout')));
  });
}

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new CDP(ws);
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { resolve, reject, timer } = c.pending.get(msg.id);
        clearTimeout(timer); c.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
      }
    };
    return c;
  }
  send(method, params, timeoutMs) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('TIMEOUT ' + method)); }, timeoutMs || 30000);
      this.pending.set(id, { resolve, reject, timer });
    });
  }
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const port = cfg.port;
  const frames = cfg.frames;
  const width = cfg.width || 1280;
  const height = cfg.height || 720;

  let targets = null;
  for (let i = 0; i < 120; i++) {
    try { targets = await getJSON('http://127.0.0.1:' + port + '/json/list'); if (targets && targets.some(t => t.type === 'page')) break; } catch (e) { }
    await sleep(200);
  }
  if (!targets) { console.error('NO TARGET'); process.exit(1); }
  const page = targets.find(t => t.type === 'page');
  const cdp = await CDP.connect(page.webSocketDebuggerUrl);

  await cdp.send('Runtime.enable', {}, 10000);
  await cdp.send('Page.enable', {}, 10000);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, 10000);

  const url = 'file:///' + cfg.file.replace(/\\/g, '/') + '#tour&total=' + frames;
  console.error('NAV ' + url);
  await cdp.send('Page.navigate', { url }, 20000);

  // 等待巡览模式就绪
  let ready = false;
  for (let i = 0; i < 200; i++) {
    await sleep(300);
    try {
      const r = await cdp.send('Runtime.evaluate', { expression: 'window.__TOUR_READY__ === true', returnByValue: true }, 4000);
      if (r.result && r.result.value === true) { ready = true; break; }
    } catch (e) { }
  }
  if (!ready) { console.error('TOUR NOT READY'); process.exit(2); }
  console.error('TOUR READY');

  await cdp.send('Runtime.evaluate', { expression: 'window.__TOUR_PAUSED__ = true', returnByValue: true }, 5000);

  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    try {
      await cdp.send('Runtime.evaluate', { expression: 'window.__TOUR_SEEK__(' + i + ')', returnByValue: true }, 20000);
    } catch (e) { console.error('SEEK ' + i + ' ' + e.message); }
    let shot = null;
    for (let attempt = 0; attempt < 3 && !shot; attempt++) {
      try { shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: cfg.quality || 90, fromSurface: true }, 45000); }
      catch (e) { console.error('SHOT ' + i + ' try' + attempt + ' ' + e.message); await sleep(400); }
    }
    if (!shot) { console.error('FRAME FAIL ' + i); process.exit(3); }
    process.stdout.write(shot.data + '\n');
    if (i % 10 === 0) console.error('frame ' + i + ' / ' + frames + '  ' + Math.round((Date.now() - t0) / 1000) + 's');
  }
  console.error('DONE ' + Math.round((Date.now() - t0) / 1000) + 's');
  process.exit(0);
}

main().catch(e => { console.error('FATAL ' + e.message); process.exit(1); });