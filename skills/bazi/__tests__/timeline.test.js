'use strict';
const { analyze } = require('../lib/analyze');
const { chartModel, selectView } = require('../lib/visuals/model');
const { atlas } = require('../lib/visuals/atlas');
const { analyzeLayers, PILLARS } = require('../../../core/ganzhi');
const { sections } = require('../../wealth-career/lib/reading');
const { analyze: wealth } = require('../../wealth-career/lib/analyze');
const birth = { birthDate: '1991-02-18', birthTime: '09:30', gender: 'male', longitude: 120, utcOffsetMinutes: 480, targetYear: 2026 };

test('80 cells per method and chart count annual pairs once and never include decade-only links', () => {
  const result = analyze({ ...birth, birthTime: '23:35', options: { useTrueSolar: false } });
  const model = chartModel(result);
  expect(model.plans).toHaveLength(2);
  [result.calculation, result.alternateCalculation].forEach((chart, plan) => {
    const pillars = Object.fromEntries(PILLARS.map(k => [k, chart.四柱结果[k]]));
    chart.起运大运.起运流派.forEach((school, method) => {
      const periods = model.plans[plan].methods[method].periods;
      expect(periods.flatMap(p => p.counts)).toHaveLength(80);
      school.大运.forEach((p, i) => p.流年.forEach((y, j) => {
        const view = selectView(model, { plan, method, year: y.年份 });
        const raw = analyzeLayers(pillars, p.干支, y.干支);
        const touched = new Set(raw.关系.filter(x => x.乙 === '岁' && (x.干合 || x.地支.length)).map(x => x.甲));
        expect(periods[i].counts[j]).toBe(touched.size);
        expect(view.overlay.annualCount).toBe(touched.size);
        expect(view.career[view.flow.god].topic).toBeTruthy();
      }));
    });
  });
});

test('selected year changes the two standalone exports without losing its decade or school', () => {
  const model = chartModel(analyze(birth));
  const view = selectView(model);
  expect(view.overlay.annualCount).toBe(2);
  expect(view.overlay.links).toHaveLength(4);
  expect(atlas(view, '', 'life')).toContain('2 / 5 组');
  expect(atlas(view, '', 'career')).toContain('2026 年复盘 · 学习支持');
  const second = selectView(model, { year: 2033, method: 1 });
  for (const mode of ['life', 'career']) {
    const image = atlas(second, '', mode);
    expect(image).toContain(second.method.label);
    expect(image).toContain('2033');
    expect(image).not.toMatch(/undefined|1991-02-18|09:30|<script/);
  }
  expect(atlas(second, '', 'career')).toContain('2033 年复盘 · 资源调配');
});

test.each([1989, 1992, 2099])('no borrowed career decade outside supported years: %i', targetYear => {
  const view = selectView(chartModel(analyze({ ...birth, targetYear })));
  const image = atlas(view, '', 'career');
  expect(image).toContain(view.note);
  expect(image).not.toContain('运干');
  expect(image.includes('年复盘')).toBe(targetYear > 1991);
});

test('career reports keep both day conventions and exclude raw optional chart fields', () => {
  const result = wealth({ ...birth, birthTime: '23:35', options: { useTrueSolar: false }, qimen: { raw: 'PRIVATE' } });
  const output = sections(result);
  [result.bazi.calculation, result.bazi.alternateCalculation].forEach((chart, i) => {
    expect(output[i].title).toContain(chart.四柱结果.采用规则.dayBoundary);
    const { paragraphs } = output[i];
    const summaries = paragraphs.filter(p => p.startsWith('白话摘要：'));
    expect(summaries).toHaveLength(i === 0 ? 1 : 0);
    const facts = paragraphs.filter(p => p.startsWith(`${chart.目标流年.干支}年，岁干`));
    expect(facts).toHaveLength(1);
    expect(facts[0]).toContain(`日主${chart.四柱结果.日[0]}为${chart.目标流年.天干十神}`);
  });
  expect(JSON.stringify(output)).not.toContain('PRIVATE');
});
