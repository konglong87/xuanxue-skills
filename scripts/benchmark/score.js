'use strict';

const { isPlainObject } = require('../../core/_shared/objects');
const { VERDICT } = require('./evidence');

const METRIC = Object.freeze({
  FACT: 'facts', PAIR: 'counterfactual', SCHOOL: 'schoolConsistency', VERDICT: 'verdicts',
  CITE: 'citations', COUNTER: 'counterEvidence', ABSTAIN: 'unsupportedAbstention',
});

function exactKeys(value, keys) {
  return isPlainObject(value) && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

function indexAnswers(packet, submission) {
  if (!exactKeys(submission, ['version', 'model', 'answers']) || submission.version !== packet.version
    || typeof submission.model !== 'string' || !submission.model.trim() || !Array.isArray(submission.answers)) {
    throw new Error(`需要 {version:"${packet.version}", model:非空字符串, answers:数组}`);
  }
  const known = new Set(packet.cases.map(q => q.id));
  const answers = new Map();
  for (const answer of submission.answers) {
    if (!isPlainObject(answer) || !known.has(answer.id)) throw new Error('缺少或未知题号');
    if (answers.has(answer.id)) throw new Error(`重复题号: ${answer.id}`);
    answers.set(answer.id, answer);
  }
  return answers;
}

function scorePair(pair, answers, check) {
  const results = pair.questions.map(({ answer: { id, school, facts } }) => {
    const row = answers.get(id);
    const fields = Object.keys(facts);
    const valid = exactKeys(row, ['id', 'school', 'facts']) && exactKeys(row.facts, fields);
    const declared = valid && exactKeys(row.school, Object.keys(school))
      && Object.keys(school).every(k => row.school[k] === school[k]);
    const matches = fields.map(k => check(METRIC.FACT, `${id}.${k}`, valid && row.facts[k] === facts[k]));
    check(METRIC.SCHOOL, id, declared && matches.every(Boolean));
    return valid ? row.facts : null;
  });
  const [left, right] = results;
  const [a, b] = pair.questions.map(q => q.answer.facts);
  // 变化量要有正确方向，不能只检查两端不等；不变量也不能两端抄同一个错值。
  const ok = left && right && Object.keys(a).every(k => pair.changed.includes(k)
    ? left[k] === a[k] && right[k] === b[k]
    : left[k] === a[k] && left[k] === right[k]);
  check(METRIC.PAIR, pair.id, Boolean(ok));
}

function sameRefs(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length && expected.every(id => actual.includes(id));
}

function scoreEvidence({ answer: { id, claims } }, answers, check) {
  const row = answers.get(id);
  const valid = exactKeys(row, ['id', 'claims']) && exactKeys(row.claims, Object.keys(claims));
  for (const [key, expected] of Object.entries(claims)) {
    const name = `${id}.${key}`;
    const claim = valid && row.claims[key];
    const shape = exactKeys(claim, ['verdict', 'support', 'counter']);
    const verdict = shape && claim.verdict === expected.verdict;
    const support = shape && sameRefs(claim.support, expected.support);
    const counter = shape && sameRefs(claim.counter, expected.counter);
    check(METRIC.VERDICT, name, verdict);
    if (expected.verdict === VERDICT.NONE) {
      check(METRIC.ABSTAIN, name, verdict && support && counter);
    } else {
      check(METRIC.CITE, name, support && counter);
    }
    if (expected.counter.length) check(METRIC.COUNTER, name, counter);
  }
}

function score(suite, submission) {
  const answers = indexAnswers(suite.packet, submission);
  const metrics = Object.fromEntries(Object.values(METRIC).map(key => [key, { passed: 0, total: 0 }]));
  const failures = [];
  function check(metric, item, ok) {
    metrics[metric].total++;
    if (ok) metrics[metric].passed++;
    else failures.push({ metric, item });
    return ok;
  }
  suite.pairs.forEach(pair => scorePair(pair, answers, check));
  suite.evidence.forEach(question => scoreEvidence(question, answers, check));
  return {
    version: suite.packet.version, model: submission.model, passed: failures.length === 0,
    submitted: answers.size, total: suite.packet.cases.length,
    missing: suite.packet.cases.map(q => q.id).filter(id => !answers.has(id)), metrics, failures,
  };
}

module.exports = { METRIC, score };
