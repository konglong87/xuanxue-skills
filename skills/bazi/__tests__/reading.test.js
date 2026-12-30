'use strict';
const { analyze } = require('../lib/analyze');
const { reading } = require('../lib/reading');
const { chartModel, selectView } = require('../lib/visuals/model');
const birth = { birthDate: '1997-09-13', birthTime: '23:26', longitude: 120, utcOffsetMinutes: 480,
  gender: 'male', targetYear: 2026, options: { useTrueSolar: false, dayBoundary: '00:00' } };

test('late Zi blind-test regression: check each chart, not model arithmetic', () => {
  const result = analyze(birth);
  const sections = reading(result);
  for (const [i, [day, hour, god]] of [['戊午','壬子','偏财'], ['己未','甲子','正官']].entries()) {
    const chart = i ? result.alternateCalculation : result.calculation;
    expect(chart.四柱结果).toMatchObject({ 日:day, 时:hour });
    expect(chart.命盘详情.四柱.时.天干十神).toBe(god);
    expect(sections[i * 4].paragraphs.join('')).toContain(`丁丑、己酉、${day}、${hour}`);
    expect(sections[i * 4].paragraphs.join('')).toContain(`时干${hour[0]}对应${god}`);
    expect(sections[i * 4 + 1].paragraphs.join('')).toContain('反证');
  }
  expect(reading(JSON.parse(JSON.stringify(result)))).toEqual(sections);
  expect(() => reading({ ...result, alternateCalculation:null })).toThrow();
});

test.each([1995,1998,2026,2100])('separate boundaries and methods agree with displayed layer facts in %i', targetYear => {
  const data = analyze({ ...birth, targetYear });
  const model = chartModel(data);
  [data.layers, data.alternateLayers].forEach((rows,plan) => rows.forEach(({facts},method) => {
    const view = selectView(model,{ plan, method });
    expect(view.overlay).toEqual(facts);
    if (targetYear === 1995) expect(facts).toBeNull();
    else expect(facts.count).toBe(view.period ? 9 : 4);
  }));
});

test('adjacent birth-year offsets give different decade overlays for the same year', () => {
  const data = analyze({ ...birth, birthDate:'1955-02-24', birthTime:'19:15', longitude:-122.4194,
    utcOffsetMinutes:-480, targetYear:1961, options:{ useTrueSolar:true } });
  const model = chartModel(data);
  expect(selectView(model).overlay.count).toBe(4);
  expect(selectView(model,{method:1}).overlay.count).toBe(9);
  expect(data.layers[0].position).not.toBe(data.layers[1].position);
});

test('one shared rulebook explains distinct causes on page and in print without duplicating the same formation', () => {
  const { RULE } = require('../../../core/ganzhi/interpretation');
  const result = analyze({ ...birth, birthDate: '1991-02-18', birthTime: '09:30' });
  const model = chartModel(result);
  expect(Object.keys(model.guide).sort()).toEqual(Object.values(RULE).sort());
  const view = selectView(model);
  const report = reading(result).flatMap(s => s.paragraphs).join('\n');
  expect(view.overlay.signals.map(([id]) => id)).toEqual([RULE.ANNUAL, RULE.BOTH, RULE.MIXED, RULE.MULTIPLE]);
  for (const [id, evidence] of view.overlay.signals) {
    expect(report).toContain(`${id}｜${evidence}。${model.guide[id][0]}复核：${model.guide[id][1]}`);
  }
  expect(selectView(model, { year: 2027 }).overlay.signals).not.toEqual(view.overlay.signals);
  expect(report).toContain(model.questions[view.flow.god]);
});
