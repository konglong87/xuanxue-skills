'use strict';
const { deepFreeze } = require('../../../../core/_shared/objects');
const { verifyChart } = require('../../../../core/ziwei/verify');
const { advancedChart } = require('../../../../core/ziwei/advanced');
const { DISCLAIMER_BASE } = require('../../../_shared/safety');

// Row-major coordinates of the traditional square; the four central cells are reserved.
const GRID = ['巳午未申', '辰  酉', '卯  戌', '寅丑子亥'].join('');
const changes = items => items.map(t => ({ name: t.星曜, change: t.四化 }));
const layer = entry => ({
  branch: entry.地支,
  gz: entry.天干 + entry.地支,
  names: [...entry.宫名表],
  changes: changes(entry.四化),
});

function projectPalace(p, chart) {
  const cell = GRID.indexOf(p.地支);
  const natal = chart.宫位[p.索引];
  const d = chart.大限.find(item => item.宫位索引 === p.索引);
  if (natal.地支 !== p.地支 || natal.宫名 !== p.宫名 || natal.天干 !== p.天干) {
    throw new Error('扩展宫位与主盘不同，不生成图表');
  }
  return {
    index: p.索引,
    x: cell % 4,
    y: Math.floor(cell / 4),
    name: p.宫名,
    branch: p.地支,
    gz: p.天干 + p.地支,
    allies: [...natal.关系.三方],
    opposite: natal.关系.对宫,
    ages: `${d.起始虚岁}–${d.结束虚岁}`,
    stars: p.星曜.map(s => ({ name: s.名称, type: s.类别, light: s.亮度, change: s.四化 })),
  };
}

function timeline(dto) {
  const periods = dto.大限.map(d => ({
    decade: layer(d),
    label: `${d.起始虚岁}–${d.结束虚岁} 虚岁 · ${d.宫名} · ${d.顺逆}`,
    years: [],
  }));
  const before = { label: '童限 · 尚未入大限', years: [] };
  const after = { label: '大限范围外', years: [] };
  for (const row of dto.年运表) {
    const outside = row.年份 < dto.大限[0].起始年 ? before : after;
    const group = row.大限序号 === null ? outside : periods[row.大限序号 - 1];
    group.years.push({ year: row.年份, age: row.虚岁, ...layer(row.流年) });
  }
  return [before, ...periods, after].filter(p => p.years.length);
}

// Project computed facts explicitly. Never serialize the input, calendar, other plans or report text.
function chartModel(result) {
  const { calculation: chart, advanced, verification } = result?.supplement || {};
  if (
    result?.status !== 'ready' ||
    verification?.status !== 'passed' ||
    !advanced ||
    verifyChart(chart).status !== 'passed'
  ) {
    throw new Error('未取得通过校验的完整紫微命盘，不生成图表');
  }
  // JSON reports intentionally omit the non-enumerable year table.
  const dto = advanced.年运表
    ? advanced
    : advancedChart(chart, { birthYear: advanced.出生年, targetYear: advanced.目标年 });
  const periods = timeline(dto);
  if (dto.宫位.length !== chart.宫位.length || !periods.some(p => p.years.some(y => y.year === dto.目标年))) {
    throw new Error('扩展命盘不完整，不生成图表');
  }
  const policy = chart.采用规则;
  const policyNote = [policy.yearBoundary === 'lichun' ? '立春年界' : '春节年界',
    policy.dayBoundary === '23:00' ? '23 时换日' : '零时换日', policy.useTrueSolar ? '真太阳时' : '民用时', '虚岁'];
  if (result.输入口径?.calendar?.trueSolar?.warnings?.length) policyNote.push('临界时间待核');
  if (result.supplement.alternatives?.some(p => p.differs)) policyNote.push('另有分盘');
  return deepFreeze({
    policy: policyNote.join(' · '),
    life: chart.命身.命宫,
    body: chart.命身.身宫,
    bureau: chart.五行局.name,
    changes: changes(dto.本命四化),
    palaces: dto.宫位.map(p => projectPalace(p, chart)),
    target: dto.目标年,
    periods,
    disclaimer: DISCLAIMER_BASE[0],
  });
}

// Bundled verbatim into the local page. Dynamic names and transformations never overwrite natal values.
function selectView(model, state = {}) {
  const year = Number(state.year ?? model.target);
  const period = model.periods.find(p => p.years.some(y => y.year === year));
  if (!period) throw new Error('该年份不在年运表中');
  const flow = period.years.find(y => y.year === year);
  const decade = period.decade || null;
  const changeFor = (list, name) => list?.find(t => t.name === name)?.change || null;
  const palaces = model.palaces.map(p => ({
    ...p,
    decadeName: decade?.names[p.index],
    annualName: flow.names[p.index],
    stars: p.stars.map(s => ({
      ...s,
      marks: [s.change, changeFor(decade?.changes, s.name), changeFor(flow.changes, s.name)],
    })),
  }));
  const byBranch = branch => palaces.find(p => p.branch === branch);
  const focus = byBranch(state.branch) || byBranch(model.life);
  return {
    model,
    palaces,
    focus,
    allies: focus.allies.map(byBranch),
    opposite: byBranch(focus.opposite),
    period,
    decade,
    flow,
    decadePalace: byBranch(decade?.branch),
    annualPalace: byBranch(flow.branch),
  };
}

module.exports = { chartModel, selectView };
