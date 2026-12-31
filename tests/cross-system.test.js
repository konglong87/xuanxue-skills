'use strict';

const {
  ASSESSMENTS,
  DOMAINS,
  MAX_CHECKS,
  YEAR_RANGE,
  historySection,
  normalizeHistory,
} = require('../skills/_shared/history-check');
const {
  STATUS,
  crossSystemAudit,
  policyOf,
} = require('../skills/_shared/cross-system');

function readyResults(overrides = {}) {
  const bazi = {
    status: 'ready',
    input: { targetYear: 2026 },
    calculation: {
      四柱结果: {
        采用规则: { dayBoundary: 'zi-hour', useTrueSolar: true },
      },
      目标流年: { 干支: '丙午' },
    },
  };
  const ziwei = {
    status: 'ready',
    输入口径: {
      targetYear: 2026,
      policies: { dayBoundary: 'zi-hour', useTrueSolar: true },
    },
    算出: [{ 算出: '2026年丙午', 依据: '紫微年度宫位与四化' }],
  };
  return {
    bazi: { ...bazi, ...overrides.bazi },
    ziwei: { ...ziwei, ...overrides.ziwei },
  };
}

describe('history-check 严格校验', () => {
  test('规范化合法历史记录并冻结结果', () => {
    const history = normalizeHistory({
      checks: [
        { year: 2020, domain: 'career', assessment: 'support' },
        { year: 2021, domain: 'relationship', assessment: 'mixed' },
      ],
    });

    expect(history).toEqual({
      version: 1,
      checks: [
        { year: 2020, domain: 'career', assessment: 'support' },
        { year: 2021, domain: 'relationship', assessment: 'mixed' },
      ],
    });
    expect(Object.isFrozen(history)).toBe(true);
    expect(Object.isFrozen(history.checks)).toBe(true);
    expect(Object.isFrozen(history.checks[0])).toBe(true);
  });

  test('未提供历史记录时返回 null', () => {
    expect(normalizeHistory()).toBeNull();
  });

  test.each([
    ['非普通对象', []],
    ['缺少 checks', {}],
    ['checks 不是数组', { checks: {} }],
    ['超过最大条数', { checks: Array.from({ length: MAX_CHECKS + 1 }, () => ({ year: 2020, domain: 'career', assessment: 'support' })) }],
    ['记录不是普通对象', { checks: [null] }],
    ['年份不是整数', { checks: [{ year: 2020.5, domain: 'career', assessment: 'support' }] }],
    ['年份超出范围', { checks: [{ year: YEAR_RANGE[0] - 1, domain: 'career', assessment: 'support' }] }],
    ['领域无效', { checks: [{ year: 2020, domain: 'unknown-domain', assessment: 'support' }] }],
    ['评估无效', { checks: [{ year: 2020, domain: 'career', assessment: 'invalid-assessment' }] }],
    ['同一年同领域重复', {
      checks: [
        { year: 2020, domain: 'career', assessment: 'support' },
        { year: 2020, domain: 'career', assessment: 'counter' },
      ],
    }],
  ])('%s 时拒绝输入', (_label, input) => {
    expect(() => normalizeHistory(input)).toThrow();
  });

  test.each(['name', 'birthDate', 'birthTime', 'location', 'phone', 'email', 'notes'])
    ('拒绝未声明的隐私字段 %s', field => {
      const check = {
        year: 2020,
        domain: 'career',
        assessment: 'support',
        [field]: 'private-value',
      };
      expect(() => normalizeHistory({ checks: [check] })).toThrow(/未声明字段/);
    });

  test('历史展示只使用规范化字段，不回显隐私字段', () => {
    const history = normalizeHistory({
      checks: [{ year: 2020, domain: 'career', assessment: 'support' }],
    });
    const section = historySection(history, ['请核对当时的现实经历。']);

    expect(JSON.stringify(section)).not.toContain('birthDate');
    expect(JSON.stringify(section)).not.toContain('private-value');
    expect(section.title).toContain('历史经历回溯');
  });

  test('公开常量与实现支持的取值集合一致', () => {
    expect(DOMAINS).toEqual(['career', 'relationship', 'study', 'resource', 'health', 'other']);
    expect(ASSESSMENTS).toEqual(['support', 'counter', 'mixed', 'unknown']);
  });
});

describe('cross-system 严格状态和政策审计', () => {
  test('两个结果未 ready 时不生成跨体系审计结论', () => {
    const { bazi, ziwei } = readyResults({
      ziwei: { status: 'needs_input' },
    });

    expect(crossSystemAudit({ bazi, ziwei })).toEqual({
      status: 'needs_input',
      rows: [],
      limitations: ['两个技能都需要先取得 ready 结果。'],
    });
  });

  test('相同政策标记为 same，年度证据保持 independent', () => {
    const { bazi, ziwei } = readyResults();
    const audit = crossSystemAudit({ bazi, ziwei });

    expect(audit.status).toBe('ready');
    expect(audit.version).toBe(1);
    expect(audit.summary).toEqual({ same: 3, different: 0, independent: 1, unknown: 0 });
    expect(audit.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'day-boundary', status: STATUS.SAME }),
      expect.objectContaining({ id: 'true-solar', status: STATUS.SAME }),
      expect.objectContaining({ id: 'target-year', status: STATUS.SAME }),
      expect.objectContaining({
        id: 'annual-evidence',
        status: STATUS.INDEPENDENT,
        bazi: '丙午',
        ziwei: '2026年丙午',
      }),
    ]));
  });

  test('不同换日、真太阳时或目标年政策标记为 different', () => {
    const { bazi, ziwei } = readyResults({
      bazi: {
        input: { targetYear: 2025 },
        calculation: {
          四柱结果: {
            采用规则: { dayBoundary: 'midnight', useTrueSolar: false },
          },
          目标流年: { 干支: '乙巳' },
        },
      },
    });
    const audit = crossSystemAudit({ bazi, ziwei });

    expect(audit.summary).toEqual({ same: 0, different: 3, independent: 1, unknown: 0 });
    expect(audit.rows.filter(row => row.status === STATUS.DIFFERENT).map(row => row.id))
      .toEqual(expect.arrayContaining(['day-boundary', 'true-solar', 'target-year']));
  });

  test('年度证据不会被拼接成同一体系的结论', () => {
    const { bazi, ziwei } = readyResults();
    const annual = policyOf(bazi, ziwei).annualEvidence;

    expect(annual.status).toBe(STATUS.INDEPENDENT);
    expect(annual.basis).toContain('不同证据体系');
    expect(annual.bazi).not.toBe(annual.ziwei);
  });

  test('审计结果不接收或回显输入结果中的隐私字段', () => {
    const privateValue = 'private@example.invalid';
    const { bazi, ziwei } = readyResults({
      bazi: { privateProfile: { email: privateValue, birthTime: '09:30' } },
      ziwei: { privateProfile: { email: privateValue, birthTime: '09:30' } },
    });
    const audit = crossSystemAudit({ bazi, ziwei });

    expect(JSON.stringify(audit)).not.toContain(privateValue);
    expect(JSON.stringify(audit)).not.toContain('privateProfile');
    expect(audit.rows.every(row => !Object.prototype.hasOwnProperty.call(row, 'privateProfile'))).toBe(true);
  });
});
