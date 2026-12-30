'use strict';
const { buildPrompt, collect, parseArgs } = require('../scripts/benchmark/collect');
const { buildSuite } = require('../scripts/benchmark/suite');
const { score } = require('../scripts/benchmark/score');
const suite = buildSuite();
const packet = { ...suite.packet, cases: suite.packet.cases.slice(0, 1) };
const q = packet.cases[0];
const config = (...args) => parseArgs(['--model', 'mock', ...args, '--', process.execPath]);
const run = (code, opts = {}) => collect(packet, { ...config(), args: ['-e', `process.stdin.resume();${code}`], ...opts });
afterEach(() => jest.restoreAllMocks());

test('serial by default; rejects invalid limits, duplicates or missing model', () => {
  expect(config().jobs).toBe(1);
  for (const args of [['--jobs', '0'], ['--jobs', '3'], ['--timeout', '1e8'], ['--model', 'dup']]) {
    expect(config(...args)).toBeNull();
  }
  expect(parseArgs(['--', 'node'])).toBeNull();
});

test('prompt contains only one public case, not the paired question or its reference', () => {
  const prompt = buildPrompt(packet, q);
  expect(JSON.parse(prompt.trim().split('\n').at(-1))).toEqual(q);
  expect(prompt).not.toContain(suite.questions[1].answer.id);
  expect(prompt).not.toContain(JSON.stringify(suite.questions[0].answer.facts));
});

test('captures a structured response from an isolated child and leaves the scoring denominator intact', async () => {
  const answer = suite.questions[0].answer;
  const data = await run(`if(require('fs').existsSync('package.json'))process.exit(3);console.log(JSON.stringify(${JSON.stringify(answer)}))`);
  expect(data.answers).toEqual([answer]);
  const result = score(suite, data);
  expect(result.missing).toHaveLength(suite.packet.cases.length - 1);
  expect(result.metrics.facts.passed).toBe(q.fields.length);
  expect(result.passed).toBe(false);
});

test.each([
  ['console.log("PRIVATE")', 'invalid-answer', {}],
  ['console.log("x".repeat(65537))', 'output-limit', {}],
  ['console.error("PRIVATE");process.exit(3)', 'exit', {}],
  ['setInterval(()=>{}, 10000)', 'timeout', { timeout: 100 }],
])('child failure stays local: %s', async (code, reason, opts) => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  expect((await run(code, opts)).answers).toEqual([]);
  expect(error.mock.calls).toEqual([[`${q.id}: ${reason}`]]);
});
