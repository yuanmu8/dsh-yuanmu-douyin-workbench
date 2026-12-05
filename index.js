import { spawn, spawnSync } from 'node:child_process';
import { existsSync, createWriteStream, mkdirSync, unlinkSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import https from 'node:https';
import { homedir } from 'node:os';
import { join, isAbsolute, resolve, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DouyinWebLayer, findBrowser, resolveShare } from './lib/web.js';

/** Host half of the Douyin operations workbench.
 *  It wraps the `douyin-open-cli` binary (auth, own videos, favorites, transcripts) behind
 *  same-origin JSON routes and hands analysis tasks to a Harness session that runs the
 *  huashu-douyin-kit skill. Read-only: this plugin never calls a write API of Douyin. */

// Sessions run here. Portable default under the user's home; override with `workDir` in the patch.
const DEFAULT_WORK_DIR = join(homedir(), '.dsh-yuanmu', 'douyin-workbench');
const FALLBACK_WORK_DIR = DEFAULT_WORK_DIR;
const CLI_TIMEOUT_MS = 120 * 1000;
const INSTALL_TIMEOUT_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 64 * 1024;
const INSTALL_GUIDE = 'https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md';
const INSTALL_BASE = 'https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli';

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/* ---------- CLI resolution & execution ---------- */

/** Verify a candidate path really runs by spawning `--version` once. Sandboxed hosts (e.g. DSH
 * workspace-write file policy) may virtualize `existsSync` so installed paths outside the
 * workspace report false; actually executing the binary does not depend on the file sandbox. */
function probeBySpawn(path) {
  try {
    const probe = spawnSync(path, ['--version'], { windowsHide: true, timeout: 15_000, encoding: 'utf8' });
    return probe.status === 0 && String(probe.stdout ?? '').includes('douyin-open-cli');
  } catch {
    return false;
  }
}

/** Probe several candidate locations; remember which were tried so the panel can explain a miss. */
function resolveCli(config) {
  const exe = process.platform === 'win32' ? 'douyin-open-cli.exe' : 'douyin-open-cli';
  const candidates = [];
  if (typeof config?.cliPath === 'string' && config.cliPath.trim() !== '') candidates.push(config.cliPath.trim());
  const appDataDirs = [process.env.LOCALAPPDATA, join(homedir(), 'AppData', 'Local')].filter(Boolean);
  for (const dir of [...new Set(appDataDirs)]) candidates.push(join(dir, 'douyin-open-cli', 'bin', exe));
  for (const dir of [process.env.USERPROFILE && join(process.env.USERPROFILE, '.local', 'bin'), '/usr/local/bin', '/usr/bin'].filter(Boolean)) {
    candidates.push(join(dir, exe));
  }
  const found = candidates.find((path) => existsSync(path));
  if (found) return { cli: found, candidates, found: true };
  // existsSync can lie under file sandboxes; fall back to actually running each candidate.
  const proven = candidates.find((path) => probeBySpawn(path));
  if (proven) return { cli: proven, candidates, found: true };
  // Last resort: let Windows resolve it from PATH (`where`).
  if (process.platform === 'win32') {
    try {
      const probe = spawnSync('where.exe', ['douyin-open-cli'], { windowsHide: true, timeout: 10_000, encoding: 'utf8' });
      const hits = String(probe.stdout ?? '').split(/\r?\n/).map((line) => line.trim()).filter((line) => line.toLowerCase().endsWith('.exe'));
      const hit = hits.find((line) => existsSync(line)) ?? hits.find((line) => probeBySpawn(line));
      if (hit) return { cli: hit, candidates, found: true };
    } catch {}
  }
  return { cli: exe, candidates, found: false };
}

/** Run the CLI once and parse its JSON envelope: `{ ok, data, error, meta }`. Never throws for business failures. */
function runCli(cli, args, { timeoutMs = CLI_TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cli, args, { windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      resolve({ ok: false, error: { code: 'CLI_NOT_FOUND', message: error?.message ?? String(error) } });
      return;
    }
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (payload) => { if (!settled) { settled = true; resolve(payload); } };
    const timer = setTimeout(() => {
      child.kill();
      finish({ ok: false, error: { code: 'CLI_TIMEOUT', message: `douyin-open-cli ${args.join(' ')} timed out after ${Math.round(timeoutMs / 1000)}s` } });
    }, timeoutMs);
    child.on('error', (error) => {
      clearTimeout(timer);
      finish({ ok: false, error: { code: 'CLI_NOT_FOUND', message: error?.message ?? String(error) } });
    });
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', () => {
      clearTimeout(timer);
      const text = stdout.trim();
      const start = text.indexOf('{');
      if (start < 0) {
        finish({ ok: false, error: { code: 'CLI_BAD_OUTPUT', message: `${text.slice(0, 200)} ${stderr.slice(-300)}`.trim() }, raw: `${text}\n${stderr}` });
        return;
      }
      // Douyin item ids exceed Number.MAX_SAFE_INTEGER; quote them before JSON.parse so the digits survive.
      const safe = text
        .slice(start)
        .replace(/("(?:\w*Id|item_id|video_id|aweme_id)"\s*:\s*)(\d{15,})/g, '$1"$2"')
        .replace(/("(?:\w*Id|item_id|video_id|aweme_id)"\s*:\s*\[)\s*(\d{15,})((?:\s*,\s*\d{15,})*)\s*(\])/g, '$1"$2"$3$4');
      try {
        finish({ ...JSON.parse(safe), raw: `${text}\n${stderr}` });
      } catch {
        finish({ ok: false, error: { code: 'CLI_BAD_OUTPUT', message: stderr.slice(-300) || text.slice(0, 200) }, raw: `${text}\n${stderr}` });
      }
    });
  });
}

