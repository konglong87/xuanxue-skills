'use strict';
const { spawnSync } = require('child_process');
const { baziChart, fourPillars, parseCivilDateTime } = require('../../../core/calendar');
const { birthChart } = require('../../../core/ziwei');
const { analyze } = require('../lib/analyze');

const BIRTH = Object.freeze({
  birthDate: '2024-02-04',
  birthTime: '08:30',
  longitude: 0,
  gender: 'male',
  utcOffsetMinutes: 0,
});
const COMPLETE = Object.freeze({ ...BIRTH, targetYear: 2026 });

test.each([
  { options: { useTrueSolr: false } },
  { options: { dayBoundry: '00:00' } },
  { options: { dayBoundary: null } },
  { options: { useTrueSolar: null } },
  { targetYar: 2024 },
  { birthDate: ['2024-02-04'] },
  { birthTime: ['08:30'] },
  { options: { useTrueSolar: false }, standardMeridian: 120 },
  { options: { useTrueSolar: false }, utcOffsetMinutes: 841 },
])('技能和计算内核拒绝意外输入 %j', (patch) => {
  for (const run of [analyze, baziChart]) expect(() => run({ ...COMPLETE, ...patch })).toThrow();
});

test('底层四柱入口同样拒绝选项笔误和非布尔值', () => {
  const datetime = parseCivilDateTime({ date: BIRTH.birthDate, time: BIRTH.birthTime });
  for (const options of [{ useTrueSolr: false }, { useTrueSolar: 'false' }]) {
    expect(() => fourPillars({ datetime, longitude: 0, options })).toThrow(/options/);
  }
});

test('缺资料也不忽略错误字段；合法计划可以按回传口径无损补齐', () => {
  expect(() => analyze({ options: { dayBoundry: '00:00' } })).toThrow(/options/);
  const { birthTime, ...rest } = COMPLETE;
  const researchPlan = { useTrueSolar: false, dayBoundary: '00:00' };
  const pending = analyze({ ...rest, researchPlan });
  expect(pending.input.options).toEqual(researchPlan);
  expect(analyze({ ...pending.input, birthTime }).calculation).toEqual(
    analyze({ ...COMPLETE, researchPlan }).calculation,
  );
});

test('CLI 选项拼写错误只返回结构化错误，不返回默认盘；领域技能走同一校验', () => {
  const input = { ...COMPLETE, options: { useTrueSolr: false } };
  const cli = spawnSync(process.execPath, [require.resolve('../scripts/calculate')], {
    input: JSON.stringify(input),
    encoding: 'utf8',
  });
  expect(cli.status).toBe(1);
  expect(cli.stdout).toBe('');
  expect(JSON.parse(cli.stderr)).toMatchObject({ status: 'error', error: expect.stringMatching(/options/) });
  for (const domain of ['love-marriage', 'wealth-career']) {
    expect(() => require(`../../${domain}/lib/analyze`).analyze(input)).toThrow(/options/);
  }
});

test('八字和紫微均接受日期变更线两侧等价经线，但不能丢弃 UTC+14 的日期', () => {
  const input = { ...BIRTH, birthTime: '22:30', utcOffsetMinutes: 840, standardMeridian: -150, longitude: -157 };
  expect(baziChart({ ...input, targetYear: 2026 }).四柱结果.采用规则.节气参考时间).toBe('2024-02-04T16:30:00');
  expect(birthChart(input, { yearBoundary: 'lichun' }).calendar.year).toBe(2024);
});

test.each([
  ['2024-03-10', '02:30', 'America/New_York', -300, false],
  ['2024-11-03', '01:30', 'America/New_York', -240, true],
  ['2024-11-03', '01:30', 'America/New_York', -300, true],
  ['1990-06-01', '12:00', 'Asia/Shanghai', 480, false],
  ['1990-06-01', '12:00', 'Asia/Shanghai', 540, true],
  ['2024-02-04', '14:15', 'Asia/Kathmandu', 345, true],
  ['2024-02-04', '14:15', 'Unknown/Missing', 345, false],
])('核对出生时区 %s %s %s %i', (birthDate, birthTime, timeZone, utcOffsetMinutes, valid) => {
  const input = { ...BIRTH, birthDate, birthTime, timeZone, utcOffsetMinutes };
  for (const run of [() => analyze(input), () => birthChart(input)]) {
    if (valid) expect(run().input.timeZone).toBe(timeZone);
    else expect(run).toThrow(/timeZone/);
  }
});
