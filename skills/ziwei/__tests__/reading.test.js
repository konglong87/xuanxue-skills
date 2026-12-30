'use strict';

const { analyze } = require('../lib/analyze');
const { reading } = require('../lib/reading');
const { chartModel, selectView } = require('../lib/visuals/model');
const { explain } = require('../lib/insight');

const birth = {
  birthDate: '1990-01-01', birthTime: '12:17', longitude: 121.47123,
  utcOffsetMinutes: 480, gender: 'male', targetYear: 2029,
};
const boundary = { ...birth, birthDate: '2024-02-07', birthTime: '23:30', longitude: 120, targetYear: 2026 };
const body = sections => sections.flatMap(s => s.paragraphs).join('\n');

test('真实主盘的三方四正与三层四化逐项可核，序列化后正文不变', () => {
  const result = analyze(birth);
  const sections = reading(result);
  const dto = result.supplement.advanced;
  const text = body(sections);
  expect(sections).toEqual(reading(JSON.parse(JSON.stringify(result))));
  for (const section of sections) {
    expect(Object.keys(section).sort()).toEqual(['paragraphs', 'title']);
    expect(section.title).toMatch(/\S/);
    expect(section.paragraphs.length).toBeGreaterThan(0);
    for (const paragraph of section.paragraphs) expect(paragraph).toMatch(/^[^\n]+[。？]$/u);
  }
  const life = dto.宫位.find(p => p.命宫);
  for (const i of life.三方四正.四正) {
    const p = dto.宫位[i];
    expect(body([sections[0]])).toContain(`${p.宫名}（${p.天干}${p.地支}）`);
  }
  const layers = sections.find(s => s.title.includes('四化')).paragraphs;
  [dto.本命四化, dto.当前大限.四化, dto.流年.四化].forEach((items, index) => {
    for (const t of items) expect(layers[index]).toContain(`${t.星曜}化${t.四化}在${t.宫名}`);
  });
  expect(text).toContain('反证');
  expect(text).not.toMatch(/undefined|null|NaN|\[object Object\]|[#*`]|1990-01-01|12:17|121\.47123|male/);
});

test('同星叠化不覆盖，年界、日界及两者同时切换的分盘各用自己的位置和虚岁', () => {
  const result = analyze(boundary);
  const sections = reading(result);
  const { advanced: dto, alternatives } = result.supplement;
  expect(body(sections)).toContain('天机这一行，图上标的是大限化禄、流年化权');
  const star = dto.流年.四化.find(t => t.星曜 === '天机');
  expect(body(sections)).toContain(`大限${dto.当前大限.宫名表[star.宫位索引]}和流年${dto.流年.宫名表[star.宫位索引]}`);
  const notes = sections.at(-1).paragraphs;
  expect(alternatives.filter(a => a.differs)).toHaveLength(3);
  for (const { calculation: c, calendar, policies: p } of alternatives) {
    const boundaryName = p.yearBoundary === 'lichun' ? '立春' : '春节';
    const paragraph = notes.find(s => s.startsWith(`${boundaryName}年界、${p.dayBoundary}换日`));
    expect(paragraph).toContain(`紫微在${c.安星.紫微宫位}`);
    expect(paragraph).toContain(`目标年虚岁${boundary.targetYear - calendar.year + 1}`);
  }
});

test('未起限不借首限，目标年早于对照盘时不倒推；末限后也不套用大限', () => {
  const early = reading(analyze({ ...boundary, targetYear: 2023 }));
  const late = reading(analyze({ ...birth, targetYear: 2200 }));
  expect(body(early)).toContain('尚未起限');
  expect(body(early)).toContain('目标年早于这张盘的排盘年');
  expect(body(late)).toContain('已超出十二大限');
  for (const sections of [early, late]) {
    expect(body(sections)).not.toMatch(/大限四化|大限命宫|大限化[禄权科忌]/);
    expect(body(sections)).toContain('流年四化');
  }
});

test('缺资料、校验失败或分盘缺失时拒绝判读', () => {
  expect(() => reading(analyze({}))).toThrow(/校验/);
  const report = JSON.parse(JSON.stringify(analyze(birth)));
  const { verification, calculation, alternatives } = report.supplement;
  for (const check of [verification, calculation.verification, alternatives[0].calculation.verification]) {
    check.status = 'failed';
    expect(() => reading(report)).toThrow(/校验/);
    check.status = 'passed';
  }
  alternatives.pop();
  expect(() => reading(report)).toThrow(/校验/);
});

test('四个主题与图页共用星曜、两拱对宫和限年解释，静态正文固定在目标年', () => {
  const result = analyze(birth);
  const dto = result.supplement.advanced;
  const frame = chartModel(result);
  const original = body(reading(result));
  for (const [i, name] of ['命宫', '夫妻宫', '官禄宫', '财帛宫'].entries()) {
    const p = dto.宫位.find(x => x.宫名 === name);
    const note = explain(selectView(frame, { branch: p.地支 }));
    const row = result.可供判读[i];
    expect(row.依据).toContain(`宫位[${p.索引}].三方四正`);
    expect(row.可供判读).toBe(note.combo + note.relations + note.layers);
    expect(row.核验).toContain('反例');
    expect(row.限制).toContain('证据不足');
    expect(original).toContain(note.combo);
    for (const j of [...p.三方四正.三方, p.三方四正.对宫]) {
      const cell = dto.宫位[j];
      expect(note.relations).toContain(`${cell.宫名}（${cell.天干}${cell.地支}）`);
      for (const star of cell.星曜.filter(s => s.类别 === '主星')) expect(note.relations).toContain(star.名称);
    }
    if (p.命宫) for (const text of Object.values(note)) expect(original).toContain(text);
  }
  expect(explain(selectView(frame, { year: 2030 })).layers).toContain('2030年');
  expect(body(reading(result))).toBe(original);
});

test('不能用通过校验的另一盘、另一年或篡改的非目标年行替换局部数据', () => {
  const source = analyze(boundary);
  const other = analyze({ ...boundary, options: { dayBoundary: '00:00' } });
  const clone = value => JSON.parse(JSON.stringify(value));
  const mixed = clone(source);
  mixed.supplement.advanced = other.supplement.advanced;
  const differentDay = clone(source);
  differentDay.supplement.alternatives[0] = differentDay.supplement.alternatives[1];
  const switched = clone(source);
  const rows = source.supplement.advanced.年运表;
  switched.supplement.advanced.流年 = rows.find(r => r.年份 === 2027).流年;
  const injected = clone(source);
  injected.supplement.advanced.年运表 = clone(rows);
  injected.supplement.advanced.年运表.at(-1).流年.宫名表.reverse();
  for (const report of [mixed, differentDay, switched, injected]) {
    expect(() => reading(report)).toThrow(/校验/);
    expect(() => chartModel(report)).toThrow(/校验/);
  }
});