/** Gateway envelopes (`{"err_no":0,"data":{…}}`) keep business fields one level down. */
function unwrap(payload) {
  const data = payload?.data;
  if (data && typeof data === 'object' && !Array.isArray(data)
    && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) return data.data;
  return data;
}

function cliError(prefix, result) {
  const err = result?.error ?? {};
  const detail = [err.code, err.message, err.details ? JSON.stringify(err.details).slice(0, 200) : ''].filter(Boolean).join(' · ');
  return new HttpError(502, String(err.code || 'cli-failed').toLowerCase().replace(/_/g, '-'), `${prefix}：${detail || 'unknown error'}`);
}

/** Map a raw list item (AwemeList / Items) to the flat shape the page renders. Same contract as huashu-douyin-kit/scripts/collect.py. */
function mapItem(it, when) {
  const info = it?.ItemInfo ?? it ?? {};
  const base = info.BaseInfo ?? {};
  const stats = info.StatisticsInfo ?? {};
  const share = info.ShareInfo ?? {};
  let author = {};
  for (const user of Object.values(it?.RelatedUserInfo ?? {})) {
    const ub = user?.BaseInfo ?? user ?? {};
    author = { nickname: ub.Nickname ?? '', openId: ub.OpenUserId ?? ub.OpenUid ?? '' };
    break;
  }
  return {
    id: String(base.Id ?? ''),
    title: base.ItemTitle ?? '',
    desc: base.Desc ?? '',
    createTime: base.CreateTime ?? null,
    when: when ?? null,
    author,
    digg: Number(stats.DiggCountI64 ?? stats.DiggCount ?? 0),
    comment: Number(stats.CommentCountI64 ?? stats.CommentCount ?? 0),
    share: Number(stats.ShareCountI64 ?? stats.ShareCount ?? 0),
    collect: Number(stats.CollectCount ?? 0),
    url: share.Url ?? '',
  };
}

async function listVideos(cli, { count, maxTime }) {
  const args = ['video', 'list', '--count', String(count)];
  if (maxTime) args.push('--max-time', String(maxTime));
  const result = await runCli(cli, args);
  if (!result.ok) throw cliError('video list', result);
  const data = unwrap(result);
  if (data?.err_no && data.err_no !== 0) throw new HttpError(502, 'douyin-gateway', `${data.err_tips ?? data.message ?? 'douyin error'} (err_no ${data.err_no}${data.log_id ? `, log_id ${data.log_id}` : ''})`);
  const timeMap = data?.ItemDateMap ?? {};
  const items = (data?.AwemeList ?? []).map((it) => {
    const id = String((it?.ItemInfo ?? it)?.BaseInfo?.Id ?? '');
    const t = timeMap[id];
    return mapItem(it, t ? t / 1000 : null);
  }).filter((item) => item.id !== '');
  return { items, cursor: data?.Cursor ?? null, hasMore: Boolean(data?.HasMore) };
}

async function listFavorites(cli, { count, maxTime }) {
  const args = ['user', 'favorites', '--count', String(count)];
  if (maxTime) args.push('--max-time', String(maxTime));
  const result = await runCli(cli, args);
  if (!result.ok) throw cliError('user favorites', result);
  const data = unwrap(result);
  if (data?.err_no && data.err_no !== 0) throw new HttpError(502, 'douyin-gateway', `${data.err_tips ?? data.message ?? 'douyin error'} (err_no ${data.err_no}${data.log_id ? `, log_id ${data.log_id}` : ''})`);
  const timeMap = data?.ItemTimeMap ?? {};
  const items = (data?.Items ?? []).map((it) => {
    const id = String((it?.ItemInfo ?? it)?.BaseInfo?.Id ?? '');
    const t = timeMap[id];
    return mapItem(it, t ? t / 1_000_000 : null);
  }).filter((item) => item.id !== '');
  return { items, cursor: data?.Cursor ?? null, hasMore: Boolean(data?.HasMore) };
}

async function videoText(cli, videoId) {
  const result = await runCli(cli, ['video', 'text', '--video-id', String(videoId)]);
  if (!result.ok) throw cliError('video text', result);
  const data = unwrap(result);
  if (data?.err_no && data.err_no !== 0) throw new HttpError(502, 'douyin-gateway', `${data.err_tips ?? data.message ?? 'douyin error'} (err_no ${data.err_no}${data.log_id ? `, log_id ${data.log_id}` : ''})`);
  return { text: String(data?.high_quality_text ?? data?.data?.high_quality_text ?? ''), raw: data ?? null };
}

/* ---------- HTTP plumbing ---------- */

function sendJson(res, statusCode, payload) {
  if (res.headersSent) return;
  res.statusCode = statusCode;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(payload));
}

function safeMessage(error) {
  if (error instanceof HttpError) return error.message;
  const text = typeof error === 'string' ? error : (error?.message ?? String(error));
  return text.replace(/[A-Za-z]:[\\/][^\s'"`)]*/g, '…').slice(0, 300);
}

async function readJsonBody(req, limit = MAX_BODY_BYTES) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.byteLength;
    if (size > limit) { req.resume(); throw new HttpError(413, 'payload-too-large', '请求体过大'); }
    chunks.push(chunk);
  }
  let parsed;
  try { parsed = JSON.parse(Buffer.concat(chunks, size).toString('utf8')); } catch { throw new HttpError(400, 'bad-request', '请求体必须是 JSON'); }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new HttpError(400, 'bad-request', '请求体必须是 JSON 对象');
  return parsed;
}

