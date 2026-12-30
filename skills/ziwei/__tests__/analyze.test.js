'use strict';

const { analyze, missingFields } = require('../lib/analyze');

describe('紫微斗数技能契约', () => {
  const input = {
    birthDate: '1990-01-01',
    birthTime: '12:00',
    longitude: 121.47,
    utcOffsetMinutes: 480,
    gender: 'male',
  };

  test('资料不足时一次性返回缺失项和问题', () => {
    const result = analyze({ birthDate: input.birthDate });
    expect(result.status).toBe('needs_input');
    expect(result.missing).toEqual([
      'birthTime', 'longitude', 'utcOffsetMinutes|standardMeridian', 'gender',
    ]);
    expect(result.questions).toHaveLength(4);
  });

  test('ready 报告包含可复用计算证据和统一安全边界', () => {
    const result = analyze(input);
    expect(result.status).toBe('ready');
    expect(result.补充 || result.supplement).toBeDefined();
    expect(result.supplement.skill).toBe('ziwei');
    expect(result.supplement.calculation.宫位).toHaveLength(12);
    expect(result.可供判读).toHaveLength(4);
    expect(result.边界.join('')).toMatch(/传统术数|收益|疾病/);
    expect(result.可供判读[0].依据).toMatch(/已排出/);
  });

  test('标准经线可以替代时区偏移', () => {
    expect(missingFields({ ...input, utcOffsetMinutes: undefined, standardMeridian: 120 }))
      .not.toContain('utcOffsetMinutes|standardMeridian');
    expect(analyze({ ...input, utcOffsetMinutes: undefined, standardMeridian: 120 }).status).toBe('ready');
  });
});

describe('紫微限年接入', () => {
  const birth = { birthDate: '2024-02-07', birthTime: '12:10', longitude: 120, utcOffsetMinutes: 480, gender: 'male' };
  test('年界不混算，补录保留目标年，CLI 不重复展开 120 个年份', () => {
    const req = { ...birth, targetYear: 2026 };
    const a = analyze(req), b = analyze(req, { yearBoundary: 'lichun' });
    expect(a.supplement.advanced).toMatchObject({ 出生年: 2023, 目标年: 2026, 虚岁: 4 });
    expect(b.supplement.advanced).toMatchObject({ 出生年: 2024, 目标年: 2026, 虚岁: 3 });
    expect(a.supplement.advanced.年运表.length).toBeGreaterThanOrEqual(120);
    expect(JSON.parse(JSON.stringify(a)).supplement.advanced).not.toHaveProperty('年运表');
    expect(analyze({ targetYear: 2026 }).输入口径.targetYear).toBe(2026);
    expect(a.算出.at(-1).算出).toContain('丙午');
    expect(() => analyze({ ...birth, targetYear: 2022 })).toThrow(/targetYear/);
    expect(() => analyze({ targetYear: '2026' })).toThrow(/targetYear/);
  });
  test('默认年份使用 UTC+8 日历的春节或立春，不取宿主公历年', () => {
    const { referenceYear } = require('../lib/annual');
    const now = new Date('2024-02-06T16:00:00Z');
    expect(referenceYear('lichun', now)).toBe(2024);
    expect(referenceYear('lunar-new-year', now)).toBe(2023);
    expect(referenceYear('lunar-new-year', new Date('2024-02-09T16:00:00Z'))).toBe(2024);
  });
});
