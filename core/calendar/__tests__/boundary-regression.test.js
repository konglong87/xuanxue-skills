const { baziChart } = require('../bazi');

const base = {
  longitude: 120,
  utcOffsetMinutes: 480,
  gender: 'male',
  targetYear: 2026,
  options: { useTrueSolar: false },
};

describe('历法边界回归', () => {
  test.each([
    ['立春前', '2020-02-03', '己亥'],
    ['立春后', '2020-02-05', '庚子'],
  ])('%s 年柱边界', (_label, birthDate, expectedYear) => {
    expect(baziChart({
      ...base,
      birthDate,
      birthTime: '12:00',
    }).四柱结果.年).toBe(expectedYear);
  });

  test.each([
    ['子夜前', '2020-01-01', '23:59', '癸卯'],
    ['子夜后', '2020-01-02', '00:01', '甲辰'],
  ])('%s 日柱边界', (_label, birthDate, birthTime, expectedDay) => {
    expect(baziChart({
      ...base,
      birthDate,
      birthTime,
      options: { useTrueSolar: false, dayBoundary: '00:00' },
    }).四柱结果.日).toBe(expectedDay);
  });
});

const { solarToLunar, lunarToSolar, flowAt, fourPillars, parseCivilDateTime } = require('..');

// 香港天文台公历与农历对照表：2023 闰二月、2025 闰六月。
// https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2023e.pdf and 2025e.pdf
const LEAP_TRANSITIONS = [
  [2023, 3, 21, 2, 30, false], [2023, 3, 22, 2, 1, true],
  [2023, 4, 19, 2, 29, true], [2023, 4, 20, 3, 1, false],
  [2025, 7, 24, 6, 30, false], [2025, 7, 25, 6, 1, true],
  [2025, 8, 22, 6, 29, true], [2025, 8, 23, 7, 1, false],
];
test.each(LEAP_TRANSITIONS)('闰月进出双向回归 %i-%i-%i', (year, month, day, lunarMonth, lunarDay, isLeap) => {
  const solar = { year, month, day };
  const lunar = { year, month: lunarMonth, day: lunarDay, isLeap };
  expect(solarToLunar(solar)).toMatchObject(lunar);
  expect(lunarToSolar(lunar)).toMatchObject(solar);
});
test.each([['2023-03-21', '2023-03-22'], ['2025-07-24', '2025-07-25']])('进入闰月不触发交节：%s → %s', (a, b) => {
  const month = date => flowAt({ date, time: '12:00' }).monthGz;
  expect(month(a)).toBe(month(b));
});
test.each([
  ['23:10', '癸亥', '癸亥', '亥'], ['23:15', '甲子', '癸亥', '子'],
  ['00:10', '癸亥', '壬戌', '子'], ['00:15', '癸亥', '癸亥', '子'],
])('闰日真太阳时跨子初与午夜：%s', (time, zi, midnight, hour) => {
  const datetime = parseCivilDateTime({ date: '2024-02-29', time });
  const chart = fourPillars({ datetime, longitude: 120, options: { utcOffsetMinutes: 480, useTrueSolar: true } });
  expect([chart.月, chart.日, chart.另一派.日, chart.时[1]]).toEqual(['丙寅', zi, midnight, hour]);
});