const field = (body, key) => (typeof body[key] === 'string' ? body[key].trim() : '');
const intInRange = (raw, fallback, min, max) => {
  const n = Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};

function route({ path, method = 'POST', json = method === 'POST', handler }) {
  return {
    kind: 'exact',
    path: `/dsh-yuanmu-douyin-workbench/${path}`,
    auth: 'required',
    handler: async (req, res) => {
      try {
        if (req.method !== method) { res.statusCode = 405; res.setHeader('allow', method); res.end(); return; }
        if (json) {
          const type = String(req.headers['content-type']).split(';', 1)[0]?.trim().toLowerCase();
          if (type !== 'application/json') throw new HttpError(415, 'unsupported-media-type', 'content-type 必须是 application/json');
        }
        await handler(req, res);
      } catch (error) {
        if (res.headersSent) { res.end(); return; }
        if (!(error instanceof HttpError)) console.error(`[dsh-yuanmu-douyin-workbench] ${method} /${path} failed:`, error);
        sendJson(res, error instanceof HttpError ? error.status : 500, {
          code: error instanceof HttpError ? error.code : 'internal-error',
          message: safeMessage(error),
        });
      }
    },
  };
}

const queryOf = (req) => new URL(req.url ?? '/', 'http://localhost').searchParams;

/* ---------- session orchestration ---------- */

const sessionControllerOf = (ctx) => ctx.get('sessionController') ?? ctx.sessionController;
const neverAborted = () => new AbortController().signal;

/** Download a URL to a file over HTTPS only, following up to 5 redirects. No shell involved. */
function downloadToFile(url, dest, timeoutMs) {
  return new Promise((resolve, reject) => {
    const attempt = (current, redirectsLeft) => {
      const req = https.get(current, { timeout: timeoutMs }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) { reject(new Error('too many redirects')); return; }
          attempt(new URL(res.headers.location, current).toString(), redirectsLeft - 1);
          return;
        }
        if (res.statusCode !== 200) { res.resume(); reject(new Error(`HTTP ${res.statusCode} downloading ${current}`)); return; }
        const file = createWriteStream(dest);
        res.pipe(file);
        file.on('finish', () => file.close(() => resolve(dest)));
        file.on('error', (error) => { try { unlinkSync(dest); } catch {} reject(error); });
      });
      req.on('timeout', () => req.destroy(new Error(`download timeout after ${Math.round(timeoutMs / 1000)}s`)));
      req.on('error', reject);
    };
    attempt(url, 5);
  });
}

/** Windows consoles emit GBK when they cannot render UTF-8; fall back to a GBK decode. */
function decodeOutput(buffer) {
  const utf8 = buffer.toString('utf8');
  if (!utf8.includes('\uFFFD')) return utf8;
  try { return new TextDecoder('gbk').decode(buffer); } catch { return utf8; }
}

/** Spawn a process, collect stdout+stderr (GBK-aware), kill on timeout. Resolves `{ code, output }`. */
function runProcess(exe, args, { env, timeoutMs, windowsHide = true } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(exe, args, { windowsHide, shell: false, stdio: ['ignore', 'pipe', 'pipe'], env });
    } catch (error) {
      resolve({ code: -1, output: error?.message ?? String(error) });
      return;
    }
    const chunks = [];
    let settled = false;
    const finish = (payload) => { if (!settled) { settled = true; resolve(payload); } };
    const text = () => decodeOutput(Buffer.concat(chunks));
    const timer = setTimeout(() => { child.kill(); finish({ code: -1, output: `${text()}\n[timeout] 超过 ${Math.round(timeoutMs / 1000)}s 被中止` }); }, timeoutMs);
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    child.on('error', (error) => { clearTimeout(timer); finish({ code: -1, output: `${text()}\n${error?.message ?? error}` }); });
    child.on('close', (code) => { clearTimeout(timer); finish({ code, output: text() }); });
  });
}

/** True when `path` reads as a non-empty file (does not trust existsSync). */
function fileHasBytes(path, min = 1) {
  try { return readFileSync(path).length >= min; } catch { return false; }
}

/** Download the official installer with a fallback chain, because fresh machines often reach the
 *  internet only through a system proxy that Node's https does not consult:
 *    1. Node https (direct, retried once — ECONNRESET is often transient)
 *    2. Windows PowerShell Invoke-WebRequest (uses the system/WinINET proxy)
 *    3. curl.exe from System32 (honours HTTP(S)_PROXY environment variables)
 *  Returns `{ ok, via, attempts }`; `attempts` holds one line per failed route for the panel. */
async function downloadInstaller({ psExe, env, system32, script, timeoutMs }) {
  const url = `${INSTALL_BASE}/install.ps1`;
  const attempts = [];
  for (let round = 1; round <= 2; round += 1) {
    try {
      await downloadToFile(url, script, Math.min(timeoutMs, 30 * 1000));
      return { ok: true, via: 'node', attempts };
    } catch (error) {
      attempts.push(`node${round > 1 ? '(重试)' : ''}: ${error?.message ?? error}`);
    }
  }
  if (existsSync(psExe)) {
    const ps = await runProcess(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command',
      `$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri '${url}' -OutFile '${script}'`], { env, timeoutMs });
    if (ps.code === 0 && fileHasBytes(script)) return { ok: true, via: 'powershell', attempts };
    attempts.push(`powershell: ${ps.output.trim().split(/\r?\n/).filter(Boolean).pop() ?? `exit ${ps.code}`}`);
  }
  const curl = join(system32, 'curl.exe');
  if (existsSync(curl)) {
    const c = await runProcess(curl, ['--fail', '--silent', '--show-error', '--location', url, '--output', script], { env, timeoutMs });
    if (c.code === 0 && fileHasBytes(script)) return { ok: true, via: 'curl', attempts };
    attempts.push(`curl: ${c.output.trim().split(/\r?\n/).filter(Boolean).pop() ?? `exit ${c.code}`}`);
  }
  return { ok: false, via: null, attempts };
}

