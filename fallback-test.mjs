// Verifies the download fallback chain: PowerShell route (system proxy) and curl route against the real CDN,
// plus the all-failed summary shape using an unreachable host.
import { mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { _internals } from './index.js';

const systemRoot = process.env.SystemRoot ?? 'C:\\Windows';
const system32 = join(systemRoot, 'System32');
const psExe = join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const env = { ...process.env, PATH: `${system32};${process.env.PATH ?? ''}` };
const dir = join(tmpdir(), 'dywb-fallback-test');
mkdirSync(dir, { recursive: true });

async function route(name, exe, args) {
  const script = join(dir, `${name}.ps1`);
  if (existsSync(script)) unlinkSync(script);
  const t0 = Date.now();
  const r = await _internals.runProcess(exe, args, { env, timeoutMs: 90 * 1000 });
  console.log(`[${name}] code=${r.code} exists=${existsSync(script)} size=${existsSync(script) ? 'ok' : 0} ms=${Date.now() - t0}`);
  if (r.code !== 0) console.log(`[${name}] output: ${r.output.trim().split(/\r?\n/).pop()?.slice(0, 200)}`);
}

const url = 'https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/install.ps1';
await route('powershell', psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command',
  `$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri '${url}' -OutFile '${join(dir, 'powershell.ps1')}'`]);
await route('curl', join(system32, 'curl.exe'), ['--fail', '--silent', '--show-error', '--location', url, '--output', join(dir, 'curl.ps1')]);
// Error-capture path: unreachable host must yield a readable one-line reason, not a crash.
await route('curl-bad', join(system32, 'curl.exe'), ['--fail', '--silent', '--show-error', '--location', 'https://127.0.0.1:9/install.ps1', '--output', join(dir, 'bad.ps1')]);
