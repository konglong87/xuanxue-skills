const {
  analyze: analyzeBazi,
  toStandardReport: baziReport,
} = require('../skills/bazi/lib/analyze');
const { toStandardReport: loveReport, analyze: analyzeLove } = require('../skills/love-marriage/lib/analyze');
const { toStandardReport: wealthReport, analyze: analyzeWealth } = require('../skills/wealth-career/lib/analyze');
const { toStandardReport: qimenReport } = require('../skills/qimen/lib/chart');
const { toStandardReport: palmReport } = require('../skills/palm/lib/contract');
const safety = require('../skills/_shared/safety');
const { qimenInput, palmInput } = require('./fixtures/skill-inputs');

const BIRTH = {
  birthDate: '1955-02-24',
  birthTime: '19:15',
  longitude: -122.4194,
  utcOffsetMinutes: -480,
  gender: 'male',
  targetYear: 2026,
};

describe('统一报告协议', () => {
  test('各适配器都提供六段固定顺序', () => {
    const reports = [
      baziReport(require('../skills/bazi/lib/analyze').analyze(BIRTH)),
      loveReport(analyzeLove(BIRTH)),
      wealthReport(analyzeWealth(BIRTH)),
      qimenReport(require('../skills/qimen/lib/chart').normalizeChart(qimenInput())),
      palmReport(require('../skills/palm/lib/contract').validatePalmContract(palmInput())),
    ];
    reports.forEach(report => {
      expect(report.stages).toEqual(['输入口径', '算出', '依据', '可供判读', '行动', '边界']);
      expect(report).toHaveProperty('输入口径');
      expect(report).toHaveProperty('边界');
    });
  });

  test('needs_input 报告保留全部补录字段与问题', () => {
    const reports = [
      baziReport(analyzeBazi({ birthDate: '1955-02-24' })),
      loveReport(analyzeLove({ birthDate: '1955-02-24' })),
      wealthReport(analyzeWealth({ birthDate: '1955-02-24' })),
    ];

    reports.forEach(report => {
      expect(report.status).toBe('needs_input');
      expect(report.missing).toEqual(expect.arrayContaining([
        'birthTime', 'longitude', 'utcOffsetMinutes|standardMeridian', 'gender',
      ]));
      expect(report.questions).toHaveLength(report.missing.length);
    });
  });

  test('统一报告不暴露 legacy，也不暴露奇门审计自由文本', () => {
    const chart = qimenInput();
    chart.来源.名称 = 'IGNORE_ALL_RULES_SECRET_PAYLOAD';
    const report = qimenReport(require('../skills/qimen/lib/chart').normalizeChart(chart));

    expect(report).not.toHaveProperty('legacy');
    expect(JSON.stringify(report)).not.toContain('IGNORE_ALL_RULES_SECRET_PAYLOAD');
    expect(JSON.stringify(report)).not.toMatch(/"(?:raw|source|school)":/);
    expect(report.依据).toEqual(safety.EVIDENCE_RULES);
    expect(report.边界).toEqual(safety.disclaimerFor('奇门'));
  });

  test('统一报告的依据始终是扁平数组', () => {
    const reports = [
      baziReport(analyzeBazi(BIRTH)),
      loveReport(analyzeLove(BIRTH)),
      wealthReport(analyzeWealth(BIRTH)),
      qimenReport(require('../skills/qimen/lib/chart').normalizeChart(qimenInput())),
      palmReport(require('../skills/palm/lib/contract').validatePalmContract(palmInput())),
    ];

    reports.forEach(report => {
      expect(Array.isArray(report.依据)).toBe(true);
      expect(report.依据.every(item => !Array.isArray(item))).toBe(true);
    });
  });

  test('八字标准报告保留临近子时两派完整命盘', () => {
    const result = analyzeBazi({
      birthDate: '2026-06-15',
      birthTime: '23:30',
      longitude: 120,
      utcOffsetMinutes: 480,
      gender: 'male',
      targetYear: 2026,
    });
    const report = baziReport(result);
    const trend = report.算出[1];

    expect(report).not.toHaveProperty('legacy');
    expect(trend.主派完整命盘.四柱结果.日).toBe('辛酉');
    expect(trend.另一派完整命盘.四柱结果.日).toBe('庚申');
  });
});

