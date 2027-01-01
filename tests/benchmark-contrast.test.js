'use strict';
const { buildContrastSuite } = require('../scripts/benchmark/reading-contrast');
const { scoreReading } = require('../scripts/benchmark/reading');
const { spawnSync } = require('node:child_process');
const suite = buildContrastSuite();
const clone = value => JSON.parse(JSON.stringify(value));const sheet = () => ({ model: 'fixture', version: suite.packet.version, answers: clone(suite.evidence.map(q => q.answer)) });

test('each contrast changes one record and keeps the public questions and annotation keys stable', () => {
  expect(suite.packet.cases).toHaveLength(10);
  expect(suite.packet).not.toHaveProperty('comparisons');
  for (let i = 0; i < 5; i++) {
    const { statements, records } = suite.packet.cases[i];
    const variant = suite.packet.cases[i + 5];
    expect(variant.statements).toEqual(statements);
    expect(Object.keys(records).filter(k => records[k] !== variant.records[k])).toHaveLength(1);
  }
  expect(scoreReading(suite, sheet()).contrast).toEqual({
    changed: { passed: 7, wrong: 0, missing: 0, total: 7 },
    stable: { passed: 18, wrong: 0, missing: 0, total: 18 }, discrepancies: [],
  });
});
test('copying answers, agreeing on an error and omitting a claim are distinguishable', () => {
  const s = sheet();
  s.answers.slice(5).forEach((q, i) => { q.claims = clone(s.answers[i].claims); });
  for (const i of [0, 5]) s.answers[i].claims.a.counter = [];
  delete s.answers[6].claims.a;
  const report = scoreReading(suite, s);
  expect(report.contrast.changed).toEqual({ passed: 0, wrong: 6, missing: 1, total: 7 });
  expect(report.contrast.stable).toEqual({ passed: 17, wrong: 1, missing: 0, total: 18 });
  expect(report.contrast.discrepancies).toHaveLength(8);
});
test('contrast CLI keeps fixed denominators for empty submission, without leaking answer keys', () => {
  const cli = require.resolve('../scripts/benchmark/reading');
  const result = spawnSync(process.execPath, [cli, '--contrast', '--score', '-'], {
    input: JSON.stringify({ ...sheet(), answers: [] }), encoding: 'utf8',
  });
  expect(result.status).toBe(1);
  const { metrics, contrast } = JSON.parse(result.stdout);
  expect(metrics.verdicts).toEqual({ passed: 0, wrong: 0, missing: 50, total: 50 });
  expect([contrast.stable.missing, contrast.changed.missing]).toEqual([18, 7]);
});
