'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const CHROME_CANDIDATES = Object.freeze([
  process.env.XUANXUE_CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean));

function existingExecutable() {
  for (const candidate of CHROME_CANDIDATES) {
    if (path.isAbsolute(candidate) && fs.existsSync(candidate)) return candidate;
  }
  for (const command of ['google-chrome', 'chromium', 'chromium-browser']) {
    try { return execFileSync('which', [command], { encoding: 'utf8' }).trim(); } catch { /* next */ }
  }
  return null;
}
function assertPath(value, label) {
  if (typeof value !== 'string' || !path.isAbsolute(value)) throw new Error(`${label} 必须是绝对路径`);
  return path.resolve(value);
}
async function exportPdf(inputPath, outputPath, options = {}) {
  const input = assertPath(inputPath, 'input');
  const output = assertPath(outputPath, 'output');
  if (!input.toLowerCase().endsWith('.html') || !fs.statSync(input).isFile()) throw new Error('input 必须是已有 HTML 文件');
  if (!output.toLowerCase().endsWith('.pdf')) throw new Error('output 必须以 .pdf 结尾');
  if (fs.existsSync(output)) throw new Error('output 已存在，请指定新文件');
  fs.mkdirSync(path.dirname(output), { recursive: true, mode: 0o700 });
  const browser = options.browserPath || existingExecutable();
  if (!browser || !fs.existsSync(browser)) return { status: 'unsupported', reason: '未找到可用的 Chromium/Chrome，请在支持浏览器的环境执行。' };
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'xuanxue-pdf-'));
  const tempOutput = `${output}.tmp-${process.pid}`;
  const timeoutMs = options.timeoutMs || 60_000;
  const args = [
    '--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-sync',
    `--user-data-dir=${tempRoot}`, '--print-to-pdf-no-header', `--print-to-pdf=${tempOutput}`,
    pathToFileURL(input).href,
  ];
  let child;
  try {
    child = spawn(browser, args, { detached: process.platform !== 'win32', stdio: ['ignore', 'ignore', 'pipe'] });
    const started = Date.now();
    let stderr = '';
    child.stderr.on('data', chunk => { stderr = `${stderr}${chunk}`.slice(-1000); });
    while (Date.now() - started < timeoutMs && !fs.existsSync(tempOutput)) await new Promise(resolve => setTimeout(resolve, 100));
    if (!fs.existsSync(tempOutput)) throw new Error(`Chrome PDF 导出失败${stderr.trim() ? `：${stderr.trim().slice(-500)}` : ''}`);
    await new Promise(resolve => setTimeout(resolve, 200));
    if (process.platform !== 'win32' && child.pid) { try { process.kill(-child.pid, 'SIGTERM'); } catch { /* already closed */ } }
    else child.kill('SIGTERM');
    fs.chmodSync(tempOutput, 0o600);
    fs.renameSync(tempOutput, output);
    return { status: 'ready', path: output, bytes: fs.statSync(output).size, browser };
  } finally {
    if (child && !child.killed) { try { child.kill('SIGKILL'); } catch { /* already closed */ } }
    fs.rmSync(tempOutput, { force: true });
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}
module.exports = { CHROME_CANDIDATES, existingExecutable, exportPdf };
