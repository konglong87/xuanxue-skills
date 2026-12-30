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
