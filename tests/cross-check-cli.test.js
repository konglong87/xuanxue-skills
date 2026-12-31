'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const cli = require.resolve('../scripts/agent-install/cli');
const input = { birthDate:'1991-02-18', birthTime:'09:30', gender:'male', longitude:120, utcOffsetMinutes:480, targetYear:2026 };
test('installed CLI cross-check keeps independent evidence separate', () => {
  const result = spawnSync(process.execPath, [cli, 'cross-check'], { input:JSON.stringify(input), encoding:'utf8' });
  expect(result.status).toBe(0);
  expect(result.stderr).toBe('');
  const output = JSON.parse(result.stdout);
  expect(output).toMatchObject({ status:'ready', audit:{ summary:{ same:3, different:0, independent:1, unknown:0 } } });
  expect(output.audit.rows.find(row => row.id === 'annual-evidence')).toMatchObject({ status:'independent' });
  expect(result.stdout).not.toContain('1991-02-18');
});
test('cross-check rejects private free-text history fields', () => {
  const result = spawnSync(process.execPath, [cli, 'cross-check'], { input:JSON.stringify({ ...input, history:{ checks:[{year:2020,domain:'career',assessment:'support',note:'private'}] } }), encoding:'utf8' });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('未声明字段');
});
