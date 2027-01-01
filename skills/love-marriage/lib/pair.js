'use strict';

const { compatibility, PILLARS } = require('../../../core/ganzhi/compatibility');
const { marriageSignals } = require('../../../core/ganzhi/domains');
const { analyze: analyzeBazi, missingFields } = require('../../bazi/lib/analyze');
const { isPlainObject, deepFreeze } = require('../../_shared/lib/objects');
const { standardReport } = require('../../_shared/report');
const { buildInteractionReading, themeParagraphs } = require('./interaction');

const SIDES = Object.freeze({ personA: '甲方', personB: '乙方' });
const PAIR_FIELDS = Object.freeze([...Object.keys(SIDES), 'targetYear']);
const MODE = 'pair';

function isPairInput(input) {
  return Object.keys(SIDES).some(key => Object.hasOwn(input, key));
}

function pairInputs(input) {
  if (Object.keys(input).some(key => !PAIR_FIELDS.includes(key))) {
    throw new Error('双人合盘只接受 personA、personB、targetYear；奇门请单人另查');
  }
  const people = Object.keys(SIDES).map(key => {
    const person = input[key] ?? {};
    if (!isPlainObject(person)) throw new TypeError(`${key} 必须是普通对象`);
    return { key, person };
  });
  const years = [input.targetYear, ...people.map(({ person }) => person.targetYear)]
    .filter(value => value != null && !(typeof value === 'string' && !value.trim()));
  if (new Set(years).size > 1) throw new Error('双方须使用同一 targetYear，请在顶层统一指定');
  return people.map(({ key, person }) => ({ key, data: { ...person, targetYear: years[0] } }));
}

function readBazi({ key, data }, options) {
  try {
    return analyzeBazi(data, options);
  } catch (error) {
    throw new Error(`${key}：${error.message}`, { cause: error });
  }
}

function questionsFor(people, options) {
  return people.filter(({ data }) => missingFields(data).length).flatMap(person => {
    const { key } = person;
    return readBazi(person, options).questions.map(({ field, question }) => ({
      field: `${key}.${field}`, question: `${SIDES[key]}：${question}`,
    }));
  });
}

function projectPerson(chart, gender, source) {
  const { 四柱结果: raw, 目标流年: year } = chart;
  const pillars = Object.fromEntries(PILLARS.map(key => [key, raw[key]]));
  const { dayBoundary, useTrueSolar } = raw.采用规则;
  return {
    source, dayBoundary, useTrueSolar, pillars,
    ...(raw.termRisk && { termRisk: raw.termRisk }),
    warnings: raw.真太阳时信息?.临界提示 || [],
    annual: { 年份: year.年份, 干支: year.干支, 天干十神: year.天干十神 },
    marriageSignals: marriageSignals(pillars, { gender, targetGanzhi: year.干支 }),
  };
}

function snapshots(person, options) {
  const bazi = readBazi(person, options);
  const { calculation, alternateCalculation, research, input } = bazi;
  if (bazi.status !== 'ready' || research?.一致性校验?.status !== 'passed' ||
      !calculation || (calculation.四柱结果.另一派.是否不同 && !alternateCalculation)) {
    throw new Error(`${person.key}：未取得通过校验的完整命盘`);
  }
  const charts = [projectPerson(calculation, input.gender, 'calculation')];
  if (alternateCalculation) charts.push(projectPerson(alternateCalculation, input.gender, 'alternateCalculation'));
  return { charts, yearSource: input.targetYearSource, check: research.一致性校验.status };
}

function analyzePair(input, options, contract) {
  const people = pairInputs(input);
  const clock = { ...options, now: options?.now ?? new Date() };
  const questions = questionsFor(people, clock);
  if (questions.length) {
    return { status: 'needs_input', mode: MODE, missing: questions.map(q => q.field), questions };
  }
  const [a, b] = people.map(person => snapshots(person, clock));
  // The choices belong to each chart, not to a shared switch. Never patch a day pillar in place.
  const variants = a.charts.flatMap(personA => b.charts.map(personB => {
    const pairCompatibility = compatibility(personA.pillars, personB.pillars);
    return {
      id: `${personA.dayBoundary}/${personB.dayBoundary}`,
      personA,
      personB,
      compatibility: pairCompatibility,
      interaction: buildInteractionReading({
        personA,
        personB,
        compatibility: pairCompatibility,
      }),
    };
  }));
  return deepFreeze({
    status: 'ready', mode: MODE, targetYear: a.charts[0].annual.年份, targetYearSource: a.yearSource,
    variants,
    analysisContext: {
      一致性校验: { personA: a.check, personB: b.check },
      换日组合数: a.charts.length * b.charts.length,
      证据: ['各方 source 指向独立八字快照：四柱结果 → pillars，目标流年 → annual。',
        '原局与流年按 domains.marriageSignals 分盘查表，跨盘按 compatibility.依据 逐项对照。',
        '深度判读按每组变体独立生成互动主题，依据路径保留到日主、夫妻宫、16组柱位、十神互看和明五行。'],
      报告契约: contract,
    },
  });
}

function pairReport(result) {
  if (result.status === 'needs_input') {
    return standardReport({ status: result.status, missing: result.missing, questions: result.questions });
  }
  const { variants, targetYear, targetYearSource, analysisContext: context } = result;
  const warnings = variants.flatMap(v => Object.entries(SIDES).flatMap(([key, label]) =>
    v[key].warnings.map(warning => `${label}：${warning}`)));
  return standardReport({
    input: { mode: MODE, targetYear, targetYearSource }, calculated: variants,
    evidence: [
      ...context.报告契约.evidenceRules,
      ...Object.entries(SIDES).map(([key, label]) => `${label}一致性校验：${context.一致性校验[key]}。`),
      ...context.证据,
      ...Object.entries(variants[0].compatibility.依据).map(([name, rule]) => `${name}：${rule}`),
    ],
    interpretation: variants.flatMap(({ personA, personB, interaction }, index) => [
      `第${index + 1}组换日：甲方${personA.dayBoundary}，乙方${personB.dayBoundary}。`,
      ...themeParagraphs(interaction),
    ]),
    actions: ['各自写下最近一次分歧中希望对方做的一件事，交换后请对方复述，再商量下次的做法。'],
    boundaries: [...new Set(warnings), ...context.报告契约.disclaimer],
  });
}

module.exports = { MODE, isPairInput, analyzePair, pairReport };
