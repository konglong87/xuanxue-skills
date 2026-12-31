'use strict';
// Offline only: rebuild scores from accepted submissions, never from an imported success flag.
const assert = require('node:assert/strict');
const { buildSuite } = require('./suite');
const { firstPass } = require('./matrix');
const { compare } = require('./paired');
const { MAX_RETRIES, isRetryable } = require('./attempts');
const { validAnswer } = require('./collect');
const ARMS = ['blind', 'assisted'];
const SECTIONS = Object.freeze({ b01:'闰日换日', b02:'立春 · UTC−12', b03:'立春 · UTC+5:30',
  b04:'大雪换月', b05:'小满跨时辰', b06:'春分不换月', r01:'跨盘证据', r02:'分层四化' });

function auditAttempts(packet, row) {
  const { attempts, retries, submissions, model } = row;
  assert(Number.isInteger(retries) && retries >= 0 && retries <= MAX_RETRIES);
  const byArm = {};
  for (const arm of ARMS) {
    const submission = submissions[arm];
    assert.equal(submission.model, model);
    byArm[arm] = new Map(submission.answers.map(a => [a.id, a]));
  }
  let cursor = 0;
  const exceptions = [];
  for (const [i, q] of packet.cases.entries()) {
    for (const arm of i % 2 ? [...ARMS].reverse() : ARMS) {
      const outcomes = [];
      for (let n = 1; n <= retries + 1; n++) {
        const event = attempts[cursor++];
        assert(event.id === q.id && event.arm === arm && event.attempt === n);
        outcomes.push(event.outcome);
        if (!isRetryable(event.outcome)) break;
      }
      const answer = byArm[arm].get(q.id);
      assert.equal(outcomes.at(-1) === 'received', Boolean(answer));
      if (answer) assert(validAnswer(answer, q));
      if (!answer || outcomes.length > 1) exceptions.push({ id:q.id, arm, outcomes });
    }
  }
  assert.equal(cursor, attempts.length);
  return { byArm, exceptions };
}
function fieldsFor(suite, byArm, facts) {
  const outcome = new Map(Object.entries(facts).flatMap(([key, ids]) => ids.map(id => [id, key])));
  return suite.questions.flatMap(({prompt, answer}) => {
    const { id } = prompt;
    const label = SECTIONS[id.split('-')[0]];
    if (prompt.task !== 'chart') return [];
    return prompt.fields.map(field => ({ id, label, field, expected:answer.facts[field],
      blind:byArm.blind.get(id)?.facts[field] ?? null, assisted:byArm.assisted.get(id)?.facts[field] ?? null,
      outcome:outcome.get(`${id}.${field}`) }));
  });
}
function reviewModel(suite, row) {
  const { byArm, exceptions } = auditAttempts(suite.packet, row);
  const initial = compare(suite, firstPass(row.submissions, row.attempts));
  const final = compare(suite, row.submissions);
  assert.deepEqual(initial, row.firstPass);
  for (const key of [...ARMS,'facts']) assert.deepEqual(final[key], row[key]);
  const fields = fieldsFor(suite, byArm, final.facts);
  const { bothCorrect, corrected, regressed, missing } = final.facts;
  const comparable = { total:fields.length - missing.length, blind:bothCorrect.length + regressed.length,
    assisted:bothCorrect.length + corrected.length };
  const count = report => report.blind.submitted + report.assisted.submitted;
  return { model:row.model, initial, final, comparable, fields, exceptions, calls:row.attempts.length,
    slots:suite.questions.length * 2, recovered:count(final) - count(initial), received:count(final) };
}
function reviewMatrix(matrix) {
  const suite = buildSuite(true);
  assert.equal(matrix.mode, 'matrix');
  assert.equal(matrix.version, suite.packet.version);
  assert.equal(matrix.order, 'AB/BA');
  assert(matrix.results.length > 0);
  assert.equal(new Set(matrix.results.map(r=>r.model)).size, matrix.results.length);
  return matrix.results.map(row => reviewModel(suite, row));
}
module.exports = { reviewMatrix };
