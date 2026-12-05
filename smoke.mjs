// Smoke test for the host half: fake ctx/webServer, exercise status + login/begin + login/qr handlers.
import { apply } from './index.js';

const routes = [];
const ctx = {
  effect(fn) { fn(); },
  webServer: { register(entry) { routes.push(entry); return () => {}; } },
};
apply(ctx, { workDir: 'F:/python/dsh' });
console.log('registered routes:', routes.map((r) => `${r.kind} ${r.path}`).join('\n  '));

function mockReqRes(method, url, body) {
  const req = { method, url, headers: { 'content-type': 'application/json' } };
  if (body !== undefined) {
    const buf = Buffer.from(JSON.stringify(body));
    req[Symbol.asyncIterator] = async function* () { yield buf; };
  }
  const res = {
    statusCode: 0, headers: {}, body: null, headersSent: false,
    setHeader(k, v) { this.headers[k] = v; },
    end(chunk) { this.body = chunk ?? ''; this.headersSent = true; },
  };
  return { req, res };
}

async function call(path, method = 'GET', body) {
  const entry = routes.find((r) => r.path === `/dsh-yuanmu-douyin-workbench/${path.split('?')[0]}`);
  const { req, res } = mockReqRes(method, '/x', body);
  req.url = `/dsh-yuanmu-douyin-workbench/${path}`;
  await entry.handler(req, res);
  return { status: res.statusCode, type: res.headers['content-type'], body: res.headers['content-type']?.startsWith('image/') ? `<${res.body.length ?? 'buffer'} bytes>` : res.body };
}

console.log('\n[status]', JSON.stringify(await call('status')));
console.log('\n[login/begin]', JSON.stringify(await call('login/begin', 'POST', {})));
const begin = JSON.parse((await call('login/begin', 'POST', {})).body);
if (begin.qrUrl) {
  console.log('\n[login/qr]', JSON.stringify(await call(begin.qrUrl.replace('dsh-yuanmu-douyin-workbench/', ''))));
  console.log('\n[login/qr bad token]', JSON.stringify(await call('login/qr?t=nope')));
}
console.log('\n[login/complete]', JSON.stringify(await call('login/complete', 'POST', {})));
console.log('\n[videos before login]', JSON.stringify(await call('videos')));
console.log('\n[run invalid mode]', JSON.stringify(await call('run', 'POST', { mode: 'nope' })));
console.log('\n[run needs input]', JSON.stringify(await call('run', 'POST', { mode: 'hot' })));