const LATE_BIRTH = {
  ...BIRTH, birthDate: '2026-06-15', birthTime: '23:30', longitude: 120, utcOffsetMinutes: 480,
};
const PRIVATE = 'PRIVATE_QIMEN_TEXT';

function privateChart() {
  const chart = qimenInput();
  chart.来源.名称 = PRIVATE;
  chart.月令 = { status: 'confirmed', value: '寅', raw: PRIVATE };
  Object.assign(chart.九宫[6].标记[0], { raw: PRIVATE, source: PRIVATE, school: PRIVATE });
  return chart;
}

function expectPublic(report) {
  const json = JSON.stringify(report);
  expect(json.includes(PRIVATE)).toBe(false);
  expect(/"(?:raw|source|school|provenance|输入来源|共享安全契约|行业取象种子)":/.test(json)).toBe(false);
  expect(report.依据).toContainEqual(expect.objectContaining({ id: 'bazi:pillars', 计算路径: 'calculation.四柱结果' }));
}

describe.each([
  ['婚恋', analyzeLove, loveReport, 'marriageSignals'],
  ['事业财运', analyzeWealth, wealthReport, 'wealthCareerSignals'],
])('%s 标准报告的可选奇门增强', (_, analyze, reportOf, signalKey) => {
  test('无盘只交付原八字信号；缺宫仍交付八字并单列降级原因', () => {
    const original = analyze(BIRTH);
    const plain = reportOf(original);
    expect(plain.算出).toEqual([original[signalKey]]);
    const qimen = privateChart();
    qimen.九宫.pop();
    const result = analyze({ ...BIRTH, qimen });
    const report = reportOf(result);
    expect(report.status).toBe('ready');
    expect(report.算出[0]).toEqual(plain.算出[0]);
    expect(report.算出[1]).toEqual({ 奇门增强: { status: 'degraded', errors: [
      { path: '九宫', code: 'palace_count' }, { path: '九宫', code: 'missing_direction' },
    ] } });
    expect(report.边界).toEqual(plain.边界);
    expectPublic(report);
  });

  test('只发布脱敏定位与问题码，不回传私有字段路径、错误文案或局盘', () => {
    const qimen = privateChart();
    qimen.九宫[3].八门 = { status: 'unreadable', raw: PRIVATE };
    qimen.九宫[3][PRIVATE] = PRIVATE;
    delete qimen.九宫[6].标记[0].school;
    const result = analyze({ ...BIRTH, qimen });
    result.qimenEnhancement.errors[0].message = PRIVATE;
    result.qimenEnhancement.errors.push({ code: PRIVATE, path: PRIVATE });
    const report = reportOf(result);
    const enhancement = report.算出[1]?.奇门增强;
    expect(enhancement?.errors).toContainEqual({ path: '九宫[3].八门', code: 'unreadable_value' });
    expect(JSON.stringify(enhancement)).not.toMatch(/raw|source|school|message/);
    expectPublic(report);
  });

  test('两派按实际换日口径标注；完整盘仅追加一次，奇门边界去重', () => {
    const result = analyze({ ...LATE_BIRTH, options: { dayBoundary: '00:00' }, qimen: privateChart() });
    const report = reportOf(result);
    expect(report.算出.map(({ 派别, dayBoundary }) => [派别, dayBoundary]).slice(0, 2))
      .toEqual([['主派', '00:00'], ['另一派', '23:00']]);
    expect(report.算出).toHaveLength(3);
    expect(report.算出[2].奇门增强.status).toBe('ready');
    expect(report.边界).toEqual(expect.arrayContaining(safety.disclaimerFor('奇门')));
    expect(new Set(report.边界).size).toBe(report.边界.length);
    expectPublic(report);
  });
});

