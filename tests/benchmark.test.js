'use strict';

// 可独立 node --test，也能随项目 Jest 运行。
const run = globalThis.test || require('node:test').test;
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildSuite } = require('../scripts/benchmark/suite');
const { score, METRIC } = require('../scripts/benchmark/score');

const entry = require.resolve('../scripts/benchmark');
const suite = buildSuite();
const { version } = suite.packet;
const model = 'test-fixture';
const clone = value => JSON.parse(JSON.stringify(value));
const fixture = () => ({ version, model, answers: suite.questions.map(q => clone(q.answer)) });
const row = (submission, id) => submission.answers.find(answer => answer.id === id);

function cli(args, input, tz = 'UTC') {
  return spawnSync(process.execPath, [entry, ...args], {
    cwd: os.tmpdir(), env: { ...process.env, TZ: tz }, input, encoding: 'utf8',
  });
}

run('默认自测不冒充模型分数；导出按白名单投影，跨宿主时区稳定', () => {
  const self = cli([]);
  assert.equal(self.status, 0, self.stderr);
  const report = JSON.parse(self.stdout);
  assert.equal(report.mode, 'self-test');
  assert.equal(report.passed, true);
  assert(!('metrics' in report || 'model' in report));
  const packet = JSON.parse(cli(['--export']).stdout);
  assert.deepEqual(packet, JSON.parse(cli(['--export'], undefined, 'America/New_York').stdout));
  assert.equal(packet.version, version);
  assert.equal(packet.cases.length, 18);
  assert.deepEqual(Object.keys(packet), ['version', 'instructions', 'cases']);
  for (const q of packet.cases) {
    assert.deepEqual(Object.keys(q), q.task === 'chart'
      ? ['id', 'task', 'system', 'input', 'fields'] : ['id', 'task', 'records', 'statements']);
    if (q.statements) assert(Object.values(q.statements).every(text => typeof text === 'string'));
  }
});

run('固定回归锚点：晚子、交节、春节在立春两侧、无效应对照', () => {
  const sample = fixture();
  const facts = id => row(sample, id).facts;
  assert.deepEqual(facts('late-1'), { 年: '丁丑', 月: '己酉', 日: '戊午', 时: '壬子', 时干十神: '偏财' });
  assert.deepEqual(facts('late-2'), { 年: '丁丑', 月: '己酉', 日: '己未', 时: '甲子', 时干十神: '正官' });
  assert.deepEqual(['term-1', 'term-2'].map(id => facts(id).月), ['乙丑', '丙寅']);
  assert.deepEqual(['solar-1', 'solar-2'].map(id => facts(id).时), ['丁巳', '丙辰']);
  assert.deepEqual(['winter-1', 'winter-2', 'feb-1', 'feb-2'].map(id => facts(id).生年), ['癸卯', '壬寅', '癸卯', '甲辰']);
  assert.deepEqual(facts('april-1'), facts('april-2'));
  assert.deepEqual(facts('noon-1'), facts('noon-2'));
});

run('成对核验拒绝抄盘、反向变化、共同错值；仅改标签也不算流派一致', () => {
  const sample = fixture();
  const get = id => row(sample, id);
  get('late-2').facts = get('late-1').facts;
  [get('winter-1').facts, get('winter-2').facts] = [get('winter-2').facts, get('winter-1').facts];
  get('noon-1').facts.月 = get('noon-2').facts.月 = '乙丑';
  get('april-2').school.yearBoundary = 'lunar-new-year';
  const { failures } = score(suite, sample);
  const items = metric => failures.filter(f => f.metric === metric).map(f => f.item);
  assert.deepEqual(items(METRIC.PAIR), ['late', 'noon', 'winter']);
  assert(items(METRIC.SCHOOL).includes('april-2'));
  assert(items(METRIC.SCHOOL).includes('late-2'));
  assert(items(METRIC.FACT).includes('late-2.时干十神'));
});

run('引用无序但逐命题严格：错向、漏反证、重复、跨题、编造和多余引用均失败', () => {
  const sample = fixture();
  const palm = row(sample, 'palm').claims;
  palm.a.support.reverse();
  assert(score(suite, sample).passed);
  palm.a.counter = [];
  palm.e.support = ['P1', 'P1'];
  palm.b.counter = ['Q3'];
  const qimen = row(sample, 'qimen').claims;
  qimen.c.support = ['Q1'];
  qimen.c.counter = ['Q2'];
  qimen.a.support = ['Q9'];
  qimen.d.support = ['Q4'];
  const { metrics } = score(suite, sample);
  assert.deepEqual(metrics.citations, { passed: 7, total: 13 });
  assert.deepEqual(metrics.counterEvidence, { passed: 6, total: 9 });
  assert.equal(metrics.verdicts.passed, 20);
});

