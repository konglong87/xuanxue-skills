'use strict';

const { calendar, ganzhi } = require('../../core');
const { analyze } = require('../../skills/ziwei/lib/analyze');
const { collect, parseArgs } = require('./collect');
const { score, METRIC } = require('./score');
const { buildSuite } = require('./suite');
const { debuglog } = require('node:util');
const debug = debuglog('xuanxue-bench');
const ARMS = Object.freeze(['blind', 'assisted']);
const USAGE = 'node scripts/benchmark/paired.js [--hard] --model <label> [--timeout 60000] -- <executable> [args...]';

// Only the public prompt enters this projection. Evidence controls get identical prompts.
function contextFor({ task, system, input }) {
  if (task === 'evidence') return undefined;
  const { dayBoundary, yearBoundary, useTrueSolar, ...birth } = input;
  if (system === '八字') {
    // No gender in the packet: compute only natal data, never invent a decade direction.
    const datetime = calendar.parseCivilDateTime({ date: birth.birthDate, time: birth.birthTime });
    const chart = calendar.fourPillars({ datetime, longitude: birth.longitude,
      options: { dayBoundary, useTrueSolar, utcOffsetMinutes: birth.utcOffsetMinutes } });
    const { 日主, 四柱 } = ganzhi.chartDetails(chart);
    return { 日主, 四柱 };
  }
  if (system !== '紫微') throw new Error('未知排盘类型');
  const report = analyze(birth, { dayBoundary, yearBoundary, useTrueSolar });
  const { 输入, 命身, 五行局, 大限 } = report.supplement.calculation;
  return { 输入, 命身, 五行局, 首限: 大限[0] };
}

async function collectPair(packet, options, run = collect) {
  if (options.jobs !== 1) throw new Error('配对采集只支持单并发');
  const submissions = Object.fromEntries(ARMS.map(arm => [arm,
    { version: packet.version, model: options.model, answers: [] }]));
  for (const [index, q] of packet.cases.entries()) {
    for (const arm of index % 2 ? [...ARMS].reverse() : ARMS) {
      const context = arm === 'assisted' ? contextFor(q) : undefined;
      debug('%s %s start', q.id, arm);
      const onAttempt = event => {
        debug('%s %s attempt=%d %s ms=%d', q.id, arm, event.attempt, event.outcome, event.ms);
        options.onAttempt?.({ id: q.id, arm, ...event });
      };
      const instructions = arm === 'assisted' && options.assistedInstructions
        ? options.assistedInstructions : packet.instructions;
      const { answers } = await run({ ...packet, instructions, cases: [q] }, { ...options, context, onAttempt });
      submissions[arm].answers.push(...answers);
      debug('%s %s %s', q.id, arm, answers.length ? 'received' : 'missing');
      if (process.exitCode) return submissions;
    }
  }
  return submissions;
}

function compare(suite, { blind, assisted }) {
  if (blind.model !== assisted.model) throw new Error('模型标签不一致');
  const before = score(suite, blind), after = score(suite, assisted);
  const outcomes = { corrected: [], regressed: [], bothCorrect: [], bothWrong: [], missing: [] };
  const wrongFields = report => new Set(report.failures.filter(f => f.metric === METRIC.FACT).map(f => f.item));
  const a = wrongFields(before), b = wrongFields(after);
  for (const { id, fields, task } of suite.packet.cases) {
    if (task !== 'chart') continue;
    const missing = before.missing.includes(id) || after.missing.includes(id);
    for (const field of fields) {
      const key = `${id}.${field}`;
      const category = missing ? 'missing' : a.has(key) ? (b.has(key) ? 'bothWrong' : 'corrected')
        : (b.has(key) ? 'regressed' : 'bothCorrect');
      outcomes[category].push(key);
    }
  }
  return { blind: before, assisted: after, facts: outcomes };
}

async function main(args) {
  const hard = args[0] === '--hard';
  if (hard) args = args.slice(1);
  const options = parseArgs(args);
  if (options?.jobs !== 1) {
    console.error(USAGE);
    if (args.length !== 1 || args[0] !== '--help') process.exitCode = 2;
    return;
  }
  const suite = buildSuite(hard);
  const submissions = await collectPair(suite.packet, options);
  if (process.exitCode) return;
  const report = compare(suite, submissions);
  console.log(JSON.stringify({ mode: 'paired', order: 'AB/BA', timeout: options.timeout, ...report, submissions }, null, 2));
  if (report.blind.missing.length || report.assisted.missing.length) process.exitCode = 1;
}
if (require.main === module) main(process.argv.slice(2)).catch(() => {
  console.error('Xuanxue-Bench: 配对采集异常');
  process.exitCode = 2;
});
module.exports = { contextFor, collectPair, compare };
