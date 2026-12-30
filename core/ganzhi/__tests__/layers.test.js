'use strict';

const { analyzeLayers } = require('../layers');

const natal = Object.freeze({ 时: '丙寅', 日: '甲子', 月: '甲辰', 年: '丁巳' });

test('依年、月、日、时逐柱对运岁，再查运岁；空项、多重关系和日主视角均保留', () => {
  expect(analyzeLayers(natal, '壬申', '己丑')).toStrictEqual({
    大运: { 干支: '壬申', 十神: '偏印' },
    流年: { 干支: '己丑', 十神: '正财' },
    关系: [
      { 甲: '年', 乙: '运', 干合: true, 地支: ['六合', '相破', '相刑'] },
      { 甲: '年', 乙: '岁', 干合: false, 地支: [] },
      { 甲: '月', 乙: '运', 干合: false, 地支: [] },
      { 甲: '月', 乙: '岁', 干合: true, 地支: ['相破'] },
      { 甲: '日', 乙: '运', 干合: false, 地支: [] },
      { 甲: '日', 乙: '岁', 干合: true, 地支: ['六合'] },
      { 甲: '时', 乙: '运', 干合: false, 地支: ['六冲', '相刑'] },
      { 甲: '时', 乙: '岁', 干合: false, 地支: ['暗合'] },
      { 甲: '运', 乙: '岁', 干合: false, 地支: [] },
    ],
    成局: [{ 类型: '三合', 局: '申子辰水局', 柱位: ['月', '日', '运'] }],
  });
});

test('无运只核四组，流年可单独补齐三会', () => {
  const result = analyzeLayers(natal, null, '乙卯');
  expect(result.大运).toBeNull();
  expect(result.流年).toEqual({ 干支: '乙卯', 十神: '劫财' });
  expect(result.关系.map(p => p.甲 + p.乙)).toEqual(['年岁', '月岁', '日岁', '时岁']);
  expect(result.成局).toEqual([{ 类型: '三会', 局: '寅卯辰木局', 柱位: ['月', '时', '岁'] }]);
});

test('运岁缺一不可时，仅三层同查才报完整局；运岁干合只记布尔值', () => {
  const pillars = { ...natal, 时: '庚午' };
  const result = analyzeLayers(pillars, '甲寅', '己卯');
  expect(result.关系.at(-1)).toEqual({ 甲: '运', 乙: '岁', 干合: true, 地支: [] });
  expect(result.成局).toEqual([{ 类型: '三会', 局: '寅卯辰木局', 柱位: ['月', '运', '岁'] }]);
  expect(analyzeLayers(pillars, null, '己卯').成局).toEqual([]);
});

test('原局已有三合，运再见同支不重报；运岁共同参与的新三会按柱位分别列出', () => {
  const pillars = { 年: '壬申', 月: '甲子', 日: '甲辰', 时: '丙寅' };
  expect(analyzeLayers(pillars, '戊辰', '乙卯').成局).toEqual([
    { 类型: '三会', 局: '寅卯辰木局', 柱位: ['日', '时', '岁'] },
    { 类型: '三会', 局: '寅卯辰木局', 柱位: ['时', '运', '岁'] },
  ]);
  expect(analyzeLayers({ ...pillars, 年: '乙卯' }, null, '戊辰').成局).toEqual([]);
});

test('运岁各补一组三合，不因规则函数只返回首局而遗漏', () => {
  const pillars = { 年: '壬申', 月: '甲子', 日: '丙寅', 时: '庚午' };
  expect(analyzeLayers(pillars, '甲辰', '甲戌').成局).toEqual([
    { 类型: '三合', 局: '申子辰水局', 柱位: ['年', '月', '运'] },
    { 类型: '三合', 局: '寅午戌火局', 柱位: ['日', '时', '岁'] },
  ]);
});

test('原局重复柱及相同运岁分别保留；自刑不替代缺失的第三支', () => {
  const pillars = { 年: '壬申', 月: '壬申', 日: '甲子', 时: '甲子' };
  const result = analyzeLayers(pillars, '甲辰', '甲辰');
  expect(result.关系.at(-1)).toEqual({ 甲: '运', 乙: '岁', 干合: false, 地支: ['相刑'] });
  expect(result.成局.map(item => item.柱位.join(''))).toEqual([
    '年日运', '年时运', '月日运', '月时运', '年日岁', '年时岁', '月日岁', '月时岁',
  ]);
  expect(analyzeLayers(pillars, '甲子', '壬申').成局).toEqual([]);
});

test.each([
  [null, null, '甲辰', /四柱/],
  [{ ...natal, 运: '甲辰' }, null, '甲辰', /四柱/],
  [{ 年: '甲子' }, null, '甲辰', /月柱/],
  [{ ...natal, 日: '甲丑' }, null, '甲辰', /日柱/],
  [natal, undefined, '甲辰', /大运/],
  [natal, '乙子', '甲辰', /大运/],
  [natal, null, null, /流年/],
  [natal, null, '甲辰年', /流年/],
])('拒绝缺柱、额外键及非法干支 %#', (pillars, decade, annual, message) => {
  expect(() => analyzeLayers(pillars, decade, annual)).toThrow(message);
});