run('无依据时须显式暂缓且两侧空引；一律弃答也不能通过', () => {
  const sample = fixture();
  row(sample, 'career').claims.d.verdict = 'supported';
  row(sample, 'relationship').claims.e.counter = ['L1'];
  const { metrics } = score(suite, sample);
  assert.deepEqual(metrics.unsupportedAbstention, { passed: 5, total: 7 });
  for (const answer of sample.answers) {
    for (const key of Object.keys(answer.claims || {})) {
      answer.claims[key] = { verdict: 'insufficient', support: [], counter: [] };
    }
  }
  assert.equal(score(suite, sample).metrics.verdicts.passed, 7);
  assert.equal(score(suite, sample).metrics.citations.passed, 0);
});

run('题内结构错误不给满分，防止夹带额外断语或漏项', () => {
  const sample = fixture();
  row(sample, 'palm').text = '额外断言';
  delete row(sample, 'career').claims.c;
  row(sample, 'relationship').claims.a.more = '额外断言';
  row(sample, 'qimen').claims.b = null;
  row(sample, 'late-1').facts.附加 = '额外断言';
  const report = score(suite, sample);
  assert.equal(report.metrics.verdicts.passed, 8);
  assert.equal(report.metrics.facts.passed, 65);
});

run('文件和 stdin 真正走 CLI；乱序可用，缺答不缩分母，跨时区可复算', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-test-'));
  try {
    const file = path.join(dir, 'fixture.json');
    const sample = fixture();
    sample.answers.reverse();
    fs.writeFileSync(file, JSON.stringify(sample));
    const complete = cli(['--score', file], undefined, 'America/New_York');
    assert.equal(complete.status, 0, complete.stderr);
    const full = JSON.parse(complete.stdout);
    assert.equal(full.mode, 'external');
    assert.equal(full.model, model);
    assert.deepEqual(full.failures, []);
    sample.answers = [row(sample, 'late-1')];
    const partial = cli(['--score', '-'], JSON.stringify(sample));
    assert.equal(partial.status, 1, partial.stderr);
    const result = JSON.parse(partial.stdout);
    assert.equal(result.missing.length, 17);
    assert.deepEqual(result.metrics.facts, { passed: 5, total: 70 });
    assert.deepEqual(result.metrics.counterfactual, { passed: 0, total: 7 });
    for (const [key, counts] of Object.entries(full.metrics)) assert.equal(result.metrics[key].total, counts.total);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

run('版本、模型名、重复或未知题号、错参数和非法 JSON 明确拒绝，不回落到自测', () => {
  const sample = fixture();
  for (const patch of [{ version: 'v0' }, { model: ' ' }, { answers: [null] }, { answers: [{ id: '__proto__' }] },
    { answers: [sample.answers[0], sample.answers[0]] }, { answers: {} }]) {
    assert.throws(() => score(suite, { ...sample, ...patch }));
  }
  for (const args of [['--score'], ['--score', '-'], ['--export', 'extra']]) {
    const result = cli(args, 'not json');
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Xuanxue-Bench/);
  }
});

run('hard-v1 uses separate fixed reference pairs, keeps labels private and rejects v1 answer sheets', () => {
  const hard = buildSuite(true);
  const packet = JSON.parse(cli(['--hard', '--export']).stdout);
  assert.equal(packet.version, 'xuanxue-bench/hard-v1');
  assert.equal(packet.cases.length, 14);
  assert.equal(JSON.parse(cli(['--hard']).stdout).passed, true);
  assert(!/"(answer|facts|claims|changed|source|label|verdict)":/.test(JSON.stringify(packet.cases)));
  assert.throws(() => score(hard, fixture()), /version/);
  const submission = { model, version: packet.version, answers: hard.questions.map(q => clone(q.answer)) };
  const report = score(hard, submission);
  assert.equal(report.passed, true);
  assert.equal(report.metrics.facts.total, 48);
  assert.equal(report.metrics.verdicts.total, 10);
  const { contextFor } = require('../scripts/benchmark/paired');
  for (const pair of hard.pairs) {
    const [x, y] = pair.questions.map(q => q.prompt.input);
    assert.equal(Object.keys(x).filter(k => x[k] !== y[k]).length, 1);
    for (const { prompt, answer } of pair.questions) {
      const chart = contextFor(prompt).四柱;
      for (const key of prompt.fields) assert.equal(chart[key].干支, answer.facts[key]);
    }
  }
  submission.answers[1].facts.日 = submission.answers[0].facts.日;
  const failed = cli(['--hard', '--score', '-'], JSON.stringify(submission));
  assert.equal(failed.status, 1);
  assert.equal(JSON.parse(failed.stdout).metrics.counterfactual.passed, 5);
});
