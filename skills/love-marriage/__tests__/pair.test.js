'use strict';

const { analyze, toStandardReport, REPORT_CONTRACT } = require('../lib/analyze');
const { analyze: single } = require('../../bazi/lib/analyze');
const { marriageSignals } = require('../../../core/ganzhi/domains');

const personA = Object.freeze({
  birthDate: '2000-01-01', birthTime: '23:30', longitude: 120, utcOffsetMinutes: 480, gender: 'male',
});
const personB = Object.freeze({
  ...personA, birthDate: '1997-04-21', gender: 'female', options: { dayBoundary: '00:00', useTrueSolar: false },
});
const targetYear = 2026;

test('两侧问题一次性返回，不暴露已收集资料或回退成单人', () => {
  const result = analyze({ personA: { ...personA, birthTime: null }, personB: { gender: 'female' } });
  expect(result).toMatchObject({ status: 'needs_input', mode: 'pair' });
  expect(result.missing).toEqual(['personA.birthTime', 'personB.birthDate', 'personB.birthTime',
    'personB.longitude', 'personB.utcOffsetMinutes|standardMeridian']);
  expect(result.questions.map(q => q.field)).toEqual(result.missing);
  expect(result.questions[0].question).toMatch(/^甲方/);
  expect(result.questions[1].question).toMatch(/^乙方/);
  expect(toStandardReport(result).questions).toEqual(result.questions);
  expect(JSON.stringify(result)).not.toContain(personA.birthDate);
  expect(analyze({ personB }).missing).toHaveLength(5);
  expect(analyze({ personA }).missing).toContain('personB.gender');
});

test('四组换日组合逐项与独立完整排盘交叉核验，保留双方主派顺序', () => {
  const result = analyze({ personA, personB, targetYear });
  expect(result.variants.map(v => v.id)).toEqual(['23:00/00:00', '23:00/23:00', '00:00/00:00', '00:00/23:00']);
  const charts = { personA: single({ ...personA, targetYear }), personB: single({ ...personB, targetYear }) };
  for (const variant of result.variants) {
    for (const key of Object.keys(charts)) {
      const side = variant[key];
      const chart = charts[key][side.source];
      expect(side.dayBoundary).toBe(chart.四柱结果.采用规则.dayBoundary);
      expect(side.useTrueSolar).toBe(key === 'personA');
      const { 年, 月, 日, 时 } = chart.四柱结果;
      expect(side.pillars).toEqual({ 年, 月, 日, 时 });
      expect(side.marriageSignals).toEqual(marriageSignals({ 年, 月, 日, 时 }, {
        gender: chart.input.gender, targetGanzhi: chart.目标流年.干支,
      }));
      expect(chart.目标流年).toMatchObject(side.annual);
    }
    expect(variant.compatibility.跨盘四柱[10]).toMatchObject({
      甲干支: variant.personA.pillars.日, 乙干支: variant.personB.pillars.日,
    });
  }
  expect(JSON.stringify(result)).not.toMatch(/birthDate|birthTime|longitude|utcOffsetMinutes|匹配分|匹配度|score/i);
  for (const variant of result.variants) {
    expect(variant.interaction).toMatchObject({ version: '0.5.1' });
    expect(variant.interaction.interactionThemes.map(theme => theme.id)).toEqual([
      'day-master', 'palace', 'pillars', 'ten-gods', 'elements',
    ]);
    const pillars = variant.interaction.interactionThemes.find(theme => theme.id === 'pillars');
    expect(pillars.柱位证据).toHaveLength(16);
    expect(pillars.柱位证据.map(cell => cell.依据[0].path)).toEqual(
      Array.from({ length: 16 }, (_, index) => `compatibility.跨盘四柱[${index}].甲柱`));
    const gods = variant.interaction.interactionThemes.find(theme => theme.id === 'ten-gods');
    expect(gods.十神证据).toHaveLength(8);
    expect(gods.依据.some(ref => ref.path.startsWith('compatibility.互看十神.甲看乙'))).toBe(true);
    expect(gods.依据.some(ref => ref.path.startsWith('compatibility.互看十神.乙看甲'))).toBe(true);
    expect(variant.interaction.sourceBoundary).toEqual(expect.objectContaining({
      personA: expect.any(String), personB: expect.any(String), comparison: expect.any(String),
    }));
  }
  const report = toStandardReport(result);
  expect(report.算出).toHaveLength(4);
  expect(report.边界).toEqual(expect.arrayContaining(REPORT_CONTRACT.disclaimer));
  expect(report.依据).toContain(result.variants[0].compatibility.依据);
  expect(report.可供判读.join('')).toContain('支持面');
  expect(report.可供判读.join('')).toContain('冲突面');
  expect(report.可供判读.join('')).toContain('限制');
});

test('仅一方分歧、同一性别、均无分歧和共用注入流年都支持', () => {
  const morning = { ...personB, birthTime: '10:25', gender: 'male' };
  const pair = analyze({ personA, personB: morning }, { currentYear: 2025 });
  expect(pair).toMatchObject({ targetYear: 2025, targetYearSource: 'skill-current-year' });
  expect(pair.variants.map(v => v.id)).toEqual(['23:00/00:00', '00:00/00:00']);
  expect(pair.variants[1].personB.annual.年份).toBe(2025);
  expect(analyze({ personA: morning, personB: morning, targetYear }).variants).toHaveLength(1);
});

test('防止同盘混入歧义、未声明参数和不一致的流年', () => {
  expect(() => analyze({ personA, personB, qimen: {} })).toThrow(/奇门/);
  expect(() => analyze({ personA, personB: [] })).toThrow(/personB/);
  expect(() => analyze({ personA: { ...personA, name: '私密' }, personB })).toThrow(/personA.*未声明/);
  expect(() => analyze({ personA, personB: { ...personB, targetYear: 2025 }, targetYear })).toThrow(/targetYear/);
});
