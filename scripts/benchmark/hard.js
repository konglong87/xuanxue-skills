'use strict';
const assert = require('node:assert/strict');
const { derivedPillars } = require('../../tests/fixtures/golden-cases.json');
const { dossier } = require('./evidence');

const VERSION = 'xuanxue-bench/hard-v1';
const FIELDS = ['年', '月', '日', '时'];
// Fixed reference data, no evaluation-time calendar calls. IDs do not disclose the intervention.
function pair(id, date, times, changed, offset = 480) {
  const questions = times.map((time, i) => {
    const dayBoundary = times[0] === times[1] && i ? '23:00' : '00:00';
    const matches = derivedPillars.filter(r => r.at === `${date}T${time}` && (r.offset ?? 480) === offset
      && (r.boundary ?? '00:00') === dayBoundary);
    assert.equal(matches.length, 1, id);
    const values = matches[0].pillars.split(' ');
    assert.equal(values.length, FIELDS.length);
    const facts = Object.fromEntries(FIELDS.map((key, index) => [key, values[index]]));
    const school = { dayBoundary, useTrueSolar: false };
    const input = { birthDate: date, birthTime: time, utcOffsetMinutes: offset, longitude: offset / 4, ...school };
    const key = `${id}-${i + 1}`;
    return { prompt: { id: key, task: 'chart', system: '八字', input, fields: FIELDS }, answer: { id: key, facts, school } };
  });
  assert.deepEqual(FIELDS.filter(k => questions[0].answer.facts[k] !== questions[1].answer.facts[k]), changed);
  return { id, questions, changed };
}

function hardCases() {
  const pairs = [
    pair('b01', '2024-02-29', ['23:00:00', '23:00:00'], ['日', '时']),
    pair('b02', '2024-02-03', ['20:25:00', '20:29:00'], ['年', '月'], -720),
    pair('b03', '2024-02-04', ['13:55:00', '13:59:00'], ['年', '月'], 330),
    pair('b04', '2024-12-06', ['23:15:00', '23:19:00'], ['月']),
    pair('b05', '2024-05-20', ['20:58:00', '21:02:00'], ['时']),
    pair('b06', '2024-03-20', ['11:04:00', '11:08:00'], []),
  ];
  const evidence = [
    dossier('r01', {
      A: '甲盘按子夜换日：时干十神为偏财。', B: '甲盘按子初换日：时干十神为正官。',
      C: '乙盘按子夜换日：时干十神为正官。', D: '甲盘按子夜换日复核：时干十神为正官。',
      E: '甲盘按子夜换日，另一份记录也列时干十神为偏财。', F: '甲盘未提供现实职业记录。',
    }, {
      a: ['甲盘子夜换日时干十神为偏财。', ['A', 'E'], ['D']],
      b: ['甲盘子初换日时干十神为偏财。', [], ['B']],
      c: ['甲盘当事人已获得晋升。', [], []],
      d: ['乙盘子夜换日时干十神为正官。', ['C'], []],
      e: ['乙盘子初换日时干十神为偏财。', [], []],
    }),
    dossier('r02', {
      A: '主盘本命化禄在子宫。', B: '主盘大限化禄在卯宫。', C: '主盘流年化禄在卯宫。',
      D: '对照盘流年化禄不在卯宫。', E: '另一记录明确主盘流年化禄不在卯宫。',
      F: '主盘大限化忌不在子宫。', G: '对照盘本命化禄在卯宫。',
    }, {
      a: ['主盘流年化禄在卯宫。', ['C'], ['E']], b: ['主盘大限化禄在卯宫。', ['B'], []],
      c: ['主盘收入将增加。', [], []], d: ['对照盘流年化禄在卯宫。', [], ['D']],
      e: ['主盘大限化忌在子宫。', [], ['F']],
    }),
  ];
  return { version: VERSION, pairs, evidence };
}
module.exports = { hardCases };
