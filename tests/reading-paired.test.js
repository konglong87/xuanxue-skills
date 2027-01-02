'use strict';
const { buildContrastSuite } = require('../scripts/benchmark/reading-contrast');
const { runPaired } = require('../scripts/benchmark/reading-paired');
const { collectPair } = require('../scripts/benchmark/paired');
const { EVIDENCE_GUIDE } = require('../skills/_shared/evidence-guide');
const suite = buildContrastSuite();
const copy = value => JSON.parse(JSON.stringify(value));

test('AB/BA changes only the guide, with no scores or reference keys in prompts or submissions in output', async () => {
  const observations = [];
  const fake = async packet => {
    const { cases: [q], instructions } = packet;
    observations.push([q.id, instructions.evidence.endsWith(EVIDENCE_GUIDE)]);
    expect(q).toEqual(suite.packet.cases.find(c => c.id === q.id));
    return { answers: [] };
  };
  const result = await runPaired([{ label:'test' }], 100, (packet, opts) => collectPair(packet, opts, fake));
  expect(observations).toHaveLength(20);
  expect(observations.slice(0,4)).toEqual([['day-boundary',false],['day-boundary',true],['history',true],['history',false]]);
  expect(result.results[0].transitions.missing).toHaveLength(50);
  expect(JSON.stringify(result)).not.toMatch(/"answers"|"submissions"/);
});
test('reference errors, missing pairs and regressions count once per claim', async () => {
  const fixture = () => ({ model:'test', version:suite.packet.version, answers:copy(suite.evidence.map(e=>e.answer)) });
  const blind = fixture(), assisted = fixture();
  blind.answers[0].claims.a.verdict='bad';
  assisted.answers[0].claims.b.support=[];
  blind.answers[0].claims.c.verdict=assisted.answers[0].claims.c.verdict='bad';
  assisted.answers.pop();
  const { results:[{ transitions:t }] } = await runPaired([{label:'test'}],100, async () => ({blind,assisted}));
  expect(t.corrected).toEqual(['day-boundary.a']);
  expect(t.regressed).toEqual(['day-boundary.b']);
  expect(t.bothWrong).toEqual(['day-boundary.c']);
  expect(t.missing).toHaveLength(5);
  expect(t.bothCorrect).toHaveLength(42);
});
