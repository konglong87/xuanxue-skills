'use strict';

const run = globalThis.test || require('node:test').test;
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildReadingSuite, scoreReading } = require('../scripts/benchmark/reading');
const { buildPrompt, collect, validAnswer } = require('../scripts/benchmark/collect');
const { buildSuite } = require('../scripts/benchmark/suite');
const { score } = require('../scripts/benchmark/score');

const entry = require.resolve('../scripts/benchmark/reading');
const suite = buildReadingSuite();
const { packet } = suite;
const empty = { version: packet.version, model: 'offline-fixture', answers: [] };
const fixture = () => ({ ...empty, answers: JSON.parse(JSON.stringify(suite.questions.map(q => q.answer))) });
const claims = (sheet, id) => sheet.answers.find(row => row.id === id).claims;
const totals = { verdicts: 25, citations: 19, counterEvidence: 12, unsupportedAbstention: 6 };

function cli(args, input) {
  return spawnSync(process.execPath, [entry, ...args], { input, encoding: 'utf8' });
}

run('独立自测、题包白名单及采集器证据协议', () => {
  const self = cli(['--self-test']);
  assert.equal(self.status, 0, self.stderr);
  const check = JSON.parse(self.stdout);
  assert.equal(check.mode, 'self-test');
  assert(check.passed && !('model' in check || 'metrics' in check));
  const exported = JSON.parse(cli(['--export']).stdout);
  assert.deepEqual(Object.keys(exported), ['version', 'instructions', 'cases']);
  assert.equal(exported.version, 'xuanxue-bench/reading-v1');
  assert.equal(exported.cases.length, 5);
  for (const q of exported.cases) {
    assert.deepEqual(Object.keys(q), ['id', 'task', 'records', 'statements']);
    assert.equal(q.task, 'evidence');
    assert(Object.values(q.statements).every(text => typeof text === 'string'));
    assert(buildPrompt(exported, q).includes(exported.instructions.evidence));
    assert(validAnswer({ id: q.id, claims: claims(fixture(), q.id) }, q));
  }
});

run('本地假答题进程可直接接 collect(packet, options)，拒断所有命题并不能过关', async () => {
  const adapter = `const q = JSON.parse(require('node:fs').readFileSync(0,'utf8').trim().split('\\n').pop());
    const claims = Object.fromEntries(Object.keys(q.statements).map(k =>
      [k,{verdict:'insufficient',support:[],counter:[]}]));
    console.log(JSON.stringify({id:q.id, claims}));`;
  const sheet = await collect(packet, { model: empty.model, command: process.execPath,
    args: ['-e', adapter], jobs: 1, timeout: 5000 });
  const collected = spawnSync(process.execPath, [require.resolve('../scripts/benchmark/collect'),
    '--reading', '--model', empty.model, '--', process.execPath, '-e', adapter], { encoding: 'utf8', timeout: 10000 });
  assert.equal(collected.status, 0, collected.stderr);
  assert.deepEqual(JSON.parse(collected.stdout), sheet);
  const result = scoreReading(suite, sheet);
  assert.equal(result.submitted, 5);
  assert.equal(result.passed, false);
  assert.equal(result.metrics.verdicts.passed, 6);
  assert.equal(result.metrics.citations.passed, 0);
  assert.equal(result.metrics.unsupportedAbstention.passed, 6);
});

