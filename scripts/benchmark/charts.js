'use strict';

const assert = require('node:assert/strict');
const { calendar, ganzhi, ziwei } = require('../../core');
const { DAY_BOUNDARIES } = require('../../core/calendar/bazi-input');
const { YEAR_BOUNDARIES } = require('../../core/ziwei/policy');

const [ZI, MIDNIGHT] = DAY_BOUNDARIES;
const [LUNAR_NEW_YEAR, LICHUN] = YEAR_BOUNDARIES;
const CLOCK = { longitude: 120, utcOffsetMinutes: 480, useTrueSolar: false, dayBoundary: MIDNIGHT };

function pillars({ birthDate, birthTime, longitude, ...options }) {
  const datetime = calendar.parseCivilDateTime({ date: birthDate, time: birthTime });
  const { 年, 月, 日, 时 } = calendar.fourPillars({ datetime, longitude, options });
  return { 年, 月, 日, 时, 时干十神: ganzhi.shiShen(日[0], 时[0]) };
}

function palaces({ dayBoundary, yearBoundary, useTrueSolar, ...birth }) {
  const { calculation: chart } = ziwei.birthChart(birth, { dayBoundary, yearBoundary, useTrueSolar });
  return {
    生年: chart.输入.生年干 + chart.输入.生年支,
    命宫地支: chart.命身.命宫, 身宫地支: chart.命身.身宫,
    五行局: chart.五行局.name, 首限顺逆: chart.大限[0].顺逆,
  };
}

const BAZI = { system: '八字', compute: pillars, policies: ['dayBoundary', 'useTrueSolar'] };
const ZIWEI = { system: '紫微', compute: palaces, policies: [...BAZI.policies, 'yearBoundary'] };

// 单变量干预。changed 独立固定，避免核心回归后把“两个都没变”自动当正确。
function pair(id, { system, compute, policies }, birth, variable, value, changed) {
  const base = { ...CLOCK, ...birth };
  const variant = { ...base, [variable]: value };
  assert(Object.hasOwn(base, variable), id);
  assert.notEqual(base[variable], value, id);
  const questions = [base, variant].map((input, index) => {
    const facts = compute(input);
    const fields = Object.keys(facts);
    const school = Object.fromEntries(policies.map(k => [k, input[k]]));
    const key = `${id}-${index + 1}`;
    return {
      prompt: { id: key, task: 'chart', system, input, fields },
      answer: { id: key, school, facts },
    };
  });
  const [left, right] = questions.map(q => q.answer);
  const actual = Object.keys(left.facts).filter(k => left.facts[k] !== right.facts[k]);
  assert.deepEqual(actual, changed, `${id}: 干预效果变化，请复核口径与题库版本`);
  return { id, questions, changed };
}

function chartPairs() {
  const yearInput = { birthTime: '15:46', gender: 'female', yearBoundary: LUNAR_NEW_YEAR };
  const yearEffects = ['生年', '五行局', '首限顺逆'];
  return [
    pair('late', BAZI, { birthDate: '1997-09-13', birthTime: '23:26' },
      'dayBoundary', ZI, ['日', '时', '时干十神']),
    pair('noon', BAZI, { birthDate: '2003-05-19', birthTime: '13:20' }, 'dayBoundary', ZI, []),
    pair('term', BAZI, { birthDate: '2024-02-04', birthTime: '16:13' }, 'birthTime', '16:42', ['年', '月']),
    pair('solar', BAZI, { birthDate: '2012-11-18', birthTime: '09:22', longitude: 104 },
      'useTrueSolar', true, ['时', '时干十神']),
    pair('winter', ZIWEI, { ...yearInput, birthDate: '2023-01-27' }, 'yearBoundary', LICHUN, yearEffects),
    pair('feb', ZIWEI, { ...yearInput, birthDate: '2024-02-07' }, 'yearBoundary', LICHUN, yearEffects),
    pair('april', ZIWEI, { ...yearInput, birthDate: '2025-04-20' }, 'yearBoundary', LICHUN, []),
  ];
}

module.exports = { chartPairs };
