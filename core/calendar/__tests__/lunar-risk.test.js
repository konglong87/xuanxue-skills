'use strict';
const { solarToLunar, lunarToSolar } = require('../lunar');

const risk = { code: 'HKO_2057_LUNAR_MONTH_9', start: '2057-09-28', end: '2057-10-27' };

test('2057 月界窗口的 30 个公历日双向提示，往返仍按内联库，不能补造九月三十', () => {
  const date = new Date(`${risk.start}T00:00:00Z`);
  for (let offset = 0; offset < 30; offset++) {
    const solar = { year: 2057, month: date.getUTCMonth() + 1, day: date.getUTCDate() };
    const lunar = offset === 0 ? { year: 2057, month: 8, day: 30, isLeap: false }
      : { year: 2057, month: 9, day: offset, isLeap: false };
    expect(solarToLunar(solar)).toMatchObject({ ...lunar, lunarRisk: risk });
    expect(lunarToSolar(lunar)).toMatchObject({ ...solar, lunarRisk: risk });
    date.setUTCDate(date.getUTCDate() + 1);
  }
  expect(() => lunarToSolar({ year: 2057, month: 9, day: 30 })).toThrow();
});

test.each([[2057, 9, 27], [2057, 10, 28], [2024, 9, 28]])('窗口外 %i-%i-%i 沿用原有字段', (year, month, day) => {
  const solar = { year, month, day };
  const lunar = solarToLunar(solar);
  expect(lunar).not.toHaveProperty('lunarRisk');
  expect(lunarToSolar(lunar)).toEqual({ ...solar, date: expect.anything() });
});
