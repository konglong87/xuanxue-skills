'use strict';
const { analyzeLayers, RULE, makeLayerReader } = require('..');
const pillars = { 年: '壬申', 月: '甲子', 日: '甲辰', 时: '丙寅' };
const groups = (p, decade, annual) => makeLayerReader(p)(decade, annual).signals.filter(s => s.组合);

test('an existing triple is not a new one; a duplicate branch cannot turn an annual trigger into a joint requirement', () => {
  const results = groups(pillars, '戊辰', '乙卯');
  expect(results).toEqual([
    { id: RULE.NATAL, 组合: '三合申子辰水局', 依据: [['年', '月', '日']] },
    { id: RULE.ANNUAL, 组合: '三会寅卯辰木局', 依据: [['日', '时', '岁']] },
  ]);
});

test('either layer suffices vs both layers required; raw duplicate witnesses are not discarded', () => {
  const repeated = { 年: '壬申', 月: '壬申', 日: '甲子', 时: '甲子' };
  const { layers, signals } = makeLayerReader(repeated)('甲辰', '甲辰');
  expect(layers.成局).toHaveLength(8);
  expect(signals.filter(s => s.组合)).toEqual([
    { id: RULE.EITHER, 组合: '三合申子辰水局', 依据: [['年', '日', '运'], ['年', '日', '岁']] },
  ]);
  const p = { 年: '丁巳', 月: '甲辰', 日: '甲子', 时: '庚午' };
  expect(groups(p, '甲寅', '己卯')).toEqual([
    { id: RULE.BOTH, 组合: '三会寅卯辰木局', 依据: [['月', '运', '岁']] },
  ]);
  expect(groups(p, null, '己卯')).toEqual([]);
  expect(groups(p, '甲寅', '壬申').some(g => g.id === RULE.BOTH)).toBe(false);
  expect(groups(p, '壬申', '甲寅')[0].id).toBe(RULE.DECADE);
});

test('simultaneous stems, branch constraints and exposed roots use actual positions, never unrelated pillars', () => {
  const p = { 年: '辛未', 月: '庚寅', 日: '己未', 时: '己巳' };
  const read = makeLayerReader(p);
  const { layers, signals } = read('丙戌', '丙午');
  expect(layers).toEqual(analyzeLayers(p, '丙戌', '丙午'));
  expect(signals.find(s => s.id === RULE.MULTIPLE)).toMatchObject({ 柱位: '年', 关系: [
    { 甲: '年', 乙: '运', 干合: true }, { 甲: '年', 乙: '岁', 干合: true },
  ] });
  expect(signals.find(s => s.id === RULE.MIXED)).toMatchObject({ 柱位: '年', 关系: [
    { 地支: ['六合'] }, { 地支: ['相破', '相刑'] },
  ] });
  const clashes = read(null, '己丑').signals;
  expect(clashes.filter(s => s.id === RULE.ROOT).map(s => s.关系[0].甲)).toEqual(['年', '日']);
  expect(clashes.some(s => s.id === RULE.DAY)).toBe(true);
  expect(read(null, '壬申').signals.some(s => s.id === RULE.MONTH)).toBe(true);
});

test('a single pair can contain competing branch markers; purely natal conflicts alone are not new', () => {
  const p = { 年: '丁巳', 月: '甲辰', 日: '甲子', 时: '丙寅' };
  const mixed = makeLayerReader(p)(null, '壬申').signals.find(s => s.id === RULE.MIXED);
  expect(mixed.关系).toHaveLength(1);
  expect(mixed.关系[0].地支).toEqual(['六合', '相破', '相刑']);
  const originalOnly = makeLayerReader({ ...p, 时: '壬申' })(null, '甲辰').signals;
  expect(originalOnly.some(s => s.id === RULE.MIXED)).toBe(false);
  expect(() => makeLayerReader({ ...p, 其他: 1 })).toThrow('四柱');
  expect(() => makeLayerReader(p)(null, '甲丑')).toThrow('流年');
});
