import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

/** Minimal CDP (Chrome DevTools Protocol) client over the built-in WebSocket.
 *  Launches the user's installed Edge/Chrome with a dedicated profile directory, opens douyin.com,
 *  injects huashu-douyin-kit's `douyin_web.js`, and evaluates `window.__dyk.*` calls. No npm deps. */

const HOME = homedir();

export function findBrowser() {
  const candidates = [];
  if (process.platform === 'win32') {
    const roots = ['C:\\Program Files (x86)', 'C:\\Program Files', process.env.LOCALAPPDATA, 'C:\\Program Files (x86)'];
    for (const root of roots.filter(Boolean)) {
      candidates.push(join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
      candidates.push(join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
    candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  } else {
    for (const name of ['microsoft-edge', 'msedge', 'google-chrome', 'chromium', 'chromium-browser']) {
      candidates.push(`/usr/bin/${name}`);
      candidates.push(`/usr/local/bin/${name}`);
    }
  }
  return candidates.find((path) => existsSync(path)) ?? null;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function httpJson(port, path, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path, timeout: timeoutMs }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => { try { resolve(body ? JSON.parse(body) : null); } catch (error) { reject(error); } });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

/** One WebSocket connection to a CDP endpoint; `call(method, params)` resolves with the result. */
function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    let nextId = 1;
    const timer = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('CDP connect timeout')); }, 10_000);
    ws.addEventListener('open', () => { clearTimeout(timer); resolve(api); });
    ws.addEventListener('error', () => { clearTimeout(timer); reject(new Error('CDP websocket error')); });
    ws.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (message.id && pending.has(message.id)) {
        const { resolve: res, reject: rej } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) rej(new Error(`${message.error.message ?? 'CDP error'} (${message.error.code ?? ''})`));
        else res(message.result);
      }
    });
    const api = {
      call(method, params = {}, timeoutMs = 60_000) {
        const id = nextId++;
        return new Promise((res, rej) => {
          const t = setTimeout(() => { pending.delete(id); rej(new Error(`CDP ${method} timed out after ${Math.round(timeoutMs / 1000)}s`)); }, timeoutMs);
          pending.set(id, {
            resolve: (value) => { clearTimeout(t); res(value); },
            reject: (error) => { clearTimeout(t); rej(error); },
          });
          ws.send(JSON.stringify({ id, method, params }));
        });
      },
      close() { try { ws.close(); } catch {} },
    };
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class DouyinWebLayer {
  constructor({ browserPath, profileDir, scriptPath, dataDir, log = () => {} }) {
    this.browserPath = browserPath;
    this.profileDir = profileDir;
    this.scriptPath = scriptPath;
    this.dataDir = dataDir;
    this.log = log;
    this.child = null;
    this.port = null;
    this.lastError = null;
  }

  get available() { return Boolean(this.browserPath); }

  async isRunning() {
    if (this.port === null) return false;
    try { await httpJson(this.port, '/json/version', 1500); return true; } catch { return false; }
  }

  /** Launch (or reuse) the browser and wait for the DevTools endpoint. */
  async ensure({ url = 'https://www.douyin.com/' } = {}) {
    if (!this.browserPath) throw new Error('no-browser');
    if (await this.isRunning()) return true;
    mkdirSync(this.profileDir, { recursive: true });
    this.port = await freePort();
    const args = [
      `--remote-debugging-port=${this.port}`,
      `--user-data-dir=${this.profileDir}`,
      '--no-first-run', '--no-default-browser-check', '--disable-sync',
      '--disable-blink-features=AutomationControlled',
      '--window-size=1280,900',
      url,
    ];
    this.child = spawn(this.browserPath, args, { stdio: 'ignore', windowsHide: false, detached: false });
    this.child.on('exit', () => { this.child = null; });
    this.child.on('error', (error) => { this.lastError = error.message; this.child = null; });
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      try { await httpJson(this.port, '/json/version', 1000); return true; } catch { await sleep(300); }
    }
    throw new Error(this.lastError ?? 'browser did not expose DevTools in 20s');
  }

  async listPages() {
    const pages = await httpJson(this.port, '/json/list', 3000);
    return Array.isArray(pages) ? pages.filter((p) => p.type === 'page') : [];
  }

  /** Return a CDP connection to a douyin.com page, creating one when absent.
   *  Never launches the browser: launching is the user's explicit action (`web/open`). */
  async douyinPage() {
    if (!(await this.isRunning())) throw new Error('browser-not-running');
    let pages = await this.listPages();
    let page = pages.find((p) => /^https?:\/\/(www\.)?douyin\.com/.test(p.url ?? ''));
    if (!page) {
      const browser = await connect((await httpJson(this.port, '/json/version', 2000)).webSocketDebuggerUrl);
      try { await browser.call('Target.createTarget', { url: 'https://www.douyin.com/' }); } finally { browser.close(); }
      for (let i = 0; i < 40; i += 1) {
        await sleep(300);
        pages = await this.listPages();
        page = pages.find((p) => /^https?:\/\/(www\.)?douyin\.com/.test(p.url ?? ''));
        if (page) break;
      }
      if (!page) throw new Error('douyin tab did not open');
    }
    // Wait until the *real* douyin document is loaded: a fresh target starts as about:blank, whose
    // readyState is already "complete", so the URL must be checked too.
    const conn = await connect(page.webSocketDebuggerUrl);
    for (let i = 0; i < 80; i += 1) {
      const ready = await conn.call('Runtime.evaluate', { expression: "location.href.startsWith('https://www.douyin.com') && (document.readyState === 'complete' || document.readyState === 'interactive')", returnByValue: true }, 5000).then((r) => r.result?.value === true).catch(() => false);
      if (ready) break;
      await sleep(300);
    }
    // Let the SPA's request-signing hooks install before the first XHR.
    await sleep(1200);
    const injected = await conn.call('Runtime.evaluate', { expression: 'typeof window.__dyk === "object" && typeof window.__dyk.search === "function"', returnByValue: true }, 5000).then((r) => r.result?.value === true).catch(() => false);
    if (!injected) {
      const source = readFileSync(this.scriptPath, 'utf8');
      const r = await conn.call('Runtime.evaluate', { expression: source, returnByValue: true }, 10_000);
      if (r.exceptionDetails) { conn.close(); throw new Error(`inject failed: ${r.exceptionDetails.text ?? 'unknown'}`); }
    }
    return conn;
  }

  /** Evaluate an async expression inside the douyin page; returns the JSON value.
   *  The SPA navigates/reloads right after opening, which destroys the execution context; retry. */
  async evalInDouyin(expression, timeoutMs = 120_000) {
    let lastError = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const conn = await this.douyinPage();
      try {
        const r = await conn.call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: timeoutMs }, timeoutMs + 5000);
        if (r.exceptionDetails) {
          const detail = r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? 'evaluation failed';
          throw new Error(detail.split('\n')[0]);
        }
        return r.result?.value;
      } catch (error) {
        lastError = error;
        const text = String(error?.message ?? error);
        if (/Execution context was destroyed|Cannot find context|Inspected target navigated/i.test(text)) {
          conn.close();
          await sleep(1500);
          continue;
        }
        throw error;
      } finally { conn.close(); }
    }
    throw lastError;
  }

  /** Logged in = the self profile endpoint (signed by the page's own XHR hook) answers with a user. */
  async isLoggedIn() {
    const value = await this.evalInDouyin(`new Promise(res => { const q = new XMLHttpRequest(); q.open('GET', 'https://www.douyin.com/aweme/v1/web/user/profile/self/?device_platform=webapp&aid=6383&channel=channel_pc_web'); q.withCredentials = true; q.timeout = 15000; q.onload = () => { try { const d = JSON.parse(q.responseText); res({ ok: d.status_code === 0 && !!(d.user && (d.user.nickname || d.user.sec_uid)), nickname: d.user && d.user.nickname || null, status: d.status_code }); } catch (e) { res({ ok: false, status: 'parse' }); } }; q.onerror = q.ontimeout = () => res({ ok: false, status: 'network' }); q.send(); })`, 30_000);
    return value ?? { ok: false };
  }

  save(kind, payload) {
    mkdirSync(this.dataDir, { recursive: true });
    const file = join(this.dataDir, `${kind}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    writeFileSync(file, JSON.stringify(payload, null, 2), 'utf8');
    return file;
  }

  async close() {
    if (this.child) { try { this.child.kill(); } catch {} this.child = null; }
    this.port = null;
  }
}

/** Extract a video id or a profile sec_uid from share text / URLs. Resolves v.douyin.com short links. */
export async function resolveShare(text) {
  const m = /https?:\/\/[^\s"'<>]+/.exec(String(text ?? ''));
  let url = m ? m[0].replace(/[),，。]+$/, '') : null;
  if (!url) {
    const id = /(?:^|\D)(\d{15,21})(?!\d)/.exec(String(text ?? ''));
    return id ? { kind: 'video', id: id[1], url: null } : null;
  }
  if (/v\.douyin\.com\//i.test(url)) {
    for (let i = 0; i < 5 && url; i += 1) {
      const next = await new Promise((resolve) => {
        const req = https.get(url, { timeout: 10_000, headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' } }, (res) => {
          res.resume();
          resolve(res.statusCode >= 300 && res.statusCode < 400 && res.headers.location ? new URL(res.headers.location, url).toString() : (res.statusCode === 200 ? null : null));
        });
        req.on('timeout', () => { req.destroy(); resolve(null); });
        req.on('error', () => resolve(null));
      });
      // A 200 means we landed on the final page; the share page embeds the real link.
      if (next === null) {
        const finalUrl = url;
        const html = await new Promise((resolve) => {
          let body = '';
          const req = https.get(url, { timeout: 10_000, headers: { 'user-agent': 'Mozilla/5.0' } }, (res) => { res.setEncoding('utf8'); res.on('data', (c) => { body += c; }); res.on('end', () => resolve(body)); });
          req.on('timeout', () => { req.destroy(); resolve(''); });
          req.on('error', () => resolve(''));
        });
        const videoId = /\/video\/(\d{15,21})/.exec(html) || /aweme_id[=:](\d{15,21})/.exec(html) || /\/video\/(\d{15,21})/.exec(finalUrl);
        if (videoId) return { kind: 'video', id: videoId[1], url: finalUrl };
        const sec = /\/user\/([A-Za-z0-9_-]{20,})/.exec(html) || /\/user\/([A-Za-z0-9_-]{20,})/.exec(finalUrl);
        if (sec) return { kind: 'user', id: sec[1], url: finalUrl };
        return { kind: 'unknown', id: null, url: finalUrl };
      }
      url = next;
    }
  }
  const video = /\/video\/(\d{15,21})/.exec(url) || /[?&]modal_id=(\d{15,21})/.exec(url);
  if (video) return { kind: 'video', id: video[1] || video[2], url };
  const user = /\/user\/([A-Za-z0-9_-]{20,})/.exec(url);
  if (user) return { kind: 'user', id: user[1], url };
  return { kind: 'unknown', id: null, url };
}

