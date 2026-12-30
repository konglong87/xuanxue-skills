'use strict';
const fs = require('node:fs');
const { buildSuite } = require('./suite');
const { collectPair, compare } = require('./paired');
const { parseArgs } = require('./collect');
const USAGE = 'node scripts/benchmark/matrix.js [--hard] --config <json> [--timeout 90000]';

function readConfig(path) {
  const value = JSON.parse(fs.readFileSync(path, 'utf8'));
  if (!Array.isArray(value) || !value.length) throw new Error('config 必须是非空数组');
  return value.map(row => {
    if (!row || typeof row.label !== 'string' || !row.label.trim() || typeof row.command !== 'string'
      || !Array.isArray(row.args) || row.args.some(arg => typeof arg !== 'string')) throw new Error('每个适配器需要 label、command、args');
    return { ...row, label: row.label.trim() };
  });
}

async function runMatrix(config, { hard, timeout }) {
  const suite = buildSuite(hard);
  const results = [];
  for (const adapter of config) {
    const options = { jobs: 1, model: adapter.label, timeout, command: adapter.command, args: adapter.args };
    const submissions = await collectPair(suite.packet, options);
    results.push({ model: adapter.label, timeout, ...compare(suite, submissions), submissions });
  }
  return { mode: 'matrix', version: suite.packet.version, order: 'AB/BA', results };
}

async function main(args) {
  const hard = args[0] === '--hard';
  if (hard) args = args.slice(1);
  const configAt = args.indexOf('--config');
  const timeoutAt = args.indexOf('--timeout');
  if (configAt < 0 || !args[configAt + 1] || (timeoutAt >= 0 && (!args[timeoutAt + 1] || args.length !== 4))) {
    console.error(USAGE); process.exitCode = 2; return;
  }
  const timeout = timeoutAt >= 0 ? Number(args[timeoutAt + 1]) : 90_000;
  if (!Number.isInteger(timeout) || timeout <= 0) throw new Error('timeout 必须是正整数');
  const report = await runMatrix(readConfig(args[configAt + 1]), { hard, timeout });
  console.log(JSON.stringify(report, null, 2));
  if (report.results.some(row => row.blind.missing.length || row.assisted.missing.length)) process.exitCode = 1;
}
if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(`Xuanxue-Bench: ${error.message}`); process.exitCode = 2;
});
module.exports = { readConfig, runMatrix };
