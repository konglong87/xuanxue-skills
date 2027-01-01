'use strict';
const { runInNewContext } = require('node:vm');
const { analyze } = require('../lib/analyze');
const { chartModel, selectView } = require('../lib/visuals/model');
const { monthView, calendarIndex } = require('../lib/visuals/months');
const { longPoster } = require('../lib/visuals/long-poster');
const { poster } = require('../lib/visuals/poster');
const { flowAt } = require('../../../core/calendar');
const { shiShen } = require('../../../core/ganzhi');
const birth = { birthDate: '1997-09-13', birthTime: '23:26', longitude: 120, utcOffsetMinutes: 480,
  gender: 'male', targetYear: 2024, options: { useTrueSolar: false }, history: { checks: [
    { year: 1995, domain: 'health', assessment: 'mixed' }, { year: 1998, domain: 'career', assessment: 'counter' },
  ] } };
const offline = runInNewContext(`(${monthView.toString()})`);
let result, model, calendar;
beforeAll(() => {
  result = analyze(birth);
  model = chartModel(result);
  calendar = calendarIndex([{ years: { 2024: model.plans[0].years[2024] } }]);
});

test.each([0, 1])('every displayed day runs to the next boundary with no gaps, plan %i', plan => {
  const view = selectView(model, { plan });
  const dayBoundary = view.plan.boundary;
  for (const [i, term] of result.flowCalendar.months.entries()) {
    const { days, month } = offline(calendar, view, i);
    expect(month).toMatchObject({ term: term.term, start: term.start, end: term.end, gz: term.gz });
    expect(days[0].start).toBe(term.start);
    expect(days.at(-1).end).toBe(term.end);
    expect(days.every((d, j) => d.start < d.end && (!j || d.start === days[j - 1].end))).toBe(true);
    for (const d of [days[0], days[1], days.at(-1)]) {
      const [date, time] = d.start.split(' ');
      expect(flowAt({ date, time, dayBoundary })).toMatchObject({ dayGz: d.gz, monthGz: term.gz });
      expect(d.god).toBe(shiShen(view.plan.master[0], d.gz[0]));
    }
  }
});

test('late Zi term fragment, selected day, month and version survive standalone export without history', () => {
  const view = selectView(model);
  const snow = offline(calendar, view, 10);
  expect(snow.day.gz).toBe('乙巳');
  expect(offline(calendar, selectView(model, { plan: 1 }), 10).day.gz).toBe('甲辰');
  const pick = offline(calendar, view, 10, 4);
  const svg = runInNewContext(`(${longPoster.toString()})`)(poster(view, ''), pick, view, model.version);
  for (const value of ['height="2880"', '大雪 · 丙子月', pick.day.start, pick.day.end, `v${model.version}`]) expect(svg).toContain(value);
  expect(svg).not.toMatch(/1997-09-13|history|health|counter|<script|undefined/);
});

test('pre-birth and childhood history do not borrow an unrelated year or decade', () => {
  const earlier = selectView(model, { year: 1995 });
  expect(earlier.flow.age).toBeNull();
  expect(earlier.overlay).toBeNull();
  expect(offline(calendar, earlier)).toBeNull();
  const child = selectView(model, { year: 1998 });
  expect(child.flow).toMatchObject({ year: 1998, gz: '戊寅' });
  expect(child.period).toBeNull();
  expect(child.overlay.count).toBe(4);
});

test('identical natal pillars still support a midnight flow day and retain the inspected instant', () => {
  const single = chartModel(analyze({ ...birth, birthTime: '12:00' }));
  expect(single.plans).toHaveLength(1);
  const main = selectView(single);
  const midnight = selectView(single, { boundary: '00:00' });
  expect(midnight.plan.pillars).toBe(main.plan.pillars);
  expect(offline(calendar, main, 10).day.gz).toBe('乙巳');
  expect(offline(calendar, midnight, 10).day.gz).toBe('甲辰');
  const instant = '2024-12-10 00:00:00';
  expect(offline(calendar, main, 10, instant).day.start).toBe('2024-12-09 23:00:00');
  expect(offline(calendar, midnight, 10, instant).day.start).toBe(instant);
});
