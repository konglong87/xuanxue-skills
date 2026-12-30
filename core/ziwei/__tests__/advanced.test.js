'use strict';

const { birthChart } = require('../calendar');
const { advancedChart } = require('../advanced');
const { cases } = require('./fixtures/golden.json');

// iztro@2.7.1：bySolar('2000-09-18', 5, '女', false, 'zh-CN')，运限用当年 7 月 1 日午时。
const birth = {
  birthDate: '2000-09-18', birthTime: '10:30', longitude: 120, utcOffsetMinutes: 480, gender: 'female',
  options: { useTrueSolar: false, dayBoundary: '00:00', yearBoundary: 'lunar-new-year' },
};
const { calculation } = birthChart(birth);
const at = targetYear => advancedChart(calculation, { birthYear: 2000, targetYear });
const copy = value => JSON.parse(JSON.stringify(value));
const markings = layer => layer.map(t => `${t.星曜}${t.四化}@${t.地支}`);

test('独立样本：十四主星亮度、未定亮度与四正跨丑回寅', () => {
  const { 宫位 } = at(2026);
  expect(宫位.map(p => p.星曜.filter(s => s.类别 === '主星').map(s => s.名称 + s.亮度).join(' ')))
    .toEqual(['贪狼平', '天机旺 巨门庙', '紫微得 天相得', '天梁陷', '七杀旺', '', '廉贞庙', '',
      '破军旺', '天同庙', '武曲旺 天府庙', '太阳不 太阴庙']);
  expect(宫位.flatMap(p => p.星曜).filter(s => s.亮度 === null).map(s => s.名称).sort())
    .toEqual(['左辅', '右弼', '禄存', '天马'].sort());
  expect(宫位[7].星曜).toEqual(expect.arrayContaining([
    { 名称: '文曲', 类别: '辅星', 亮度: '庙', 四化: null }, { 名称: '擎羊', 类别: '煞曜', 亮度: '陷', 四化: null },
  ]));
  expect(宫位[10].三方四正).toEqual({ 本宫: 10, 三方: [2, 6], 对宫: 4, 四正: [10, 2, 4, 6] });
});

test('庚辰本命、戊寅大限、丙午流年各自飞化；同一星曜多层不互相覆盖', () => {
  const dto = at(2026);
  expect(dto).toMatchObject({ 出生年: 2000, 目标年: 2026, 虚岁: 27,
    当前大限: { 序号: 3, 顺逆: '逆行', 宫位索引: 0, 天干: '戊', 地支: '寅', 宫名: '夫妻宫',
      起始虚岁: 24, 结束虚岁: 33, 起始年: 2023, 结束年: 2032 },
    流年: { 年份: 2026, 天干: '丙', 地支: '午', 宫位索引: 4, 宫名: '福德宫' } });
  expect(markings(dto.本命四化)).toEqual(['太阳禄@丑', '武曲权@子', '太阴科@丑', '天同忌@亥']);
  expect(markings(dto.当前大限.四化)).toEqual(['贪狼禄@寅', '太阴权@丑', '右弼科@卯', '天机忌@卯']);
  expect(markings(dto.流年.四化)).toEqual(['天同禄@亥', '天机权@卯', '文昌科@巳', '廉贞忌@申']);
  expect(dto.流年.宫名表).toEqual(['财帛宫', '子女宫', '夫妻宫', '兄弟宫', '命宫', '父母宫', '福德宫',
    '田宅宫', '官禄宫', '仆役宫', '迁移宫', '疾厄宫']);
  expect(dto.宫位[9].星曜.find(s => s.名称 === '天同').四化).toBe('忌');
});

test('序列化切年与逐年重算等价：未起限、首末边界、交限、六十甲子再临、超限', () => {
  const dto = copy(at(2500));
  expect(dto.年运表).toHaveLength(124);
  for (const [year, seq] of [[2000, null], [2002, null], [2003, 1], [2012, 1], [2013, 2],
    [2032, 3], [2033, 4], [2060, 6], [2122, 12], [2500, null]]) {
    const row = dto.年运表.find(r => r.年份 === year);
    const direct = at(year);
    expect(row).toEqual({ 年份: year, 虚岁: year - 1999, 大限序号: seq, 流年: direct.流年 });
    expect(direct.当前大限).toEqual(seq === null ? null : dto.大限[seq - 1]);
  }
  expect(at(2060).流年).toEqual({ ...at(2000).流年, 年份: 2060 });
  expect(at(2033).流年).toMatchObject({ 天干: '癸', 地支: '丑', 宫位索引: 11 });
});

test('52 个既有黄金样本：每限与原始范围对应，所有动态化星均回落至正确本命宫', () => {
  for (const { input, expected } of cases) {
    const result = birthChart(input);
    const dto = advancedChart(result.calculation, { birthYear: result.calendar.year, targetYear: 2026 });
    const years = dto.年运表.filter(row => row.大限序号 !== null);
    expect(years).toHaveLength(120);
    for (const d of dto.大限) {
      expect([d.起始虚岁, d.结束虚岁]).toEqual(expected.palaces[d.宫位索引].decade);
    }
    const layers = [...dto.大限, ...dto.年运表.map(row => row.流年)];
    expect(layers.every(layer => layer.宫名表[layer.宫位索引] === '命宫' && layer.四化.length === 4
      && layer.四化.every(t => {
        const p = expected.palaces[t.宫位索引];
        return p.name === t.宫名 && p.branch === t.地支 && p.stars.some(s => s.startsWith(t.星曜));
      }))).toBe(true);
  }
});

test('春节前采用所选排盘年，不能直接截出生公历年；立春方案使用自己的年标签', () => {
  const b = birthChart({ ...birth, birthDate: '2024-02-09' });
  const other = b.alternatives.find(item => item.policies.yearBoundary === 'lichun');
  const read = r => advancedChart(r.calculation, { birthYear: r.calendar.year, targetYear: 2026 });
  expect(read(b).虚岁).toBe(4);
  expect(read(other).虚岁).toBe(3);
  expect(() => advancedChart(b.calculation, { birthYear: 2024, targetYear: 2026 })).toThrow(/生年干支/);
});

test('拒绝错误年份、损坏主盘；不修改或冻结调用者输入，返回深只读 DTO', () => {
  const source = copy(calculation);
  const options = { birthYear: 2000, targetYear: 2026 };
  const dto = advancedChart(source, options);
  expect(source).toEqual(calculation);
  expect(Object.isFrozen(source.宫位[0])).toBe(false);
  expect(Object.isFrozen(dto.年运表[0].流年.四化[0])).toBe(true);
  for (const year of [1999, 2026.1, '2026', undefined, NaN, Infinity, 10000]) expect(() => at(year)).toThrow(/targetYear/);
  expect(() => advancedChart(source, { ...options, birthYear: null })).toThrow(/birthYear/);
  expect(() => advancedChart(source, { birthYear: 9980, targetYear: 9999 })).toThrow(/末限/);
  expect(() => advancedChart(null, options)).toThrow(/主盘/);
  source.宫位[0].星曜.find(s => s.name === '天马').scope = '未知';
  expect(() => advancedChart(source, options)).toThrow(/类别/);
  source.宫位[0].星曜.pop();
  expect(() => advancedChart(source, options)).toThrow(/主盘/);
});
