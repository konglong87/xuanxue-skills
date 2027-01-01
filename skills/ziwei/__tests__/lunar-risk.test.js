'use strict';
const { analyze } = require('../lib/analyze');
const { reading } = require('../lib/reading');
const { chartModel, selectView } = require('../lib/visuals/model');
const { poster } = require('../lib/visuals/poster');

const birth = { birthDate: '2057-09-28', birthTime: '12:15', longitude: 120, utcOffsetMinutes: 480,
  gender: 'male', targetYear: 2058 };
const reload = report => JSON.parse(JSON.stringify(report));

test('命中主盘：照旧排八月三十；先披露影响、提示核验，不重复四组年日界或公开出生日期', () => {
  const report = analyze(birth, { useTrueSolar: false });
  const { calendar } = report.输入口径;
  expect(calendar.trueSolar).toBeNull();
  expect(calendar.lunar).toMatchObject({ month: 8, day: 30 });
  expect(report.算出[0].算出).toContain('八月三十');
  const { lunarNotice } = report.supplement;
  expect(lunarNotice).toMatch(/主盘和全部对照盘.*香港天文台.*分歧.*仍按内联历法.*可能影响宫位.*先核验/);
  expect(report.边界.filter(s => s.includes('香港天文台'))).toEqual([lunarNotice]);
  const sections = reading(reload(report));
  expect(sections[0].paragraphs[0]).toBe(lunarNotice);
  const model = chartModel(report);
  expect(model.policy).toMatch(/主盘有历法分歧.*可能影响宫位.*先核验/);
  expect(poster(selectView(model))).toContain(model.policy);
  expect(JSON.stringify([sections, model])).not.toMatch(/2057-09-28|2057-10-27|12:15|lunarRisk/);
});

test('仅对照盘命中时不标错主盘，真太阳时临界提示与历法提示并存', () => {
  // 校正至 23:00:11 左右，主盘按子初换到 28 日，零时换日的两张对照盘仍在 27 日。
  const report = analyze({ ...birth, birthDate: '2057-10-27', birthTime: '22:44' });
  expect(report.输入口径.calendar).not.toHaveProperty('lunarRisk');
  const { lunarNotice } = report.supplement;
  expect(lunarNotice).toMatch(/00:00换日的对照盘（不含主盘）.*先核验/);
  expect(report.边界).toEqual(expect.arrayContaining([lunarNotice, expect.stringContaining('真太阳时距')]));
  const sections = reading(report);
  expect(sections[0].paragraphs[0]).toContain('时间校正有临界提示');
  expect(sections.at(-1).paragraphs[0]).toBe(lunarNotice);
  expect(chartModel(reload(report)).policy).toMatch(/临界时间待核.*仅对照盘有历法分歧/);
});

test('校正进入晚子时后只有 23 时换日受影响，导入时不能删除提示', () => {
  const report = reload(analyze({ ...birth, birthDate: '2057-09-27', birthTime: '22:45', longitude: 126 }));
  expect(report.supplement.lunarNotice).toMatch(/^23:00换日的主盘和对照盘/);
  delete report.supplement.lunarNotice;
  expect(() => reading(report)).toThrow(/校验/);
  expect(() => chartModel(report)).toThrow(/校验/);
});

test('普通盘不改变接口；未完成输入不依据民用日期先行提示', () => {
  const report = analyze({ ...birth, birthDate: '1990-01-01' }, { useTrueSolar: false });
  expect(report.supplement).not.toHaveProperty('lunarNotice');
  expect(chartModel(reload(report)).policy).toBe('春节年界 · 23 时换日 · 民用时 · 虚岁');
  const pending = analyze({ birthDate: birth.birthDate });
  expect(pending.status).toBe('needs_input');
  expect(JSON.stringify([report, reading(report), pending])).not.toMatch(/lunarRisk|香港天文台/);
});