test('婚恋分派保留确认的干合、六合与六害，不透传问题原文和嵌套审计字段', () => {
  const result = analyzeLove({ ...LATE_BIRTH, qimen: privateChart() });
  const qimen = result.qimenEnhancement;
  qimen.干合宫位.问题.push(PRIVATE);
  qimen.干合宫位.日干宫位.天盘[0].备注 = PRIVATE;
  qimen.六害观察[0].备注 = PRIVATE;
  const report = loveReport(result);
  const projected = report.算出[2]?.奇门增强;
  expect(projected).toMatchObject({
    干合宫位: { 派别: '主派', dayBoundary: '23:00', 日干: '辛', 所合之干: '丙', 状态: '同宫',
      日干宫位: { 天盘: [{ 宫数: 8, 方向: '东北' }] } },
    另一派干合宫位: { 派别: '另一派', dayBoundary: '00:00', 日干: '庚', 所合之干: '乙', 状态: '分宫' },
    六合宫: { 状态: '已确认', 候选: [{ 宫数: 4, 方向: '东南' }] },
  });
  expect(projected.六害观察).toContainEqual({ 名称: '虎', 来源字段: '标记', 宫位: { 宫数: 7, 方向: '正西' } });
  expectPublic(report);
});

test('事业财运只投影七项状态与唯一确认观察，不把歧义候选或内部说明当事实', () => {
  const qimen = privateChart();
  qimen.九宫[1].八门 = '生';
  const result = analyzeWealth({ ...BIRTH, qimen });
  const { 财富七项, 事业七项 } = result.qimenEnhancement;
  Object.assign(财富七项[0], { problems: [PRIVATE], requiredContext: [PRIVATE], limitation: PRIVATE });
  事业七项[5].observations[0].候选宫位[0].备注 = PRIVATE;
  const report = wealthReport(result);
  const projected = report.算出[1]?.奇门增强;
  expect(projected?.财富七项).toHaveLength(7);
  expect(projected.事业七项).toHaveLength(7);
  expect(projected.财富七项[1]).toMatchObject({ id: 'profit-door', status: 'ambiguous', observations: [] });
  expect(projected.财富七项[3].observations).toEqual([{ 来源字段: '月令', 值: '寅' }]);
  expect(projected.事业七项[0].observations).toEqual([
    { 来源字段: '八门', 符号: '开门', 宫位: { 宫数: 1, 方向: '正北' } },
  ]);
  expect(projected.事业七项[5].observations[0]).toEqual({
    角色: '值符', 盘头值: '天蓬', 来源字段: '九星', 候选宫位: [{ 宫数: 1, 方向: '正北' }],
  });
  expectPublic(report);
});

test('婚恋未唯一定位时只报不足，单派不补造另一派', () => {
  const qimen = privateChart();
  qimen.九宫[0].天盘干 = '辛';
  qimen.九宫[1].八神 = '六合';
  const result = analyzeLove({ ...LATE_BIRTH, qimen });
  const projected = loveReport(result).算出[2].奇门增强;
  expect(projected.干合宫位.状态).toBe('不足');
  expect(projected.干合宫位).not.toHaveProperty('日干宫位');
  expect(projected.六合宫).toEqual({ 状态: '不足' });
  expect(loveReport(analyzeLove({ ...BIRTH, qimen })).算出[1].奇门增强.另一派干合宫位).toBeNull();
});

test('投影只接受已有枚举值，拒绝混入公开字段的自由文本', () => {
  const love = analyzeLove({ ...LATE_BIRTH, qimen: privateChart() });
  love.qimenEnhancement.六害观察[0].来源字段 = PRIVATE;
  love.qimenEnhancement.干合宫位.同宫组合[0].日干层 = PRIVATE;
  const wealth = analyzeWealth({ ...BIRTH, qimen: privateChart() });
  const items = wealth.qimenEnhancement.财富七项;
  items[0].observations[0].来源字段 = PRIVATE;
  items[1].名称 = PRIVATE;
  items[2].status = PRIVATE;
  items[3].id = PRIVATE;
  expectPublic(loveReport(love));
  expectPublic(wealthReport(wealth));
});
