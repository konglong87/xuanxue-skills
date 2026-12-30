'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { buildSuite } = require('./suite');
const { collectPair, compare } = require('./paired');
const { parseArgs } = require('./collect');
const USAGE = 'node scripts/benchmark/matrix.js [--hard|--pilot] --config <json> [--timeout 90000]';
const DEFAULT_TIMEOUT = 90_000;

function readConfig(file) {
  const value = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(value) || !value.length) throw new Error('config 必须是非空数组');
  const labels = new Set();
  const resolve = arg => /^\.{1,2}[/\\]/.test(arg) ? path.resolve(path.dirname(file), arg) : arg;
  return value.map(row => {
    if (typeof row?.label !== 'string' || !row.label.trim() || typeof row.command !== 'string' || !row.command.trim()
      || !Array.isArray(row.args) || row.args.some(arg => typeof arg !== 'string')) throw new Error('每个适配器需要 label、command、args');
    const label = row.label.trim();
    if (labels.has(label)) throw new Error('模型标签不可重复');
    labels.add(label);
    const command = /[/\\]/.test(row.command) ? path.resolve(path.dirname(file), row.command) : row.command;
    return { label, command, args: row.args.map(resolve) };
  });
}
function parseMatrix(args) {
  const pilot = args[0] === '--pilot';
  const hard = pilot || args[0] === '--hard';
  const values = hard ? args.slice(1) : args;
  if (values[0] !== '--config' || !values[1]?.trim() || values[1].startsWith('-')
    || !(values.length === 2 || (values.length === 4 && values[2] === '--timeout'))) throw new Error(USAGE);
  const options = parseArgs(['--model', 'matrix', '--timeout', values[3] ?? String(DEFAULT_TIMEOUT), '--', 'node']);
  if (!options) throw new Error(USAGE);
  return { hard, pilot, file: values[1], timeout: options.timeout };
}
function pilotSuite() {
  const hard = buildSuite(true);
  const pairs = hard.pairs.filter(p => p.id === 'b01');
  const evidence = hard.evidence.filter(q => q.prompt.id === 'r01');
  const questions = [...pairs[0].questions, ...evidence];
  const packet = { ...hard.packet, version: `${hard.packet.version}-pilot-b01-r01`, cases: questions.map(q => q.prompt) };
  return { pairs, evidence, questions, packet };
}
async function runMatrix(config, { hard, pilot, timeout }, collect = collectPair) {
  const suite = pilot ? pilotSuite() : buildSuite(hard);
  const results = [];
  for (const adapter of config) {
    const options = { jobs: 1, model: adapter.label, timeout, command: adapter.command, args: adapter.args };
    const submissions = await collect(suite.packet, options);
    if (process.exitCode) break;
    results.push({ model: adapter.label, timeout, ...compare(suite, submissions), submissions });
  }
  return { mode: 'matrix', version: suite.packet.version, order: 'AB/BA', results };
}
async function main(args) {
  const options = parseMatrix(args);
  const report = await runMatrix(readConfig(options.file), options);
  if (process.exitCode) return;
  console.log(JSON.stringify(report, null, 2));
  if (report.results.some(row => row.blind.missing.length || row.assisted.missing.length)) process.exitCode = 1;
}
if (require.main === module) main(process.argv.slice(2)).catch(() => {
  console.error(`Xuanxue-Bench: 配置或采集异常。${USAGE}`); process.exitCode = 2;
});
module.exports = { readConfig, parseMatrix, runMatrix };
