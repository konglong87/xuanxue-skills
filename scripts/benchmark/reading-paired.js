'use strict';
const { buildContrastSuite } = require('./reading-contrast');
const { collectPair } = require('./paired');
const { scoreReading } = require('./reading');
const { parseMatrix, readConfig } = require('./matrix');
const { EVIDENCE_GUIDE } = require('../../skills/_shared/evidence-guide');

function transitions(suite, before, after) {
  const index = report => new Map(report.failures.map(f => [f.item, f.reason]));
  const a = index(before), b = index(after);
  const counts = { corrected: [], regressed: [], bothCorrect: [], bothWrong: [], missing: [] };
  for (const { id, statements } of suite.packet.cases) {
    for (const key of Object.keys(statements)) {
      const item = `${id}.${key}`;
      const status = a.get(item) === 'missing' || b.get(item) === 'missing' ? 'missing'
        : a.has(item) ? (b.has(item) ? 'bothWrong' : 'corrected') : (b.has(item) ? 'regressed' : 'bothCorrect');
      counts[status].push(item);
    }
  }
  return counts;
}

async function runPaired(config, timeout, run = collectPair) {
  const suite = buildContrastSuite();
  const { packet } = suite;
  const assistedInstructions = { ...packet.instructions, evidence: packet.instructions.evidence + EVIDENCE_GUIDE };
  const results = [];
  for (const { label, command, args } of config) {
    const attempts = [];
    const onAttempt = event => {
      attempts.push(event);
      console.error(`[reading] ${label} ${event.id} ${event.arm} ${event.outcome}`);
    };
    const answers = await run(packet, { model: label, command, args, timeout, jobs: 1, retries: 0, assistedInstructions, onAttempt });
    if (process.exitCode) break;
    const before = scoreReading(suite, answers.blind), after = scoreReading(suite, answers.assisted);
    results.push({ label, attempts, before, after, transitions: transitions(suite, before, after) });
  }
  return { version: packet.version, order: 'AB/BA', timeout, guide: EVIDENCE_GUIDE, results };
}
async function main(args) {
  const options = parseMatrix(args);
  if (options.hard || options.retries) throw new Error('固定对照题包，不支持重试');
  const report = await runPaired(readConfig(options.file), options.timeout);
  if (process.exitCode) return;
  console.log(JSON.stringify(report, null, 2));
  if (report.results.some(r => r.transitions.missing.length)) process.exitCode = 1;
}
if (require.main === module) main(process.argv.slice(2)).catch(() => {
  console.error('判读配对采集失败：node scripts/benchmark/reading-paired.js --config adapters.json [--timeout 90000]');
  process.exitCode = 2;
});
module.exports = { runPaired, transitions };
