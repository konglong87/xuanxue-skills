'use strict';
const { execFileSync } = require('child_process');
const path = require('path');
const { baziChart } = require('../bazi');
const { birthChart } = require('../../ziwei');

// 香港天文台 2024 年月历，每月「节气」栏第一个时刻，UTC+8，精度仅到分钟。
// https://www.hko.gov.hk/en/gts/astron2024/files/2024cal02.pdf （月份 01..12）
// 列出交节前后的月柱，不从被测历表反推期望值。
const TERMS = [
  ['01-06T04:49', '甲子', '乙丑'],
  ['02-04T16:27', '乙丑', '丙寅'],
  ['03-05T10:23', '丙寅', '丁卯'],
  ['04-04T15:02', '丁卯', '戊辰'],
  ['05-05T08:10', '戊辰', '己巳'],
  ['06-05T12:10', '己巳', '庚午'],
  ['07-06T22:20', '庚午', '辛未'],
  ['08-07T08:09', '辛未', '壬申'],
  ['09-07T11:11', '壬申', '癸酉'],
  ['10-08T03:00', '癸酉', '甲戌'],
  ['11-07T06:20', '甲戌', '乙亥'],
  ['12-06T23:17', '乙亥', '丙子'],
];
const LOCATIONS = [
  [-720, -180],
  [-480, -122],
  [0, 0],
  [330, 77],
  [345, 85],
  [480, 120],
  [540, 120],
  [840, -157],
];
const BIRTH = {
  birthDate: '2024-02-04',
  birthTime: '16:30',
  utcOffsetMinutes: 480,
  longitude: 120,
  gender: 'male',
};
const TARGET = 2026;
function compareTerm([stamp, before, after], index) {
  const differences = [];
  for (const delta of [-1, 1]) {
    const year = index === 0 || (index === 1 && delta < 0) ? '癸卯' : '甲辰';
    const month = delta < 0 ? before : after;
    for (const [utcOffsetMinutes, longitude] of LOCATIONS) {
      const local = new Date(
        Date.parse(`2024-${stamp}:00+08:00`) + (utcOffsetMinutes + delta) * 60_000,
      ).toISOString();
      for (const useTrueSolar of [false, true]) {
        const chart = baziChart({
          birthDate: local.slice(0, 10),
          birthTime: local.slice(11, 19),
          utcOffsetMinutes,
          longitude,
          gender: 'male',
          targetYear: TARGET,
          options: { useTrueSolar },
        });
        const { 年, 月 } = chart.四柱结果;
        const wrongDirection = chart.起运大运.起运流派.some((s) => s.顺排 !== (year === '甲辰'));
        if (年 !== year || 月 !== month || wrongDirection) {
          differences.push({ stamp, delta, utcOffsetMinutes, useTrueSolar, 年, 月, wrongDirection });
        }
      }
    }
  }
  return differences;
}

test('香港天文台独立分钟基准：12 节 × 前后 × 8 个偏移 × 两种日时时钟', () => {
  const differences = TERMS.flatMap(compareTerm);
  expect({ mismatchCount: differences.length, examples: differences.slice(0, 2) }).toEqual({
    mismatchCount: 0,
    examples: [],
  });
}, 30_000);

test('立春秒级切换遵循内联历表；八字和紫微按立春定年时一致', () => {
  for (const [birthTime, year] of [
    ['16:27:06', '癸卯'],
    ['16:27:07', '甲辰'],
    ['16:27:08', '甲辰'],
  ]) {
    const input = { ...BIRTH, birthTime };
    const chart = baziChart({ ...input, targetYear: TARGET });
    expect(chart.四柱结果.年).toBe(year);
    const ziwei = birthChart(input, { yearBoundary: 'lichun' });
    expect(ziwei.calculation.输入).toMatchObject({ 生年干: year[0], 生年支: year[1] });
  }
});

test('年、月和两派起运不随太阳时开关改变；日、时依旧按地方参考时刻', () => {
  const input = { ...BIRTH, longitude: 75, targetYear: TARGET };
  const civil = baziChart({ ...input, options: { useTrueSolar: false } });
  const solar = baziChart(input);
  expect(solar.四柱结果.时).not.toBe(civil.四柱结果.时);
  expect(solar.四柱结果).toMatchObject({ 年: '甲辰', 月: '丙寅' });
  expect(solar.起运大运).toEqual(civil.起运大运);
  solar.起运大运.起运流派.forEach((s) => expect(s.大运[0].干支).toBe('丁卯'));
});

test('跨年时两派起运按当地出生年和民用时间加算，不借用节气表的公历年', () => {
  const input = {
    ...BIRTH,
    birthDate: '2023-12-31',
    birthTime: '20:00',
    utcOffsetMinutes: -480,
    longitude: -120,
  };
  const west = baziChart({ ...input, targetYear: TARGET });
  const east = baziChart({ ...BIRTH, birthDate: '2024-01-01', birthTime: '12:00', targetYear: TARGET });
  west.起运大运.起运流派.forEach((s, index) => {
    expect(s.出生年份).toBe(2023);
    const { 起运年, 起运月, 起运日, 起运时, 顺排 } = east.起运大运.起运流派[index];
    expect(s).toMatchObject({ 起运年, 起运月, 起运日, 起运时, 顺排 });
  });
});

test.each(['Asia/Shanghai', 'America/New_York', 'UTC'])('同一瞬间在 %s 宿主得到同一默认目标年', (TZ) => {
  const script = `const { analyze } = require('./skills/bazi/lib/analyze');
    const run = now => analyze(${JSON.stringify(BIRTH)}, { now: new Date(now) }).calculation.目标流年.年份;
    console.log(JSON.stringify(['2024-02-04T08:26:00Z','2024-02-04T08:30:00Z'].map(run)));`;
  const years = execFileSync(process.execPath, ['-e', script], {
    cwd: path.resolve(__dirname, '../../..'),
    env: { ...process.env, TZ },
    encoding: 'utf8',
  });
  expect(JSON.parse(years)).toEqual([2023, 2024]);
});