/** Run the OFFICIAL installer verbatim from the installation guide (same URL, same flags).
 *  Triggered only by an explicit user click in the panel.
 *  Windows: the script is downloaded by Node (or a proxy-aware fallback), then launched with
 *  `-File` and separate arguments — no nested shell, no `-Command` quoting. */
async function installCli(alreadyFound) {
  const isWin = process.platform === 'win32';
  const systemRoot = process.env.SystemRoot ?? 'C:\\Windows';
  const system32 = join(systemRoot, 'System32');
  const psExe = join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const psModulePath = `${join(system32, 'WindowsPowerShell', 'Modules')};C:\\Program Files\\WindowsPowerShell\\Modules;${join(system32, 'WindowsPowerShell', 'v1.0', 'Modules')}`;
  const baseEnv = isWin
    ? { ...process.env, PSModulePath: psModulePath, PATH: `${system32};${join(system32, 'WindowsPowerShell', 'v1.0')};${process.env.PATH ?? ''}` }
    : process.env;

  if (!isWin) {
    const command = `tmp_dir="$(mktemp -d)" && curl --fail --location --proto '=https' --proto-redir '=https' '${INSTALL_BASE}/install.sh' --output "$tmp_dir/install.sh" && sh "$tmp_dir/install.sh"`;
    const r = await runProcess('sh', ['-c', command], { env: baseEnv, timeoutMs: INSTALL_TIMEOUT_MS, windowsHide: false });
    return { ok: r.code === 0, output: r.output.slice(-3000), attempts: [] };
  }

  const tempDir = process.env.TEMP || process.env.TMP || process.env.LOCALAPPDATA || join(systemRoot, 'Temp');
  const dir = join(tempDir, 'douyin-open-cli-install');
  mkdirSync(dir, { recursive: true });
  const script = join(dir, 'install.ps1');
  const download = await downloadInstaller({ psExe, env: baseEnv, system32, script, timeoutMs: 120 * 1000 });
  if (!download.ok) {
    return {
      ok: false,
      output: '',
      attempts: download.attempts,
      hint: 'network',
    };
  }
  const spawnArgs = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-AddToPath'];
  if (alreadyFound) spawnArgs.push('-Force');
  const run = await runProcess(psExe, spawnArgs, { env: baseEnv, timeoutMs: INSTALL_TIMEOUT_MS });
  return { ok: run.code === 0, output: run.output.slice(-3000), attempts: [], via: download.via };
}

async function listSessions(ctx) {
  const controller = sessionControllerOf(ctx);
  if (!controller?.list) return [];
  const result = await controller.list({}, neverAborted());
  return Array.isArray(result?.items) ? result.items : [];
}

