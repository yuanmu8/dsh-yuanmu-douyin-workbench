import { apply } from './index.js';
const routes = [];
const ctx = { effect(f) { f(); }, webServer: { register(e) { routes.push(e); return () => {}; } } };
apply(ctx, {});
async function call(path, method = 'GET', body) {
  const entry = routes.find((r) => r.path === `/dsh-yuanmu-douyin-workbench/${path.split('?')[0]}`);
  const req = { method, url: `/dsh-yuanmu-douyin-workbench/${path}`, headers: { 'content-type': 'application/json' } };
  if (body !== undefined) { const buf = Buffer.from(JSON.stringify(body)); req[Symbol.asyncIterator] = async function* () { yield buf; }; }
  const res = { headers: {}, statusCode: 0, setHeader(k, v) { this.headers[k] = v; }, end(c) { this.body = c; } };
  await entry.handler(req, res);
  return { status: res.statusCode, body: String(res.body).slice(0, 300) };
}
console.log('[web/status]', await call('web/status'));
console.log('[web/open]', await call('web/open', 'POST', {}));
console.log('[web/login-check]', await call('web/login-check', 'POST', {}));
console.log('[web/search w/o login]', await call('web/search', 'POST', { keyword: 'AI' }));
console.log('[web/resolve]', await call('web/resolve', 'POST', { text: '看这条 https://www.iesdouyin.com/share/video/7702255498871000363/?x=1' }));
console.log('[run hot w/o login]', await call('run', 'POST', { mode: 'hot', input: 'AI' }));
