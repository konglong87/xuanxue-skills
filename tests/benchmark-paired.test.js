'use strict';
const { buildSuite } = require('../scripts/benchmark/suite');
const { buildPrompt } = require('../scripts/benchmark/collect');
const { contextFor, collectPair, compare } = require('../scripts/benchmark/paired');
const { verifiedResult } = require('../scripts/benchmark/claude-adapter');
const suite = buildSuite();
const { packet, questions } = suite;
const options = { jobs: 1, model: 'fixture' };
const submission = () => ({ version: packet.version, model: options.model,
  answers: questions.map(q => JSON.parse(JSON.stringify(q.answer))) });

test('only case-local natal records are attached; controls are byte-identical', () => {
  for (const q of packet.cases) {
    const context = contextFor(q);
    const bare = buildPrompt(packet, q);
    const enriched = buildPrompt(packet, q, context);
    if (q.task === 'evidence') {
      expect(enriched).toBe(bare);
      continue;
    }
    expect(enriched.split('\n').filter(s => !s.startsWith('题面附录')).join('\n')).toBe(bare);
    expect(JSON.stringify(context)).not.toMatch(/"(answer|changed|facts|school|id|verdict)"/);
    if (q.system === '八字') expect(Object.keys(context)).toEqual(['日主', '四柱']);
    else expect(Object.keys(context)).toEqual(['输入', '命身', '五行局', '首限']);
  }
  expect(packet.cases.slice(0, 2).map(q => contextFor(q).四柱.日.干支)).toEqual(['戊午', '己未']);
  expect(packet.cases.slice(8, 10).map(q => contextFor(q).输入.生年干)).toEqual(['癸', '壬']);
});

test('AB/BA runs serially in separate calls; a missing response never shifts the other arm', async () => {
  const seen = [];
  let active = 0;
  const run = async ({ cases }, { context }) => {
    expect(++active).toBe(1);
    expect(cases).toHaveLength(1);
    seen.push([cases[0].id, Boolean(context)]);
    await Promise.resolve();
    active--;
    return { answers: seen.length === 2 ? [] : [{ id: cases[0].id }] };
  };
  const sample = { ...packet, cases: packet.cases.slice(0, 2) };
  const result = await collectPair(sample, options, run);
  expect(seen).toEqual([['late-1', false], ['late-1', true], ['late-2', true], ['late-2', false]]);
  expect(result.blind.answers).toHaveLength(2);
  expect(result.assisted.answers).toEqual([{ id: 'late-2' }]);
  await expect(collectPair(sample, { ...options, jobs: 2 }, run)).rejects.toThrow('单并发');
});

test('distinguishes improvement, regression, agreement and missing; original denominators stay fixed', () => {
  const blind = submission(), assisted = submission();
  blind.answers[0].facts.日 = assisted.answers[0].facts.日 = '错';
  blind.answers[0].facts.时 = '错';
  assisted.answers[0].facts.月 = '错';
  assisted.answers.splice(1, 1);
  const report = compare(suite, { blind, assisted });
  expect(report.facts).toMatchObject({ corrected: ['late-1.时'], regressed: ['late-1.月'], bothWrong: ['late-1.日'] });
  expect(report.facts.bothCorrect).toHaveLength(62);
  expect(report.facts.missing).toHaveLength(5);
  expect(report.assisted.metrics.facts).toEqual({ passed: 63, total: 70 });
  expect(() => compare(suite, { blind, assisted: { ...assisted, model: 'other' } })).toThrow('标签');
});

test('optional CLI adapter fails closed on tool availability, tool use, missing events or extra turns', () => {
  const init = { type: 'system', subtype: 'init', tools: [] };
  const text = { type: 'assistant', message: { content: [{ type: 'text' }] } };
  const end = { type: 'result', subtype: 'success', is_error: false, num_turns: 1, result: '{}' };
  expect(verifiedResult([init, text, end])).toBe('{}');
  for (const events of [[text, end], [init, text], [init, end], [init, text, end, end],
    [{ ...init, tools: ['Read'] }, text, end], [init, text, { ...end, num_turns: 2 }],
    [init, { type: 'assistant', message: { content: [{ type: 'tool_use' }] } }, end]]) {
    expect(verifiedResult(events)).toBeNull();
  }
});

test('matrix runner validates adapter rows and preserves sequential model labels', async () => {
  const { readConfig, runMatrix } = require('../scripts/benchmark/matrix');
  expect(() => readConfig('/definitely/missing')).toThrow();
  expect(() => readConfig(require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'xs-matrix-')))).toThrow();
  const suite = buildSuite();
  const answer = JSON.stringify(suite.questions[0].answer);
  const adapter = require('node:path').join(require('node:os').tmpdir(), `xs-matrix-adapter-${process.pid}.js`);
  require('node:fs').writeFileSync(adapter, `process.stdin.resume();process.stdin.on('end',()=>process.stdout.write(${JSON.stringify(answer)}));`);
  try {
    const report = await runMatrix([{ label: 'fixture-a', command: process.execPath, args: [adapter] }], { hard: false, timeout: 5000 });
    expect(report.results).toHaveLength(1);
    expect(report.results[0].model).toBe('fixture-a');
    expect(report.results[0].blind.submitted).toBe(1);
    expect(report.results[0].assisted.submitted).toBe(1);
  } finally { require('node:fs').rmSync(adapter, { force: true }); }
});