/** Task catalogue for the "kit" tab. Each entry builds the prompt a Harness session receives. */
const KIT_MODES = {
  review: {
    title: '作品复盘', needsInput: false,
    prompt: () => [
      '用 huashu-douyin-kit skill 的「作品复盘」模式复盘我的抖音账号。',
      '开工前先读 SKILL.md、experience/经验.md，再读 references/复盘.md；用 douyin-open-cli（已在本机登录）拉取我的作品，运行 scripts/works.py，产出目录用当前工作目录下的 douyin-review/。',
      '按 reference 的四步分析：头部集中度、分型对比、近10条 vs 之前、增长曲线（如已有快照）。',
      '先说清口径：CLI 没有播放量、完播率和涨粉，比的是互动结构不是流量。',
      '最后给出 3 条可执行的下一步内容建议。',
    ].join('\n'),
  },
  breakdown: {
    title: '拆解爆款', needsInput: true,
    prompt: (input) => [
      `用 huashu-douyin-kit skill 的「拆解」模式拆解这条抖音：${input}`,
      '开工前先读 SKILL.md、experience/经验.md，再读 references/拆解.md。',
      '缺网页补位或视频理解（火山方舟 ARK_API_KEY）时，直接告诉我缺什么、怎么补，不要硬跑。',
      '产出按六步拆解：数据、高赞评论、逐字口播稿、前3秒画面、剪辑节奏、配乐，最后给我可复用的选题/脚本结论。',
    ].join('\n'),
  },
  hot: {
    title: '关键词热点', needsInput: true,
    prompt: (input) => [
      `用 huashu-douyin-kit skill 的「热点」模式，看看抖音上「${input}」最近什么火，顺便帮我找选题。`,
      '开工前先读 SKILL.md、experience/经验.md，再读 references/热点.md。',
      '网页补位不可用时告诉我需要什么样的浏览器能力，不要编造数据。',
      '产出：聚类简报 + 头部几条的要点 + 5 个我能做的选题。',
    ].join('\n'),
  },
  account: {
    title: '对标账号', needsInput: true,
    prompt: (input) => [
      `用 huashu-douyin-kit skill 的「对标账号」模式分析这个账号：${input}`,
      '开工前先读 SKILL.md、experience/经验.md，再读 references/对标账号.md。',
      '网页补位不可用时告诉我需要什么，不要编造数据。',
      '产出：主页近况、爆款、系列、互动比值，以及我可以借鉴的 3 点。',
    ].join('\n'),
  },
  digest: {
    title: '今日抖音', needsInput: true,
    prompt: (input) => [
      `用 huashu-douyin-kit skill 的「今日抖音」模式，按兴趣词「${input}」替我看看今天抖音上有什么高赞内容，读完写一份速览。`,
      '开工前先读 SKILL.md、experience/经验.md，再读 references/今日抖音.md。',
      '网页补位不可用时告诉我需要什么，不要编造数据。',
    ].join('\n'),
  },
  publish: {
    title: '发布助手', needsInput: true,
    prompt: (input) => [
      `用 huashu-douyin-kit skill 的「发布助手」模式，帮我把这个视频准备好发抖音：${input}`,
      '开工前先读 SKILL.md、experience/经验.md，再读 references/发布.md。',
      '硬规矩：写操作一律先给我看具体内容再执行，发布默认停在投稿前一步，不要自动点发布。',
      '先给我标题、话题、封面和可见范围的方案。',
    ].join('\n'),
  },
  'video-review': {
    title: '单条复盘', needsInput: true,
    prompt: (input) => [
      `围绕我自己的这条抖音作品做单条复盘：${input}`,
      '用 douyin-open-cli（已在本机登录）执行 video text 读取这条作品的文稿，并对照作品列表里的点赞/评论/收藏/分享四项互动。',
      '分析开头 3 秒钩子、信息结构、口播节奏，给出下一条的脚本建议（3 个版本的开头）。',
      '不要尝试发布或修改任何内容。',
    ].join('\n'),
  },
  // Not a kit card: the panel hands over here when its own one-click install fails.
  'install-cli': {
    title: '安装CLI', needsInput: false, hidden: true,
    prompt: (input) => [
      '请帮我在这台电脑上安装抖音开放 CLI（douyin-open-cli），严格按官方安装指南操作：',
      INSTALL_GUIDE,
      'Windows 用 install.ps1（指南里有完整 PowerShell 命令，记得 -AddToPath）；macOS/Linux 用 install.sh。',
      '',
      '插件面板里的「一键安装」刚刚失败，诊断信息如下：',
      input || '（无）',
      '',
      '步骤：',
      '1. 先运行 douyin-open-cli --version 看是否其实已经装好。如果装了但不在面板探测的路径里，把真实路径告诉我，我会填到插件配置 cliPath。',
      '2. 按指南执行安装命令。下载失败时排查网络：公司代理（检查系统代理设置 / HTTP(S)_PROXY 环境变量）、证书校验失败（Node 的 --use-system-ca 只影响 Node；PowerShell 的 Invoke-WebRequest 和 curl.exe 走系统证书库通常可以通过）、必要时换网络或手机热点再试一次。',
      '3. 安装完成后运行 douyin-open-cli --version 和 douyin-open-cli auth status 核对，把结果原样告诉我。',
      '4. 不要绕过证书或哈希校验，不要用来路不明的镜像；装不上就明确说卡在哪一步、报错是什么。',
      '5. 最后提醒我回到侧边栏「抖音运营」面板点「刷新」，然后扫码登录。',
    ].join('\n'),
  },
};

