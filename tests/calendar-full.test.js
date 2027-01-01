'use strict';
const { nextLunar, parseTable } = require('../scripts/check-hko');
const { samples } = require('../scripts/check-oracles');
const { fourPillars, flowAt, flowCalendar, parseCivilDateTime } = require('../core/calendar');
const { DIFFERENCES } = require('../core/calendar/term-risk');
const digests = require('../scripts/oracles/hko-digests.json');

test('all 200 source tables are pinned; incomplete or changed input cannot be scored', () => {
  expect(Object.keys(digests)).toHaveLength(200);
  for (let y = 1901; y <= 2100; y++) expect(digests[y]).toMatch(/^[a-f0-9]{64}$/);
  expect(() => parseTable(1901, Buffer.from('not a table'))).toThrow(/未识别/);
});
test('HKO repeated month and cross-year state are independent of the local calendar', () => {
  const leap = nextLunar({ year: 2033, month: 11, day: 30, isLeap: false }, 11, true);
  expect(leap).toEqual({ year: 2033, month: 11, day: 1, isLeap: true });
  expect(nextLunar(leap, 2, false).isLeap).toBe(true);
  expect(() => nextLunar(leap, 3, false)).toThrow(/日序/);
  expect(() => nextLunar({ ...leap, day: 29 }, 11, true)).toThrow(/月序/);
  const last = nextLunar({ ...leap, day: 29 }, 12, true);
  expect(last.isLeap).toBe(false);
  expect(nextLunar({ ...last, day: 30 }, 1, true).year).toBe(2034);
});

test('only Jie disagreements warn on either date, without moving the actual instant', () => {
  expect(DIFFERENCES).toHaveLength(6);
  for (const { term, hko, local } of DIFFERENCES) {
    for (const date of [hko, local]) {
      const flow = flowAt({ date, time: '12:00' });
      if (['大雪', '白露'].includes(term)) expect(flow.termRisk).toMatchObject({ term, hko, local });
      else expect(flow).not.toHaveProperty('termRisk');
    }
  }
  const boundary = flowCalendar(1917).months.find(m => m.term === '大雪');
  expect(boundary.termRisk.hko).toBe('1917-12-07');
  expect(boundary.start).toBe('1917-12-08 00:00:59');
  expect(flowAt({ date: '1917-12-08', time: '00:00:58' }).term).toBe('立冬');
  expect(flowAt({ date: '1917-12-08', time: '00:00:59' }).term).toBe('大雪');
});
test('risk follows the UTC+8 term clock, not the birth timezone or the local day boundary', () => {
  const read = time => fourPillars({ datetime: parseCivilDateTime({ date: '1927-09-07', time }), longitude: 0,
    options: { utcOffsetMinutes: 0, dayBoundary: '00:00', useTrueSolar: false } });
  expect(read('15:59')).not.toHaveProperty('termRisk');
  expect(read('16:00').termRisk.term).toBe('白露');
});
test('fixed external comparisons cover each month, with every birth slot and both sexes', () => {
  const rows = samples();
  expect(new Set(rows.map(r => r.date)).size).toBe(2400);
  expect(new Set(rows.map(r => r.slot + r.gender)).size).toBe(24);
});

test('standalone month renderer receives the warning on both sides, and clears it on a different month', () => {
  const { runInNewContext } = require('node:vm');
  const { monthView, calendarIndex, renderMonths, flowFacts } = require('../skills/bazi/lib/visuals/months');
  const render = runInNewContext(`(${renderMonths})`, { Option: class {} });
  const flow = { year: 1917, age: 1 };
  const plan = { years: { 1917: flow }, pillars: [{}, {}, { gz: '甲申' }], master: '甲木',
    boundary: '23:00', flowFacts: flowFacts('甲申') };
  const view = { flow, plan };
  const calendar = calendarIndex([plan]);
  const elements = {};
  const node = () => ({ replaceChildren() {}, setAttribute() {}, append() {} });
  const el = key => elements[key] ??= node();
  for (const index of [9, 10, 11]) {
    const selected = monthView(calendar, view, index);
    render(selected, view, el, node, () => {});
    expect(el('monthFacts').textContent.includes('大雪交节日期存在分歧')).toBe(index !== 11);
  }
});
