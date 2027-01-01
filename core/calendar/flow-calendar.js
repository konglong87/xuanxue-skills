'use strict';

const { monthRisk } = require('./term-risk');
const { JIAZI } = require('../ganzhi/constants');
const { DEFAULT_OPTIONS, validateOptions } = require('./bazi-input');
const { dateTimeValueOf, parseCivilDateTime } = require('./civil-time');
const { civilJieList, JIE12 } = require('./jieqi');
const { dayPillar, pillarsForTerm, yearMonthPillars } = require('./pillars');

// 历法库在 1582 年切换历法；完整节年还须能用四位数表示次年立春。
const MIN_FLOW_YEAR = 1583;
const MAX_FLOW_YEAR = 9998;
const DAY_MS = 86_400_000;
const LICHUN = JIE12[0];

function supportsFlowYear(year) {
  return Number.isInteger(year) && year >= MIN_FLOW_YEAR && year <= MAX_FLOW_YEAR;
}

function assertFlowYear(year) {
  if (!supportsFlowYear(year)) {
    throw new RangeError(`year 须为 ${MIN_FLOW_YEAR}~${MAX_FLOW_YEAR} 的整数，收到：${year}`);
  }
}

function flowTerms(year) {
  const current = civilJieList(year);
  const next = civilJieList(year + 1);
  const start = current.findIndex(item => item.名 === LICHUN);
  const end = next.findIndex(item => item.名 === LICHUN);
  const terms = current.slice(start).concat(next.slice(0, end + 1));
  if (start < 0 || end < 0 || terms.length !== JIE12.length + 1
    || JIE12.some((name, index) => terms[index].名 !== name)) {
    throw new Error(`${year} 年立春至次年立春的节月历表不完整`);
  }
  return terms;
}

// CivilDateTime 的毫秒值承载墙钟字段。先分别截到公历日，不能直接取两个交节时刻的整日差。
function civilDay(clock) {
  return Math.floor(dateTimeValueOf(clock) / DAY_MS);
}

// 固定 UTC+8，节月左闭右开。每年只取一次基准日柱，其余按公历日差推进六十甲子。
function flowCalendar(year) {
  assertFlowYear(year);
  const terms = flowTerms(year);
  const anchor = terms[0].时刻;
  const anchorDay = civilDay(anchor);
  const anchorIndex = JIAZI.indexOf(dayPillar(anchor));
  const stamps = terms.map(item => item.时刻.toString().replace('T', ' '));
  const months = terms.slice(0, -1).map(({ 名: term, 时刻 }, index) => ({
    term,
    ...monthRisk(stamps[index].slice(0, 10)),
    start: stamps[index],
    end: stamps[index + 1],
    gz: pillarsForTerm(year, term).月,
    firstDay: JIAZI[(anchorIndex + civilDay(时刻) - anchorDay) % JIAZI.length],
  }));
  return { year, months };
}

// date=YYYY-MM-DD、time=HH:mm[:ss] 均为固定 UTC+8 民用钟，不作真太阳时或夏令时校正。
// 立春定年，交节瞬间定月；日界只影响 dayGz，不移动交节时刻。
function flowAt({ date, time, dayBoundary = DEFAULT_OPTIONS.dayBoundary } = {}) {
  validateOptions({ dayBoundary });
  const clock = parseCivilDateTime({ date, time });
  if (clock.getFullYear() < MIN_FLOW_YEAR) throw new RangeError(`date 不能早于 ${MIN_FLOW_YEAR} 年立春`);
  const { year, term, 年: yearGz, 月: monthGz } = yearMonthPillars(clock);
  assertFlowYear(year);
  return { ...monthRisk(date), year, yearGz, monthGz, dayGz: dayPillar(clock, dayBoundary), term, dayBoundary };
}

module.exports = { flowCalendar, flowAt, supportsFlowYear };
