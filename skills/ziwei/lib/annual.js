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
module.exports = { normalizeRequest, annualFor, annualEvidence, referenceYear };