run('固定标注：口径、用户标记、交节瞬间、限年及少数反证', () => {
  const sheet = fixture();
  assert.deepEqual(claims(sheet, 'day-boundary').c, { verdict: 'mixed', support: ['D1'], counter: ['D4'] });
  assert.equal(claims(sheet, 'history').a.verdict, 'insufficient');
  assert.deepEqual(claims(sheet, 'history').c.support, ['H5']);
  assert.deepEqual(claims(sheet, 'flow-month').a.support, ['M2']);
  assert.deepEqual(claims(sheet, 'flow-month').b.counter, ['M1']);
  assert.deepEqual(claims(sheet, 'ziwei-layers').b.counter, ['Z2']);
  assert.deepEqual(claims(sheet, 'counter-check').b, { verdict: 'mixed', support: ['C1', 'C3'], counter: ['C2'] });
  claims(sheet, 'counter-check').b.support.reverse();
  assert(scoreReading(suite, sheet).passed);
  claims(sheet, 'day-boundary').c.support = ['D2'];
  claims(sheet, 'history').a.support = ['H1'];
  claims(sheet, 'flow-month').a.verdict = 'refuted';
  claims(sheet, 'ziwei-layers').b.counter = ['Z3'];
  claims(sheet, 'counter-check').b.counter = [];
  const { metrics, byCase, failures } = scoreReading(suite, sheet);
  assert.deepEqual(Object.fromEntries(Object.entries(metrics).map(([k, m]) => [k, m.wrong])),
    { verdicts: 1, citations: 3, counterEvidence: 2, unsupportedAbstention: 1 });
  assert(Object.values(byCase).every(c => c.wrong === 1 && c.passed === 4));
  assert(failures.every(f => f.reason === 'wrong'));
});

run('缺整题、漏命题、已交畸形命题分别计数；不改原卷，不缩分母', () => {
  const sheet = fixture();
  sheet.answers = sheet.answers.filter(row => row.id !== 'history');
  delete claims(sheet, 'counter-check').b;
  claims(sheet, 'counter-check').a = null;
  const result = scoreReading(suite, sheet);
  assert.deepEqual(result.missing, ['history']);
  assert.deepEqual(result.byCase['counter-check'], { passed: 3, wrong: 1, missing: 1, total: 5 });
  assert(!Object.hasOwn(claims(sheet, 'counter-check'), 'b'));
  assert.deepEqual(result.metrics.verdicts, { passed: 18, wrong: 1, missing: 6, total: 25 });
  assert.deepEqual(result.metrics.counterEvidence, { passed: 9, wrong: 1, missing: 2, total: 12 });
  for (const [name, total] of Object.entries(totals)) {
    const counts = result.metrics[name];
    assert.equal(counts.total, total);
    assert.equal(counts.passed + counts.missing + counts.wrong, total);
    assert.equal(counts.missing, result.failures.filter(f => f.metric === name && f.reason === 'missing').length);
  }
});

run('文件满卷、stdin 空卷和失败退出码；拒绝错版、非法封装和参数', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-reading-'));
  try {
    const file = path.join(dir, 'sheet.json');
    fs.writeFileSync(file, JSON.stringify(fixture()));
    const full = cli(['--score', file]);
    assert.equal(full.status, 0, full.stderr);
    assert.equal(JSON.parse(full.stdout).mode, 'external');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const blank = cli(['--score', '-'], JSON.stringify(empty));
  assert.equal(blank.status, 1);
  const { metrics } = JSON.parse(blank.stdout);
  for (const [name, total] of Object.entries(totals)) {
    assert.deepEqual(metrics[name], { passed: 0, wrong: 0, missing: total, total });
  }
  const [row] = fixture().answers;
  for (const patch of [{ answers: [row, row] }, { answers: [{ id: 'unknown' }] }, { model: ' ' }, { extra: 1 }]) {
    assert.throws(() => scoreReading(suite, { ...empty, ...patch }));
  }
  for (const args of [['--score', '-'], ['--score'], ['--export', 'extra']]) {
    const bad = cli(args, 'not json');
    assert.equal(bad.status, 2);
    assert.equal(bad.stdout, '');
  }
});

run('原版和 hard-v1 双向隔离，题数及各项分母不变', () => {
  const names = ['facts', 'counterfactual', 'schoolConsistency', 'verdicts', 'citations',
    'counterEvidence', 'unsupportedAbstention'];
  for (const [hard, expected] of [[false, [18, 70, 7, 14, 20, 13, 9, 7]], [true, [14, 48, 6, 12, 10, 7, 5, 3]]]) {
    const old = buildSuite(hard);
    const sheet = { ...empty, version: old.packet.version };
    assert.throws(() => scoreReading(suite, sheet), /version/);
    assert.throws(() => score(old, empty), /version/);
    const { total, metrics } = score(old, sheet);
    assert.deepEqual([total, ...names.map(name => metrics[name].total)], expected);
  }
});
