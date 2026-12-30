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

const { readConfig, parseMatrix, runMatrix } = require('../scripts/benchmark/matrix');
const { responseText } = require('../scripts/benchmark/ccr-adapter');

test('matrix uses strict timeout bounds and unique flags', () => {
  for (const args of [['--other'], ['--timeout','0'], ['--timeout','2147483648'], ['--config','b'], ['--timeout','1','--timeout','2']]) {
    expect(() => parseMatrix(['--config','a', ...args])).toThrow();
  }
  expect(parseMatrix(['--hard','--config','a','--timeout','125'])).toMatchObject({ hard:true, file:'a', timeout:125 });
});
test('matrix resolves paths beside the config and rejects duplicate labels', () => {
  const fs = require('node:fs'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'xs-matrix-'));
  const file = path.join(dir, 'config.json');
  const row = { label:' test ', command:'./node', args:['./adapter.js','--flag'] };
  try {
    for (const invalid of [[],[null],[{...row, command:' '}],[row,{...row,label:'test'}]]) {
      fs.writeFileSync(file, JSON.stringify(invalid));
      expect(() => readConfig(file)).toThrow();
    }
    fs.writeFileSync(file, JSON.stringify([row]));
    expect(readConfig(file)).toEqual([{label:'test',command:path.join(dir,'node'),args:[path.join(dir,'adapter.js'),'--flag']}]);
  } finally { fs.rmSync(dir, { recursive:true, force:true }); }
});
test('matrix serializes adapters and labels small pilots separately', async () => {
  const seen = [];
  const report = await runMatrix([{label:'a'},{label:'b'}], {pilot:true, timeout:5000}, async (p, opts) => {
    expect(opts.jobs).toBe(1);
    expect(p.cases.map(q=>q.id)).toEqual(['b01-1','b01-2','r01']);
    seen.push(opts.model);
    await Promise.resolve();
    seen.push('done');
    const empty = { model:opts.model, version:p.version, answers:[] };
    return { blind:empty, assisted:empty };
  });
  expect(report.version).toContain('pilot');
  expect(seen).toEqual(['a','done','b','done']);
  expect(report.results[1].facts.missing).toHaveLength(8);
});
test('CCR rejects mismatched routes, tools, partial or ambiguous replies', () => {
  const text = {type:'text',text:'{}'};
  const body = {model:'fixture',stop_reason:'end_turn',content:[text]};
  expect(responseText(body,'fixture')).toBe('{}');
  for (const patch of [{model:'other'},{stop_reason:'max_tokens'},{content:[text,text]},{content:[text,{type:'tool_use'}]}]) {
    expect(responseText({...body,...patch},'fixture')).toBeNull();
  }
});