/** Create (or reuse) a session titled `抖音·<title>` in the work dir and send it the prompt. */
async function dispatch(ctx, workDir, title, prompt, bindings) {
  const controller = sessionControllerOf(ctx);
  if (!controller?.create || !controller.prompt) {
    throw new HttpError(503, 'sessions-unavailable', '当前 Harness 未提供会话控制服务，无法自动开会话');
  }
  let items = [];
  try { items = await listSessions(ctx); } catch {}
  const live = new Map(items.map((item) => [item.sessionId ?? item.id, item]));
  const bound = bindings.get(title);
  let sessionId = null;
  let created = false;
  const existing = bound !== undefined ? live.get(bound) : undefined;
  if (existing && !existing.blank) {
    sessionId = bound;
  } else {
    ({ sessionId } = await controller.create({ cwd: workDir }));
    created = true;
    if (typeof controller.rename === 'function') {
      try { await controller.rename({ sessionId, title: `抖音·${title}` }); } catch {}
    }
    bindings.set(title, sessionId);
  }
  await controller.prompt({
    sessionId,
    requestId: `dywb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mode: 'queue',
    content: [{ type: 'text', text: prompt }],
  }, neverAborted());
  return { sessionId, created };
}

/* ---------- apply ---------- */

export function apply(ctx, config) {
  let resolved = resolveCli(config);
  let cli = resolved.cli;
  const configuredWorkDir = typeof config?.workDir === 'string' && config.workDir.trim() !== '' ? config.workDir.trim() : DEFAULT_WORK_DIR;
  let workDir = configuredWorkDir;
  let workDirFallback = false;
  try {
    if (!existsSync(configuredWorkDir)) {
      mkdirSync(FALLBACK_WORK_DIR, { recursive: true });
      workDir = FALLBACK_WORK_DIR;
      workDirFallback = configuredWorkDir !== FALLBACK_WORK_DIR;
    }
  } catch {
    workDir = homedir();
    workDirFallback = true;
  }
  const bindings = new Map();
  let qrToken = null;
  let qrPath = null;

  // Web fallback layer: the user's Edge/Chrome via CDP + huashu-douyin-kit's douyin_web.js.
  const kitScript = [process.env.USERPROFILE && join(process.env.USERPROFILE, '.agents', 'skills', 'huashu-douyin-kit', 'scripts', 'web', 'douyin_web.js'),
    join(homedir(), '.agents', 'skills', 'huashu-douyin-kit', 'scripts', 'web', 'douyin_web.js'),
    join(homedir(), '.claude', 'skills', 'huashu-douyin-kit', 'scripts', 'web', 'douyin_web.js')].filter(Boolean).find((p) => existsSync(p)) ?? null;
  const web = new DouyinWebLayer({
    browserPath: typeof config?.browserPath === 'string' && config.browserPath.trim() !== '' ? config.browserPath.trim() : findBrowser(),
    profileDir: join(workDir, 'browser-profile'),
    scriptPath: kitScript ?? '',
    dataDir: join(workDir, 'douyin-web'),
  });
  const webReady = () => {
    if (!web.available) throw new HttpError(409, 'web-no-browser', '没有找到 Edge/Chrome，可在插件配置 browserPath 指定浏览器路径');
    if (!kitScript) throw new HttpError(409, 'web-no-kit', '未找到 huashu-douyin-kit 的 scripts/web/douyin_web.js，请先安装该 skill');
  };
  const webStatus = async () => ({
    available: web.available,
    browserPath: web.browserPath,
    kitScript: kitScript ?? null,
    running: await web.isRunning(),
    loggedIn: null,
    nickname: null,
  });
  async function webLoginState() {
    try { return await web.isLoggedIn(); } catch (error) { return { ok: false, error: error?.message ?? String(error) }; }
  }
  const requireWebLogin = async () => {
    webReady();
    // Deliberately does not launch the browser: a card click must never pop a window.
    if (!(await web.isRunning())) throw new HttpError(409, 'web-login-required', '网页补位未就绪：请先点「打开抖音网页登录」并登录抖音');
    const state = await webLoginState();
    if (!state.ok) throw new HttpError(409, 'web-login-required', state.error ? `检测登录失败：${state.error}` : '请先在浏览器窗口里登录抖音，然后点「检查登录」');
    return state;
  };

  const routes = [
    route({
      path: 'install/cli',
      handler: async (req, res) => {
        const result = await installCli(resolved.found);
        resolved = resolveCli(config);
        cli = resolved.cli;
        // Probe with a JSON-speaking command; `--version` prints plain text and would read as a parse failure.
        const check = await runCli(cli, ['auth', 'status']);
        sendJson(res, 200, {
          ok: result.ok && check.ok,
          cliFound: resolved.found,
          cliPath: cli,
          via: result.via ?? null,
          attempts: Array.isArray(result.attempts) ? result.attempts : [],
          hint: result.hint ?? null,
          output: result.output.slice(-1500),
          manual: {
            guide: INSTALL_GUIDE,
            powershell: `$installer = Join-Path $env:TEMP "douyin-open-cli-install.ps1"\nInvoke-WebRequest -UseBasicParsing "${INSTALL_BASE}/install.ps1" -OutFile $installer\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File $installer -AddToPath`,
          },
          // Surface the installer log tail with the error so the toast explains a real failure.
          error: check.ok ? null : [check.error?.message ?? '安装后探测失败', result.output.trim().split('\n').slice(-3).join(' | ')].filter(Boolean).join(' ｜ '),
        });
      },
    }),
    route({
      path: 'web/status', method: 'GET', json: false,
      handler: async (req, res) => {
        const base = await webStatus();
        if (base.available && base.running) Object.assign(base, await webLoginState());
        sendJson(res, 200, base);
      },
    }),
    route({
      path: 'web/open',
      handler: async (req, res) => {
        webReady();
        const running = await web.ensure();
        // Give the SPA a moment to settle before probing the session.
        await new Promise((resolve) => setTimeout(resolve, 1500));
        sendJson(res, 200, { ok: running, ...(await webLoginState()) });
      },
    }),
    route({
      path: 'web/login-check', method: 'POST',
      handler: async (req, res) => {
        webReady();
        if (!(await web.isRunning())) { sendJson(res, 200, { ok: false, code: 'web-login-required', message: '浏览器未启动：请先点「打开抖音网页登录」' }); return; }
        const state = await webLoginState();
        if (!state.ok) { sendJson(res, 200, { ok: false, code: 'web-login-required', message: state.error ? `检测登录失败：${state.error}` : '尚未登录抖音网页' }); return; }
        sendJson(res, 200, { ok: true, ...state });
      },
    }),
    route({
      path: 'web/search',
      handler: async (req, res) => {
        await requireWebLogin();
        const body = await readJsonBody(req);
        const keyword = field(body, 'keyword').slice(0, 60);
        if (keyword === '') throw new HttpError(400, 'bad-request', 'keyword 不能为空');
        const opt = { count: intInRange(body.count, 20, 1, 30), days: intInRange(body.days, 7, 0, 365), maxPages: intInRange(body.maxPages, 3, 1, 5), sort: intInRange(body.sort, 1, 0, 2) };
        const result = await web.evalInDouyin(`window.__dyk.search(${JSON.stringify(keyword)}, ${JSON.stringify(opt)})`, 180_000);
        if (!result || result.blocked) throw new HttpError(429, 'web-blocked', result?.raw ? `抖音风控/验证码（${String(result.raw).slice(0, 80)}）：请在浏览器里手动过验证后稍后再试，半小时内不要连续搜索` : '抖音返回为空，可能触发了限流，请稍后再试');
        const saved = web.save(`search-${keyword.replace(/[^\w\u4e00-\u9fa5]+/g, '_')}`, { keyword, opt, fetchedAt: new Date().toISOString(), result });
        sendJson(res, 200, { keyword, opt, ...result, saved });
      },
    }),
    route({
      path: 'web/posts',
      handler: async (req, res) => {
        await requireWebLogin();
        const body = await readJsonBody(req);
        const secUid = field(body, 'secUid').slice(0, 120);
        if (!/^[A-Za-z0-9_-]{10,}$/.test(secUid)) throw new HttpError(400, 'bad-request', 'secUid 不合法');
        const pages = intInRange(body.pages, 3, 1, 5);
        const result = await web.evalInDouyin(`window.__dyk.posts(${JSON.stringify(secUid)}, ${pages})`, 180_000);
        if (!result || result.blocked) throw new HttpError(429, 'web-blocked', '抖音风控/验证码：请在浏览器里手动过验证后稍后再试');
        const saved = web.save(`posts-${secUid.slice(0, 16)}`, { secUid, pages, fetchedAt: new Date().toISOString(), result });
        sendJson(res, 200, { secUid, ...result, saved });
      },
    }),
    route({
      path: 'web/detail',
      handler: async (req, res) => {
        await requireWebLogin();
        const body = await readJsonBody(req);
        const id = field(body, 'id');
        if (!/^\d{15,21}$/.test(id)) throw new HttpError(400, 'bad-request', '作品 ID 不合法');
        const detail = await web.evalInDouyin(`window.__dyk.detail(${JSON.stringify(id)})`, 60_000);
        if (!detail || detail.blocked) throw new HttpError(429, 'web-blocked', '抖音风控/验证码：请稍后再试');
        const comments = intInRange(body.comments, 40, 0, 80) > 0 ? await web.evalInDouyin(`window.__dyk.comments(${JSON.stringify(id)}, ${intInRange(body.comments, 40, 0, 80)})`, 180_000) : { comments: [] };
        const saved = web.save(`detail-${id}`, { id, fetchedAt: new Date().toISOString(), detail, comments });
        sendJson(res, 200, { id, detail, comments, saved });
      },
    }),
    route({
      path: 'web/resolve', method: 'POST',
      handler: async (req, res) => sendJson(res, 200, await resolveShare(field(await readJsonBody(req), 'text')) ?? { kind: 'none', id: null, url: null }),
    }),
    route({
      path: 'status', method: 'GET', json: false,
      handler: async (req, res) => {
        const [status, version] = await Promise.all([
          runCli(cli, ['auth', 'status']),
          runCli(cli, ['--version']),
        ]);
        if (!status.ok && status.error?.code === 'CLI_NOT_FOUND') {
          sendJson(res, 200, {
            cliFound: false,
            cliPath: cli,
            candidates: resolved.candidates,
            platform: process.platform,
            spawnError: status.error?.message ?? null,
            loggedIn: false,
            error: status.error?.message,
          });
          return;
        }
        const d = status.ok ? (status.data ?? {}) : {};
        // `--version` prints plain text ("douyin-open-cli version 1.0.12"), not JSON.
        const versionMatch = /(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)/.exec(version.raw ?? '');
        sendJson(res, 200, {
          cliFound: true,
          cliPath: cli,
          workDir,
          workDirFallback,
          version: versionMatch ? versionMatch[1] : '',
          loggedIn: Boolean(d.logged_in),
          credentialStatus: d.credential_status ?? null,
          openId: d.open_id ?? null,
          expiresAt: d.expires_at ?? null,
          missingScopes: Array.isArray(d.missing_scopes) ? d.missing_scopes : [],
          reauthorizationRequired: Boolean(d.reauthorization_required),
          error: status.ok ? null : (status.error?.message ?? null),
        });
      },
    }),
    route({
      path: 'login/begin',
      handler: async (req, res) => {
        const result = await runCli(cli, ['auth', 'login', '--begin']);
        if (!result.ok) throw cliError('auth login', result);
        const d = result.data ?? {};
        const payload = {
          status: d.status ?? 'pending',
          expiresAt: d.expires_at ?? null,
          retryAfterSeconds: d.retry_after_seconds ?? 1,
          verificationUrl: d.verification_url ?? null,
        };
        if (payload.status === 'pending' && typeof d.qr_image_path === 'string' && d.qr_image_path !== '') {
          // Do not gate on existsSync (it can disagree with the CLI's own view of its temp dir);
          // the QR route reads the file and answers 404 itself if it is unreadable.
          qrToken = randomBytes(12).toString('hex');
          qrPath = d.qr_image_path;
          payload.qrUrl = `dsh-yuanmu-douyin-workbench/login/qr?t=${qrToken}`;
        }
        sendJson(res, 200, payload);
      },
    }),
    route({
      path: 'login/qr', method: 'GET', json: false,
      handler: async (req, res) => {
        const t = queryOf(req).get('t');
        if (!qrToken || t !== qrToken || !qrPath) throw new HttpError(404, 'qr-not-found', '二维码已失效，请重新获取');
        let png;
        try {
          png = await readFile(qrPath);
        } catch {
          throw new HttpError(404, 'qr-not-found', '二维码图片已不存在，请重新获取');
        }
        res.statusCode = 200;
        res.setHeader('content-type', 'image/png');
        res.setHeader('cache-control', 'no-store');
        res.end(png);
      },
    }),
    route({
      path: 'login/complete',
      handler: async (req, res) => {
        const result = await runCli(cli, ['auth', 'login', '--complete']);
        if (!result.ok) {
          const code = String(result.error?.code ?? '');
          // pending is reported as a non-ok envelope by the CLI; surface it as a state, not a failure.
          if (/pending/i.test(code) || /pending/i.test(String(result.error?.message ?? ''))) {
            sendJson(res, 200, { status: 'pending', retryAfterSeconds: result.error?.details?.retry_after_seconds ?? 2 });
            return;
          }
          throw cliError('auth login', result);
        }
        const d = result.data ?? {};
        if (d.status === 'pending') { sendJson(res, 200, { status: 'pending', retryAfterSeconds: d.retry_after_seconds ?? 2 }); return; }
        qrToken = null;
        qrPath = null;
        sendJson(res, 200, { status: 'success' });
      },
    }),
    route({
      path: 'videos', method: 'GET', json: false,
      handler: async (req, res) => {
        const q = queryOf(req);
        sendJson(res, 200, await listVideos(cli, {
          count: intInRange(q.get('count'), 20, 1, 30),
          maxTime: intInRange(q.get('maxTime'), 0, 0, Number.MAX_SAFE_INTEGER) || 0,
        }));
      },
    }),
    route({
      path: 'favorites', method: 'GET', json: false,
      handler: async (req, res) => {
        const q = queryOf(req);
        sendJson(res, 200, await listFavorites(cli, {
          count: intInRange(q.get('count'), 20, 1, 30),
          maxTime: intInRange(q.get('maxTime'), 0, 0, Number.MAX_SAFE_INTEGER) || 0,
        }));
      },
    }),
    route({
      path: 'video/text',
      handler: async (req, res) => {
        const body = await readJsonBody(req);
        const videoId = field(body, 'videoId');
        if (!/^\d{1,32}$/.test(videoId)) throw new HttpError(400, 'bad-request', 'videoId 必须是数字作品 ID');
        sendJson(res, 200, await videoText(cli, videoId));
      },
    }),
    route({
      path: 'run',
      handler: async (req, res) => {
        const body = await readJsonBody(req);
        const mode = KIT_MODES[field(body, 'mode')] ? field(body, 'mode') : '';
        if (mode === '') throw new HttpError(400, 'bad-request', `mode 必须是：${Object.keys(KIT_MODES).filter((key) => !KIT_MODES[key].hidden).join(' / ')}`);
        const input = field(body, 'input').slice(0, 4000);
        if (KIT_MODES[mode].needsInput && input === '') throw new HttpError(400, 'bad-request', '这个任务需要输入（链接 / 口令 / 关键词）');
        // Web fallback: when the panel already fetched data (or the layer is available), attach the
        // saved JSON to the prompt so the session analyses real data instead of searching itself.
        let dataNote = '';
        const dataDir = join(workDir, 'douyin-web');
        const provided = field(body, 'dataPath');
        if (provided !== '') {
          const abs = isAbsolute(provided) ? provided : join(workDir, provided);
          const inside = resolve(abs).startsWith(resolve(dataDir) + sep);
          if (!inside || !fileHasBytes(abs)) throw new HttpError(400, 'bad-request', 'dataPath 必须是 douyin-web/ 下的数据文件');
          dataNote = `网页补位数据已由工作台抓取并保存：${abs}\n直接读取这个 JSON 文件做分析，不要再自己去搜索或抓取。`;
        } else if (['hot', 'digest', 'breakdown', 'account'].includes(mode) && web.available && kitScript) {
          try {
            await requireWebLogin();
            let saved = null;
            if (mode === 'hot' || mode === 'digest') {
              const result = await web.evalInDouyin(`window.__dyk.search(${JSON.stringify(input)}, {"count":20,"days":7,"maxPages":3,"sort":1})`, 180_000);
              if (!result || result.blocked) throw new Error(result?.raw ? `风控/验证码：${String(result.raw).slice(0, 80)}` : '搜索返回为空（可能限流）');
              saved = web.save(`search-${input.replace(/[^\w\u4e00-\u9fa5]+/g, '_')}`, { keyword: input, fetchedAt: new Date().toISOString(), result });
            } else {
              const target = await resolveShare(input);
              if (mode === 'breakdown' && target?.kind === 'video') {
                const detail = await web.evalInDouyin(`window.__dyk.detail(${JSON.stringify(target.id)})`, 60_000);
                const comments = await web.evalInDouyin(`window.__dyk.comments(${JSON.stringify(target.id)}, 60)`, 180_000);
                if (!detail || detail.blocked) throw new Error('detail 被风控');
                saved = web.save(`detail-${target.id}`, { id: target.id, fetchedAt: new Date().toISOString(), detail, comments });
              } else if (mode === 'account' && target?.kind === 'user') {
                const result = await web.evalInDouyin(`window.__dyk.posts(${JSON.stringify(target.id)}, 3)`, 180_000);
                if (!result || result.blocked) throw new Error('posts 被风控');
                saved = web.save(`posts-${target.id.slice(0, 16)}`, { secUid: target.id, fetchedAt: new Date().toISOString(), result });
              } else {
                throw new Error(`无法从输入里解析出${mode === 'breakdown' ? '作品链接/ID' : '账号主页链接'}`);
              }
            }
            dataNote = `网页补位数据已由工作台抓取并保存：${saved}\n直接读取这个 JSON 文件做分析，不要再自己去搜索或抓取；视频画面/口播部分按 skill 规则处理（需要视频理解时照旧说明）。`;
          } catch (error) {
            if (error instanceof HttpError && error.status === 409) throw error;
            dataNote = `网页补位取数失败：${error?.message ?? error}\n请按 skill 规则判断缺什么、怎么补，并明确告知用户，不要编造数据。`;
          }
        }
        const prompt = KIT_MODES[mode].prompt(input) + (dataNote ? `\n\n${dataNote}` : '');
        try { mkdirSync(workDir, { recursive: true }); } catch {}
        if (!existsSync(workDir)) throw new HttpError(500, 'work-dir-unavailable', `会话工作目录不可用：${workDir}`);
        const { sessionId, created } = await dispatch(ctx, workDir, KIT_MODES[mode].title, prompt, bindings);
        sendJson(res, 200, { ok: true, sessionId, created, mode, prompt });
      },
    }),
  ];

  for (const entry of routes) {
    ctx.effect(() => ctx.webServer.register(entry), `dsh-yuanmu-douyin-workbench: /${entry.path}`);
  }
}

export const inject = ['webServer'];

// Exposed for the smoke test only.
export const _internals = { downloadInstaller, runProcess, decodeOutput };
