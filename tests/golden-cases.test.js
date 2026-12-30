'use strict';

const cases = require('./fixtures/golden-cases.json');
const { parseCivilDateTime } = require('../core/calendar/civil-time');
const { solarToLunar, lunarToSolar } = require('../core/calendar/lunar');
const { jieqiTable } = require('../core/calendar/jieqi');
const { fourPillars } = require('../core/calendar/pillars');
const { chartDetails } = require('../core/ganzhi/chart');
const { analyzeStructure } = require('../core/ganzhi/structure');

const POSITIONS = ['年', '月', '日', '时'];
const UTC8 = 480;
const MINUTE_MS = 60_000;
const TERM_TOLERANCE_MS = MINUTE_MS;

function readPillars(text) {
  const [年, 月, 日, 时] = text.split(' ');
  return { 年, 月, 日, 时 };
}

function calculate({ at, boundary = '00:00', offset = UTC8 }) {
  const [date, time] = at.split('T');
  return fourPillars({
    datetime: parseCivilDateTime({ date, time }),
    options: { dayBoundary: boundary, utcOffsetMinutes: offset, useTrueSolar: false },
  });
}

function checkCalendar(date, [year, signedMonth, day]) {
  const [y, m, d] = date.split('-').map(Number);
  const solar = { year: y, month: m, day: d };
  const lunar = { year, month: Math.abs(signedMonth), day, isLeap: signedMonth < 0 };
  // Both directions start from the fixture, never from the other conversion's result.
  expect(solarToLunar(solar)).toMatchObject(lunar);
  expect(lunarToSolar(lunar)).toMatchObject(solar);
}

describe('独立历表 · 香港天文台', () => {
  test.each(cases.almanac)('$source $date 公农历双向及有记录的日干支', ({ date, lunar, day }) => {
    checkCalendar(date, lunar);
    if (day) expect(calculate({ at: `${date}T12:00` }).日).toBe(day);
  });
});

describe('独立历表 · 日本国立天文台 2024 二十四节气', () => {
  let terms;
  beforeAll(() => { terms = jieqiTable(2024); });
  test.each(cases.naojTerms)('$name $jst', ({ name, jst }) => {
    // Legacy Date carries UTC+8 wall-clock fields, not an absolute instant.
    const matches = terms.filter(term => term.名 === name);
    expect(matches).toHaveLength(1);
    const t = matches[0].时刻;
    const wall = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes(), t.getSeconds());
    const reference = Date.parse(jst) + UTC8 * MINUTE_MS;
    expect(Math.abs(wall - reference)).toBeLessThanOrEqual(TERM_TOLERANCE_MS);
  });
});

describe('独立历表加约定推导 · 不是机构发布的整盘', () => {
  test.each(cases.derivedPillars)('$label $at [第 $# 项]', row => {
    expect(calculate(row)).toMatchObject(readPillars(row.pillars));
  });
});

describe('第三方已刊案例 · 不作为独立天文真值', () => {
  test.each(cases.publishedTriples)('$source $date 仅核前三柱及农历', ({ date, ymd, lunar }) => {
    const { 年, 月, 日 } = calculate({ at: `${date}T12:00` });
    expect([年, 月, 日].join(' ')).toBe(ymd);
    checkCalendar(date, lunar);
  });

  test.each([cases.publishedChart, cases.publishedStructure])('$source 明藏十神、纳音及已列支间关系', row => {
    const expected = readPillars(row.pillars);
    if (row.at) expect(calculate(row)).toMatchObject(expected);
    checkCalendar(row.date ?? row.at.split('T')[0], row.lunar);
    if (row.candidate) expect(analyzeStructure(expected).格局.候选.map(c => c.名称)).toContain(row.candidate);
    const chart = chartDetails(expected);
    const columns = POSITIONS.map(name => chart.四柱[name]);
    expect(columns.map(c => c.天干十神)).toEqual(row.visible);
    // Published examples use different hidden-stem orders. Compare membership per column.
    columns.forEach((column, i) => {
      const hidden = column.藏干.map(item => item.干 + item.十神);
      expect(hidden.sort()).toEqual([...row.hidden[i]].sort());
    });
    expect(columns.map(c => c.纳音)).toEqual(row.nayin);
    const pairs = chart.地支关系.flatMap(p => p.关系.map(name => p.柱一 + p.柱二 + name));
    expect(pairs).toEqual(expect.arrayContaining(row.relations));
  });
});

describe('同源兼容 · 6tail/lunar-python', () => {
  test.each(cases.sixTailPillars)('$method $at', row => {
    expect(calculate(row)).toMatchObject(readPillars(row.pillars));
  });
});

describe('内部规则回归 · 不代表外部事实或唯一判法', () => {
  test.each(cases.internalStructure)('$label：$pillars', row => {
    const { 格局, 通根, 旺衰, 取用 } = analyzeStructure(readPillars(row.pillars));
    const names = 格局.候选.map(item => item.名称);
    if (row.pattern) expect(names[0]).toBe(row.pattern);
    if (row.patterns) expect(names).toEqual(row.patterns);
    if (row.clue) expect(格局.制化线索.map(line => line.split('：')[0])).toContain(row.clue);
    if (row.roots) expect(通根.map(item => item.柱 + item.干)).toEqual(row.roots);
    if (row.trend) expect(旺衰.倾向).toBe(row.trend);
    if (row.counter) expect(旺衰.反证.join('、')).toContain(row.counter);
    if (row.note) expect(旺衰.限制.join('、')).toContain(row.note);
    if ('climate' in row) expect(取用.调候.候选).toEqual([...row.climate]);
    if ('bridge' in row) expect(取用.通关.候选).toEqual([...row.bridge]);
  });
});

describe('民用钟和太阳钟边界 · 见 docs/GOLDEN-CASES.md', () => {
  const { zones, solar } = require('./fixtures/time-boundaries.json');
  const { birthTimeContext } = require('../core/calendar/time-context');
  test.each(zones)('%s %s offset=%i 核对 UTC 瞬间或拒绝跳时', (timeZone, at, utcOffsetMinutes, utc) => {
    const [date, time] = at.split('T');
    const civil = parseCivilDateTime({ date, time });
    const context = () => birthTimeContext(civil, { timeZone, utcOffsetMinutes }, false);
    if (!utc) return expect(context).toThrow(/timeZone 与出生时间/);
    const clock = context().termClock;
    const wall = Date.UTC(clock.getFullYear(), clock.getMonth(), clock.getDate(), clock.getHours(), clock.getMinutes(), clock.getSeconds());
    expect(wall - UTC8 * MINUTE_MS).toBe(Date.parse(utc));
  });
  test.each(solar)('%s 23:03 前后核对 JPL 均时差和换日方向', (date, seconds, today, tomorrow) => {
    const chart = time => fourPillars({ datetime: parseCivilDateTime({ date, time }), longitude: 120,
      options: { utcOffsetMinutes: UTC8, dayBoundary: '23:00', useTrueSolar: true } });
    const before = chart('23:03:00');
    expect(Math.abs(before.真太阳时信息.均时差 * 60 - seconds)).toBeLessThan(0.05);
    expect(before).toMatchObject({ 日: today, 另一派: { 日: today, 是否不同: false } });
    expect(chart('23:03:20')).toMatchObject({ 日: tomorrow, 另一派: { 日: today, 是否不同: true } });
  });
});
