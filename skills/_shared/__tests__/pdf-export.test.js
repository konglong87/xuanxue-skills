'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { exportPdf } = require('../pdf-export');
const { parse } = require('../../../scripts/export-pdf');
const { execFileSync } = require('node:child_process');

test('PDF parser is strict and exporter returns a clear unsupported state', async () => {
  expect(parse(['--input', '/a.html', '--out', '/b.pdf'])).toEqual({ input: '/a.html', output: '/b.pdf' });
  expect(() => parse(['--input', '/a.html'])).toThrow();
  const help = execFileSync(process.execPath, [require.resolve('../../../scripts/agent-install/cli'), '--help'], { encoding: 'utf8' });
  expect(help).toContain('pdf');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xs-pdf-test-'));
  try {
    const html = path.join(root, 'report.html'); fs.writeFileSync(html, '<!doctype html><title>x</title><p>hello</p>');
    const result = await exportPdf(html, path.join(root, 'out.pdf'), { browserPath: '/definitely/missing-browser' });
    expect(result.status).toBe('unsupported');
    expect(fs.existsSync(path.join(root, 'out.pdf'))).toBe(false);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

const { spawnSync } = require('node:child_process');
const { readingFiles } = require('../reading-page');
const cli = require.resolve('../../../scripts/agent-install/cli');
const fakePdf = '%PDF-1.4\nxref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 1 >>\nstartxref\n9\n%%EOF\n';
const onUnix = process.platform === 'win32' ? describe.skip : describe;
onUnix('PDF process and receipt', () => {
  let root, input, output, browserPath;
  function browser(script) {
    fs.writeFileSync(browserPath, `#!/usr/bin/env node
const fs = require('node:fs');
const file = process.argv.find(a => a.startsWith('--print-to-pdf=')).split('=').slice(1).join('=');
if (process.argv.includes('--no-sandbox')) process.exit(2);
${script}\n`, { mode:0o700 });
  }
  beforeEach(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'xs-print-')));
    input = path.join(root, '报告.html'); output = path.join(root, '结果.pdf');
    browserPath = path.join(root, 'renderer');
    const files = readingFiles({ skill:'bazi', title:'四柱与岁运', year:2026, sections:[], figures:[] });
    fs.writeFileSync(input, files['report.html']);
  });
  afterEach(() => fs.rmSync(root, { recursive:true, force:true }));
  const run = () => spawnSync(process.execPath, [cli, 'pdf', '--out', '结果.pdf', '--input', '报告.html'], {
    cwd:root, env:{...process.env, XUANXUE_CHROME_PATH:browserPath}, encoding:'utf8', timeout:7000,
  });
  test('package CLI awaits complete output even when the browser lingers; no overwrites', () => {
    browser(`fs.writeFileSync(file, ${JSON.stringify(fakePdf)}); setInterval(()=>{}, 10000);`);
    const result = run();
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({ status:'ready', bytes:fakePdf.length, path:output });
    expect(fs.statSync(output).mode & 0o777).toBe(0o600);
    const again = run();
    expect(again.status).toBe(1);
    expect(JSON.parse(again.stderr)).toMatchObject({ status:'error', error:expect.stringContaining('已存在') });
    expect(fs.readFileSync(output, 'utf8')).toBe(fakePdf);
  });
  test('browser errors, truncation, timeout and untrusted pages leave no temporary files', async () => {
    browser(`console.error('private-data'); process.exit(3);`);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(JSON.parse(result.stderr).error).not.toContain('private-data');
    browser(`fs.writeFileSync(file, '%PDF-1.4');`);
    await expect(exportPdf(input, output, {browserPath})).rejects.toThrow(/不完整/);
    browser('setInterval(()=>{}, 10000);');
    await expect(exportPdf(input, output, {browserPath, timeoutMs:100})).rejects.toThrow(/超时/);
    fs.appendFileSync(input, '<meta http-equiv="refresh" content="0">');
    await expect(exportPdf(input, output, {browserPath})).rejects.toThrow(/可信离线/);
    expect(fs.readdirSync(root).sort()).toEqual(['renderer','报告.html']);
  });
  test('concurrent destination creation wins without being overwritten', async () => {
    browser(`fs.writeFileSync(file, ${JSON.stringify(fakePdf)}); fs.writeFileSync(${JSON.stringify(output)}, 'other');`);
    await expect(exportPdf(input, output, {browserPath})).rejects.toThrow(/已存在/);
    expect(fs.readFileSync(output, 'utf8')).toBe('other');
  });
});
