'use strict';
const { shiShen, relation, nayin, wuxingOf } = require('../../../../core/ganzhi');
const { DISCLAIMER_BASE } = require('../../../_shared/safety');
const { deepFreeze } = require('../../../../core/_shared/objects');

const PILLARS = Object.freeze(['年', '月', '日', '时']);
const COLORS = Object.freeze({ 木: '#317561', 火: '#b4422c', 土: '#925e2d', 金: '#886519', 水: '#35658a' });

// Project only calculated fields. Neither the page nor the poster receives the request or the full analysis.
function projectPlan(chart) {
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
  const methods = cycles.起运流派.map((school) => {
    const periods = school.大运.map((p) => {
      for (const flow of p.流年) {
        years[flow.年份] = { ...facts(flow.干支), year: flow.年份, age: flow.虚岁 };
      }
      return {
        ...facts(p.干支),
        from: p.起始年份,
        to: p.结束年份,
        age: p.起始虚岁,
        endAge: p.结束虚岁,
        years: p.流年.map((f) => f.年份),
      };
    });
    return { label: school.折算法, direction: school.顺排 ? '顺排' : '逆排', periods };
  });
  const age = target.年份 - cycles.起运流派[0].出生年份 + 1;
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
    warnings: pillars.真太阳时信息?.临界提示 || [],
    master: stem + wuxingOf(stem),
    pillars: PILLARS.map((key) => ({ name: key + '柱', gz: pillars[key] })),
    methods,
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
  const plans = [result.calculation, result.alternateCalculation].filter(Boolean).map(projectPlan);
  return deepFreeze({
    target: result.calculation.目标流年.年份,
    plans,
    colors: COLORS,
    disclaimer: DISCLAIMER_BASE[0],
  });
}

// Shared, dependency-free selection logic for the initial SVG and the offline browser.
function selectView(model, state = {}) {
  const plan = model.plans[state.plan ?? 0];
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
    note,
    flow,
    years: period ? period.years.map((year) => plan.years[year]) : [],
    colors: model.colors,
    disclaimer: model.disclaimer,
    hasAlternate: model.plans.length > 1,
  };
}

module.exports = { chartModel, selectView };
