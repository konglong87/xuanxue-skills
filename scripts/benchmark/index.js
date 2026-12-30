'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');
const { buildSuite } = require('./suite');
const { METRIC, score } = require('./score');
const { VERDICT } = require('./evidence');

const USAGE = 'node scripts/benchmark/index.js [--hard] [--self-test | --export | --score <file|-> | --help]';

function selfTest(suite) {
  const { version, cases } = suite.packet;
  const answers = suite.questions.map(q => structuredClone(q.answer));
  const fixture = { version, model: 'internal-fixture', answers };
  assert(score(suite, fixture).passed, '参考答案未通过');
  const empty = score(suite, { ...fixture, answers: [] });
  assert(Object.values(empty.metrics).every(m => m.total > 0 && m.passed === 0), '缺答分母异常');

  // 混用晚子两派、忽略反证、凭空断言：每个维度都必须能检出错误。
  const byId = new Map(answers.map(row => [row.id, row]));
  const pair = suite.pairs.find(p => p.changed.includes('日'));
  const [left, right] = pair.questions.map(q => byId.get(q.prompt.id));
  right.facts.日 = left.facts.日;
  const claims = answers.flatMap(a => Object.values(a.claims || {}));
  claims.find(c => c.counter.length).counter = [];
  claims.find(c => c.verdict === VERDICT.NONE).verdict = VERDICT.YES;
  const rejected = score(suite, fixture);
  for (const metric of Object.values(METRIC)) {
    assert(rejected.failures.some(f => f.metric === metric), `漏检: ${metric}`);
  }
  return {
    mode: 'self-test', version, passed: true, cases: cases.length, pairs: suite.pairs.length,
    checked: ['reference', 'empty', 'mutations'], note: '仅验证题库与评分器，未评测模型。',
  };
}

function main(args) {
  const hard = args[0] === '--hard';
  if (hard) args = args.slice(1);
  const [mode = '--self-test', file] = args;
  if (mode === '--help' && args.length === 1) return console.log(USAGE);
  const suite = buildSuite(hard);
  let report;
  if (mode === '--self-test' && args.length <= 1) report = selfTest(suite);
  else if (mode === '--export' && args.length === 1) report = suite.packet;
  else if (mode === '--score' && args.length === 2) {
    const input = fs.readFileSync(file === '-' ? 0 : file, 'utf8');
    let submission;
    try { submission = JSON.parse(input); } catch { throw new Error('结果不是有效 JSON'); }
    report = { mode: 'external', ...score(suite, submission) };
    if (!report.passed) process.exitCode = 1;
  } else throw new Error(USAGE);
  console.log(JSON.stringify(report, null, 2));
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) {
    console.error(`Xuanxue-Bench: ${error.message}`);
    process.exitCode = 2;
  }
}
