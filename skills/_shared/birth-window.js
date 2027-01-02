'use strict';
const debug = require('node:util').debuglog('xuanxue');
const { isDeepStrictEqual } = require('node:util');
const { isPlainObject, deepFreeze } = require('./lib/objects');
const { normalizeBirthInput, BIRTH_YEAR_RANGE } = require('../../core/ziwei/birth-input');
const { birthChart } = require('../../core/ziwei');
const { birthTimeContext } = require('../../core/calendar/time-context');
const { pillarsForTime } = require('../../core/calendar/pillars');
const { splitWindow } = require('../../core/calendar/birth-window');
const { parseCivilDateTime, addDateTimeDays, dateTimeValueOf, civilFromMillis, MS_PER_SECOND } = require('../../core/calendar/civil-time');
const FIELDS = Object.freeze(['年柱', '月柱', '日柱', '时柱', '紫微年', '农历', '命宫', '身宫', '五行局']);
const NOTES = Object.freeze([
  '按出生地钟表时间分段，含起点、不含终点。切换精确到输入的整秒，不代表出生记录或天文数据有秒级精度。',
  '候选只比较所列字段。即使四柱相同，起运时间也可能不同。区间长短不是概率，不能据此认定出生时刻。',
  '先核对出生记录、当时的时区及是否跨日。确定时刻后再单独排完整盘，不合并不同候选的结论。',
]);
function normalizeWindow(value) {
  if (!isPlainObject(value) || Object.hasOwn(value, 'birthTime')) throw new Error('请只提供 birthTimeRange，不同时提供 birthTime');
  const { birthTimeRange: range, ...birth } = value;
  if (!isPlainObject(range) || Object.keys(range).some(k => !['start', 'end', 'nextDay'].includes(k)) ||
      typeof range.start !== 'string' || typeof range.end !== 'string' ||
      (Object.hasOwn(range, 'nextDay') && typeof range.nextDay !== 'boolean')) throw new Error('birthTimeRange 需要 start、end 和可选布尔值 nextDay');
  const { input, policies, missing } = normalizeBirthInput({ ...birth, birthTime: range.start });
  if (missing.length) throw new Error(`缺少出生资料：${missing.join('、')}`);
  const clock = time => parseCivilDateTime({ date: input.birthDate, time });
  const start = clock(range.start), end = addDateTimeDays(clock(range.end), range.nextDay ? 1 : 0);
  if (civilFromMillis(dateTimeValueOf(end) - MS_PER_SECOND).getFullYear() > BIRTH_YEAR_RANGE[1]) throw new Error('区间超出紫微支持年份');
  return { input, policies, start, end };
}
function project(pillars, ziwei) {
  const { calculation, calendar } = ziwei;
  const { lunar } = calendar;
  const fields = {
    年柱: pillars.年, 月柱: pillars.月, 日柱: pillars.日, 时柱: pillars.时, 紫微年: String(calendar.year),
    农历: `${lunar.isLeap ? '闰' : ''}${lunar.month} 月 ${lunar.day} 日`,
    命宫: calculation.命身.命宫, 身宫: calculation.命身.身宫, 五行局: calculation.五行局.name,
  };
  const warnings = [pillars.termRisk?.message, calendar.lunarRisk?.message].filter(Boolean);
  return { fields, warnings };
}
function at(civil, input, policies) {
  const clocks = birthTimeContext(civil, input, policies.useTrueSolar);
  const pillars = pillarsForTime(clocks, policies.dayBoundary);
  const [birthDate, birthTime] = civil.toString().split('T');
  const main = birthChart({ ...input, birthDate, birthTime, options: policies });
  const alternate = main.alternatives.find(v => v.policies.yearBoundary === policies.yearBoundary);
  const primary = project(pillars, main);
  const other = project({ ...pillars.另一派, termRisk: pillars.termRisk }, alternate);
  const different = FIELDS.filter(k => primary.fields[k] !== other.fields[k]);
  return { ...primary, ...(different.length && { alternative: { ...other, dayBoundary: alternate.policies.dayBoundary, different } }) };
}
function compareWindow(value) {
  const { input, policies, start, end } = normalizeWindow(value);
  const cuts = splitWindow(start, end, input, policies.useTrueSolar);
  debug('birth-window: %d intervals solar=%s', cuts.length - 1, policies.useTrueSolar);
  const label = time => `${time.toString().slice(0, 10) === input.birthDate ? '' : '次日 '}${time.toString().slice(11)}`;
  const candidates = [];
  let previous;
  for (let i = 0; i < cuts.length - 1; i++) {
    const point = at(cuts[i], input, policies);
    const until = label(cuts[i + 1]);
    if (isDeepStrictEqual(point, previous)) candidates.at(-1).end = until;
    else {
      const changed = previous ? FIELDS.filter(k => point.fields[k] !== previous.fields[k]) : [];
      candidates.push({ start: label(cuts[i]), end: until, ...point, changed });
    }
    previous = point;
  }
  const varies = FIELDS.filter(k => candidates.some(c => c.fields[k] !== candidates[0].fields[k]));
  debug('birth-window: %d candidates with %d varying fields', candidates.length, varies.length);
  return deepFreeze({ status: 'ready', policies, candidates, varies, stable: FIELDS.filter(k => !varies.includes(k)), notes: NOTES });
}
module.exports = { compareWindow, FIELDS };
