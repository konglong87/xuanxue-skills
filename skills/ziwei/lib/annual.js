'use strict';
const { ganzhiYearOf, solarToLunar } = require('../../../core/calendar');
const { termClockAt } = require('../../../core/calendar/time-context');
const { advancedChart } = require('../../../core/ziwei/advanced');
const { normalizeBirthInput } = require('../../../core/ziwei/birth-input');
const { assertInteger } = require('../../../core/ziwei/input');
const { isPlainObject } = require('../../../core/_shared/objects');

function normalizeRequest(input = {}, options) {
  if (!isPlainObject(input)) throw new TypeError('出生输入必须是普通对象');
  const { targetYear, ...birth } = input;
  if (targetYear !== undefined) assertInteger(targetYear, 1, 9999, 'targetYear');
  return { ...normalizeBirthInput(birth, options), targetYear };
}

// The clock for a default year is UTC+8, not the host zone or a guessed present residence.
function referenceYear(boundary, now) {
  if (boundary === 'lichun') return ganzhiYearOf(now);
  const clock = termClockAt(now);
  return solarToLunar({ year: clock.getFullYear(), month: clock.getMonth() + 1, day: clock.getDate() }).year;
}

function annualFor(result, explicit, now = new Date()) {
  const birthYear = result.calendar.year;
  const targetYear = explicit ?? Math.max(birthYear, referenceYear(result.policies.yearBoundary, now));
  const { 年运表, ...advanced } = advancedChart(result.calculation, { birthYear, targetYear });
  // Keep the full precomputed timeline for offline rendering without sending 120 repeated rows to the LLM.
  Object.defineProperty(advanced, '年运表', { value: 年运表 });
  return advanced;
}
function annualEvidence({ 当前大限: decade, 流年: year, 目标年, 虚岁, 大限 }) {
  const changes = layer => layer.四化.map(t => `${t.星曜}化${t.四化}在${t.宫名}`).join('、');
  const outside = 目标年 < 大限[0].起始年 ? '尚未起限' : '已超出十二大限';
  return [
    { 算出: decade ? `${decade.起始年}–${decade.结束年} 大限命宫在本命${decade.宫名}，${changes(decade)}` : outside,
      依据: '按局数和虚岁分十年大限，限宫天干查四化，不推具体交限日期。' },
    { 算出: `${目标年} ${year.天干}${year.地支}年，虚岁${虚岁}，流年命宫在本命${year.宫名}，${changes(year)}`,
      依据: '按指定年界标年，以年支安流年命宫，年干查四化。三层四化分别列示，不相互覆盖。' },
  ];
}

// One coordinate system for CLI, static reading and viewer. Only the viewer needs every year.
const changes = items => items.map(t => ({ index: t.宫位索引, name: t.星曜, change: t.四化 }));
const position = p => ({ branch: p.地支, gz: p.天干 + p.地支 });
function projectFrame(dto, { timeline = false } = {}) {
  const rows = timeline ? dto.年运表 : [{
    年份: dto.目标年, 虚岁: dto.虚岁, 大限序号: dto.当前大限?.序号 ?? null, 流年: dto.流年,
  }];
  const periods = dto.大限.map(d => ({
    decade: { ...position(d), names: d.宫名表, changes: changes(d.四化) },
    label: `${d.起始虚岁}–${d.结束虚岁} 虚岁 · ${d.宫名} · ${d.顺逆}`,
    years: [],
  }));
  const before = { label: '童限 · 尚未入大限', years: [] };
  const after = { label: '大限范围外', years: [] };
  // The same branch supplies the same names, the same stem the same marks, within THIS chart only.
  const annualNames = {}, annualChanges = {};
  for (const row of rows) {
    const outside = row.年份 < dto.大限[0].起始年 ? before : after;
    const group = row.大限序号 === null ? outside : periods[row.大限序号 - 1];
    const y = row.流年;
    annualNames[y.地支] ??= y.宫名表;
    annualChanges[y.天干] ??= changes(y.四化);
    group.years.push({ year: row.年份, age: row.虚岁, ...position(y) });
  }
  const branch = i => dto.宫位[i].地支;
  const palaces = dto.宫位.map(p => ({
    index: p.索引, name: p.宫名, ...position(p),
    allies: p.三方四正.三方.map(branch), opposite: branch(p.三方四正.对宫),
    stars: p.星曜.map(s => ({ name: s.名称, type: s.类别, light: s.亮度, change: s.四化 })),
  }));
  return {
    target: dto.目标年, life: dto.宫位.find(p => p.命宫).地支, palaces,
    changes: changes(dto.本命四化), annualNames, annualChanges,
    periods: [before, ...periods, after].filter(p => p.years.length),
  };
}

// Bundled verbatim into the local page. Dynamic names and transformations never overwrite natal values.
function selectView(model, state = {}) {
  const year = Number(state.year ?? model.target);
  const period = model.periods.find(p => p.years.some(y => y.year === year));
  if (!period) throw new Error('该年份不在年运表中');
  const row = period.years.find(y => y.year === year);
  const flow = { ...row, names: model.annualNames[row.branch], changes: model.annualChanges[row.gz[0]] };
  const decade = period.decade || null;
  const changeFor = (list, p, s) => list?.find(t => t.index === p.index && t.name === s.name)?.change || null;
  const palaces = model.palaces.map(p => ({
    ...p,
    decadeName: decade?.names[p.index],
    annualName: flow.names[p.index],
    stars: p.stars.map(s => ({
      ...s,
      marks: [s.change, changeFor(decade?.changes, p, s), changeFor(flow.changes, p, s)],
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

module.exports = { normalizeRequest, annualFor, annualEvidence, referenceYear, projectFrame, selectView };
