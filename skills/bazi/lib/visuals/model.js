'use strict';
const { explanation, structureFor } = require('../structure');
const { GUIDE, QUESTIONS } = require('../layer-guide');
const { makeProjection } = require('../layers');
const { PILLARS, shiShen, relation, ganHe, nayin, wuxingOf } = require('../../../../core/ganzhi');
const { annualCycle } = require('../../../../core/calendar');
const { flowFacts } = require('./months');
const { projectHistory } = require('../../../_shared/history-view');
const { version } = require('../../../../package.json');
const { CAREER } = require('../../../_shared/career');
const { DISCLAIMER_BASE } = require('../../../_shared/safety');
const { deepFreeze } = require('../../../../core/_shared/objects');

const HEAT = ['#edf0e9', '#d2e4d9', '#9bc6b6', '#467a6d', '#256454', '#113e36'];
const COLORS = Object.freeze({ 木: '#317561', 火: '#b4422c', 土: '#925e2d', 金: '#886519', 水: '#35658a' });

function natalFacts(details) {
  const columns = details.四柱;
  const counts = details.五行统计;
  return {
    pillars: PILLARS.map((key) => {
      const p = columns[key];
      return {
        name: key + '柱', gz: p.干支, god: p.天干十神, sound: p.纳音,
        elements: [p.天干五行, p.地支五行], polarity: [p.天干阴阳, p.地支阴阳],
        hidden: p.藏干.map(h => ({ label: `${h.干} ${h.十神}`, element: h.五行, type: h.类型 })),
      };
    }),
    distribution: Object.keys(COLORS).map(name => ({ name, visible: counts.明八字[name], hidden: counts.藏干[name] })),
    pairs: details.地支关系.map(({ 柱一: a, 柱二: b, 关系: links }) => {
      const left = columns[a], right = columns[b];
      const match = ganHe(left.天干, right.天干).成立;
      return { left: a + ' ' + left.干支, right: b + ' ' + right.干支,
        label: [...(match ? ['干合'] : []), ...links].join('、') };
    }),
    groups: [details.三合.局 || details.三合.半合, details.三会.局].filter(Boolean),
  };
}

// Project only calculated fields. Neither the page nor the poster receives the request or the full analysis.
function projectPlan(chart, history, structure = structureFor(chart)) {
  const { 四柱结果: pillars, 起运大运: cycles, 目标流年: target } = chart;
  const [stem, branch] = pillars.日;
  const facts = (gz) => ({
    gz,
    god: shiShen(stem, gz[0]),
    elements: [...gz].map(wuxingOf),
    sound: nayin(gz),
    links: relation(branch, gz[1]),
  });
  const years = {};
  const project = makeProjection(chart);
  // A year may belong to different decades under the two methods. Never cache by year alone.
  const overlays = {};
  function record(period, flow) {
    const key = `${period || ''}:${flow.干支}`;
    overlays[key] ??= project(period, flow.干支);
  }
  const methods = cycles.起运流派.map((school) => {
    const periods = school.大运.map((p) => {
      for (const flow of p.流年) {
        record(p.干支, flow);
        years[flow.年份] = { ...facts(flow.干支), year: flow.年份, age: flow.虚岁 };
      }
      return {
        ...facts(p.干支),
        from: p.起始年份,
        to: p.结束年份,
        age: p.起始虚岁,
        endAge: p.结束虚岁,
        years: p.流年.map((f) => f.年份),
        counts: p.流年.map(f => overlays[`${p.干支}:${f.干支}`].annualCount),
      };
    });
    return { label: school.折算法, direction: school.顺排 ? '顺排' : '逆排', periods };
  });
  // A new journal mark may select an edge year present in just one school.
  for (const flow of Object.values(years)) {
    if (methods.some(m => !m.periods.some(p => p.years.includes(flow.year)))) {
      record(null, { 干支: flow.gz });
    }
  }
  const born = cycles.起运流派[0].出生年份;
  for (const { year } of history) {
    // A history year can fall inside only one school. Keep a no-decade projection for the other.
    const annual = annualCycle(year, stem, branch);
    years[year] ??= { ...facts(annual.干支), year, age: year < born ? null : year - born + 1 };
    if (year >= born) record(null, annual);
  }
  const age = target.年份 - born + 1;
  if (age > 0) record(null, target);
  years[target.年份] = {
    ...facts(target.干支),
    year: target.年份,
    age: age > 0 ? age : null,
    links: target.与日支关系,
    god: target.天干十神,
  };
  return {
    boundary: pillars.采用规则.dayBoundary,
    solar: pillars.采用规则.useTrueSolar,
    warnings: [pillars.termRisk?.message, ...(pillars.真太阳时信息?.临界提示 || [])].filter(Boolean),
    master: stem + wuxingOf(stem),
    flowFacts: flowFacts(pillars.日),
    ...natalFacts(chart.命盘详情),
    notes: explanation(structure),
    methods,
    overlays,
    years,
  };
}

function chartModel(result) {
  if (
    result?.status !== 'ready' ||
    result.research?.一致性校验?.status !== 'passed' ||
    !result.calculation ||
    (result.calculation.四柱结果.另一派.是否不同 && !result.alternateCalculation)
  ) {
    throw new Error('未取得通过校验的完整命盘，不生成图表');
  }
  const history = projectHistory(result);
  const plans = [projectPlan(result.calculation, history, result.structure)];
  if (result.alternateCalculation) plans.push(projectPlan(result.alternateCalculation, history, result.alternateStructure));
  return deepFreeze({
    target: result.calculation.目标流年.年份,
    boundaries: [result.calculation.四柱结果.采用规则.dayBoundary, result.calculation.四柱结果.另一派.dayBoundary],
    plans, history, version, guide: GUIDE, questions: QUESTIONS,
    colors: COLORS, heat: HEAT, career: CAREER, careerNotice: DISCLAIMER_BASE[2],
    disclaimer: DISCLAIMER_BASE[0],
  });
}

// Shared, dependency-free selection logic for the initial SVG and the offline browser.
function selectView(model, state = {}) {
  // If both verified natal charts agree, only the flow-day boundary needs to change.
  const natal = model.plans[state.plan ?? 0];
  const plan = model.plans.length === 1 && state.boundary === model.boundaries?.[1] && state.boundary
    ? { ...natal, boundary: state.boundary } : natal;
  const method = plan.methods[state.method ?? 0];
  const flow = plan.years[state.year] || plan.years[model.target];
  const period = method.periods.find((p) => p.years.includes(flow.year)) || null;
  const note = period
    ? ''
    : !flow.age
      ? '出生前'
      : flow.year < method.periods[0].from
        ? '童限 · 尚未起运'
        : '大运范围外';
  return {
    plan,
    method,
    period,
    overlay: plan.overlays[`${period?.gz || ''}:${flow.gz}`] ?? null,
    note,
    flow,
    years: period ? period.years.map((year) => plan.years[year]) : [],
    colors: model.colors, heat: model.heat, career: model.career, careerNotice: model.careerNotice,
    question: model.questions[flow.god],
    disclaimer: model.disclaimer,
    hasAlternate: model.plans.length > 1,
  };
}

module.exports = { chartModel, selectView };
