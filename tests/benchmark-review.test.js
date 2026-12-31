'use strict';
const { buildSuite } = require('../scripts/benchmark/suite');
const { reviewMatrix } = require('../scripts/benchmark/matrix-review');
const { render } = require('../scripts/benchmark/matrix-report');
const { compare } = require('../scripts/benchmark/paired');

test('reviewer validates a complete accepted matrix and report renders', () => {
  const suite = buildSuite(true);
  const answers = suite.questions.map(q => JSON.parse(JSON.stringify(q.answer)));
  const make = arm => ({ version:suite.packet.version, model:'fixture', answers:answers.map(a => JSON.parse(JSON.stringify(a))) });
  const attempts = suite.packet.cases.flatMap((q,i) => (i % 2 ? ['assisted','blind'] : ['blind','assisted'])
    .map(arm => ({ id:q.id, arm, attempt:1, outcome:'received', ms:1 })));
  const row = { model:'fixture', retries:0, attempts, submissions:{blind:make('blind'),assisted:make('assisted')} };
  const initial = compare(suite, row.submissions);
  row.firstPass = initial; Object.assign(row, initial);
  const matrix = { mode:'matrix', version:suite.packet.version, order:'AB/BA', results:[row] };
  const report = reviewMatrix(matrix);
  expect(report[0]).toMatchObject({model:'fixture', received:28, calls:28, comparable:{total:48,blind:48,assisted:48}});
  expect(render(matrix)).toContain('fixture');
});
