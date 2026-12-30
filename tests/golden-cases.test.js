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
