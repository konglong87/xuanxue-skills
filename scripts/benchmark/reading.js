'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');
const { isPlainObject } = require('../../core/_shared/objects');
const { buildReadingSuite } = require('./reading-cases');
const { buildContrastSuite, compareClaims } = require('./reading-contrast');
const { VERDICT } = require('./evidence');
const { METRIC, score } = require('./score');

const USAGE = 'node scripts/benchmark/reading.js [--contrast] [--self-test | --export | --score <file|-> | --help]';
const SCOPE = '仅核验给定材料的结构化判读和引用，不评自由文本或真实预测准确率。';

// 仅为漏交的命题占位：null 必定失分，避免共享评分器因少键而连带扣掉相邻命题。
// 不填参考值、不去掉多余键；封装、重复/未知题号和实际判分仍交给 score。
function markOmissions(packet, submission, missing) {
  if (!isPlainObject(submission) || !Array.isArray(submission.answers)) return submission;
  const keys = new Map(packet.cases.map(q => [q.id, Object.keys(q.statements)]));
  const answers = submission.answers.map(row => {
    if (!isPlainObject(row) || !keys.has(row.id) || !isPlainObject(row.claims)) return row;
    const claims = { ...row.claims };
    for (const key of keys.get(row.id)) {
      if (Object.hasOwn(claims, key)) continue;
      missing.add(`${row.id}.${key}`);
      claims[key] = null;
    }
    return { ...row, claims };
  });
  return { ...submission, answers };
}

function scoreReading(suite, submission) {
  const missing = new Set();
  const report = score(suite, markOmissions(suite.packet, submission, missing));
  const byCase = {};
  for (const { id, statements } of suite.packet.cases) {
    const keys = Object.keys(statements);
    if (report.missing.includes(id)) keys.forEach(key => missing.add(`${id}.${key}`));
    byCase[id] = { passed: keys.length, wrong: 0, missing: 0, total: keys.length };
  }
  const metrics = {};
  for (const [name, { passed, total }] of Object.entries(report.metrics)) {
    if (total) metrics[name] = { passed, wrong: 0, missing: 0, total };
  }
  // 分项可重叠；按题复核时，一条命题即使多项失败也只扣一次。
  const failed = new Set();
  const failures = report.failures.map(({ metric, item }) => {
    const reason = missing.has(item) ? 'missing' : 'wrong';
    metrics[metric][reason]++;
    if (!failed.has(item)) {
      const counts = byCase[item.split('.')[0]];
      counts.passed--;
      counts[reason]++;
      failed.add(item);
    }
    return { metric, item, reason };
  });
  const contrast = suite.comparisons ? compareClaims(suite.comparisons, failures) : undefined;
  return { ...report, metrics, byCase, failures, ...(contrast && { contrast }), note: SCOPE };
}

function selfTest(suite) {
  const { version, cases } = suite.packet;
  const answers = suite.questions.map(q => structuredClone(q.answer));
  const fixture = { version, model: 'internal-fixture', answers };
  assert(scoreReading(suite, fixture).passed, '参考答案未通过');
  const empty = scoreReading(suite, { ...fixture, answers: [] });
  assert(Object.values(empty.metrics).every(m => m.total === m.missing && !m.wrong), '缺答分母异常');

  const claims = answers.flatMap(row => Object.values(row.claims));
  claims.find(c => c.verdict === VERDICT.BOTH).counter = [];
  claims.find(c => c.verdict === VERDICT.NONE).verdict = VERDICT.YES;
  const { metrics } = scoreReading(suite, fixture);
  for (const name of [METRIC.VERDICT, METRIC.CITE, METRIC.COUNTER, METRIC.ABSTAIN]) {
    assert.equal(metrics[name].wrong, 1, `变异漏检: ${name}`);
  }
  return { mode: 'self-test', version, passed: true, cases: cases.length, claims: claims.length,
    checked: ['reference', 'empty', 'mutations'], note: `仅验证题库与评分器，未评测模型。${SCOPE}` };
}

function main(args) {
  const contrast = args[0] === '--contrast';
  if (contrast) args = args.slice(1);
  const [mode = '--self-test', file] = args;
  if (mode === '--help' && args.length === 1) return console.log(USAGE);
  const suite = contrast ? buildContrastSuite() : buildReadingSuite();
  let result;
  if (mode === '--self-test' && args.length <= 1) result = selfTest(suite);
  else if (mode === '--export' && args.length === 1) result = suite.packet;
  else if (mode === '--score' && args.length === 2) {
    const input = fs.readFileSync(file === '-' ? 0 : file, 'utf8');
    let submission;
    try { submission = JSON.parse(input); } catch { throw new Error('结果不是有效 JSON'); }
    result = { mode: 'external', ...scoreReading(suite, submission) };
    if (!result.passed) process.exitCode = 1;
  } else throw new Error(USAGE);
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) {
    console.error(`Xuanxue-Bench: ${error.message}`);
    process.exitCode = 2;
  }
}

module.exports = { buildReadingSuite, scoreReading };
