'use strict';
const { birthChart } = require('..');

const birth = { gender: 'female', utcOffsetMinutes: 480, longitude: 120 };

test.each([
  // 民用日期、时间、经度（null 表示不校正）、零时换日、子初换日、命中风险的换算日
  ['2057-09-27', '22:59:59', null, '2057-09-27', '2057-09-27', null],
  ['2057-09-27', '23:00', null, '2057-09-27', '2057-09-28', '2057-09-28'],
  ['2057-10-27', '23:00', null, '2057-10-27', '2057-10-28', '2057-10-27'],
  ['2057-09-28', '00:05', 75, '2057-09-27', '2057-09-27', null],
  ['2057-10-28', '00:05', 75, '2057-10-27', '2057-10-27', '2057-10-27'],
  ['2057-10-27', '23:50', 135, '2057-10-28', '2057-10-28', null],
  // 真太阳时退至前一天 23 点多，子初换日又回到民用日期。
  ['2057-09-28', '00:05', 110, '2057-09-27', '2057-09-28', '2057-09-28'],
])('%s %s 经度 %s：四盘按各自的实际换算日标记', (birthDate, birthTime, longitude, midnight, zi, affected) => {
  const main = birthChart({ ...birth, birthDate, birthTime, longitude: longitude ?? birth.longitude },
    { useTrueSolar: longitude !== null });
  for (const { calendar, policies } of [main, ...main.alternatives]) {
    const expected = policies.dayBoundary === '23:00' ? zi : midnight;
    expect(calendar.lunarDateReference).toBe(expected);
    expect(calendar.lunar).not.toHaveProperty('lunarRisk');
    if (expected === affected) expect(calendar.lunarRisk.advice).toMatch(/可能影响宫位.*先核验/);
    else expect(calendar).not.toHaveProperty('lunarRisk');
  }
});
