'use strict';
const { EXIT, retryQuestion } = require('../scripts/benchmark/attempts');
const { classify } = require('../scripts/benchmark/ccr-adapter');
const { parseMatrix, runMatrix } = require('../scripts/benchmark/matrix');
const { collectPair } = require('../scripts/benchmark/paired');
const { buildSuite } = require('../scripts/benchmark/suite');
const enabled = { retries: 1, cancelled: () => false, sleep: async () => {} };
const config = ['--hard', '--config', 'a'];

test('retries are opt-in, bounded and per question', () => {
  expect(parseMatrix(config).retries).toBe(0);
  expect(parseMatrix([...config,'--timeout','3000','--retries','2'])).toMatchObject({ retries:2, timeout:3000 });
  for (const value of ['3','-1','1.1','1e0','', '01']) {
    expect(() => parseMatrix([...config, '--retries', value])).toThrow();
  }
  expect(() => parseMatrix([...config,'--retries','1','--retries','0'])).toThrow();
});
test.each(['timeout', 'route-transient', 'invalid-answer'])('only recoverable failures retry: %s', async error => {
  const invoke = jest.fn(async () => ({ error }));
  const sleep = jest.fn();
  const events = [];
  expect(await retryQuestion(invoke, { ...enabled, sleep, retries:2, onAttempt: e => events.push(e) })).toEqual({ error });
  expect(events.map(e=>e.attempt)).toEqual([1,2,3]);
  expect(sleep.mock.calls).toEqual([[1000],[2000]]);
  expect(invoke).toHaveBeenCalledTimes(3);
});
test('interrupt during backoff does not start a second child', async () => {
  let stop = false;
  const invoke = jest.fn(async () => ({ error:'timeout' }));
  const result = await retryQuestion(invoke, { ...enabled, sleep: () => { stop = true; }, cancelled: () => stop });
  expect(result.error).toBe('interrupted');
  expect(invoke).toHaveBeenCalledTimes(1);
});
test.each(['route','adapter-config','model-response','output-limit','spawn','exit','io','setup'])('no retry after %s', async error => {
  const invoke = jest.fn(async () => ({ error }));
  await retryQuestion(invoke, enabled);
  expect(invoke).toHaveBeenCalledTimes(1);
});
test('classify HTTP, route mismatches and rejected responses without reading error text', () => {
  const body = { model:'m', stop_reason:'end_turn', content:[{type:'text',text:'{}'}] };
  expect(classify(200,body,'m')).toBe(0);
  for (const status of [408,429,502]) expect(classify(status,null,'m')).toBe(EXIT.TRANSIENT);
  for (const status of [400,401,403,404]) expect(classify(status,null,'m')).toBe(EXIT.ROUTE);
  expect(classify(200,body,'other')).toBe(EXIT.ROUTE);
  expect(classify(200,{...body, stop_reason:'max_tokens'},'m')).toBe(EXIT.MODEL);
  expect(classify(200,{...body, content:[{type:'tool_use'}]},'m')).toBe(EXIT.MODEL);
});
test('full matrix: correct answer on retry counts only in final; valid wrong answer is never retried', async () => {
  const suite = buildSuite(true);
  const answers = new Map(suite.questions.map(q=>[q.prompt.id, q.answer]));
  let index = 0;
  const run = async ({cases:[q]}, options) => {
    const result = await retryQuestion(async () => {
      const row = JSON.parse(JSON.stringify(answers.get(q.id)));
      if (++index === 1) return { error:'invalid-answer' };
      if (index === 3) row.facts.年 = '错误';
      return { row };
    }, { ...enabled, onAttempt:options.onAttempt });
    return { answers:[result.row] };
  };
  const {results:[row]} = await runMatrix([{label:'test'}], {hard:true, timeout:1000, retries:1},
    (packet,options) => collectPair(packet,options,run));
  expect(row.attempts).toHaveLength(29);
  expect(row.firstPass.blind.metrics.facts).toEqual({passed:44,total:48});
  expect(row.firstPass.assisted.metrics.facts.passed).toBe(47);
  expect(row.firstPass.facts.missing).toHaveLength(4);
  expect(row.blind.metrics.facts.passed).toBe(48);
  expect(row.facts.regressed).toEqual(['b01-1.年']);
  expect(row.attempts.slice(0,3).map(a=>[a.arm,a.attempt,a.outcome])).toEqual([
    ['blind',1,'invalid-answer'],['blind',2,'received'],['assisted',1,'received']]);
});
