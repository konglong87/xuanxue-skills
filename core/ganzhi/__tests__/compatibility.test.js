'use strict';

const { LunarUtil } = require('../../../vendor/lunar-javascript');
const { JIAZI } = require('../constants');
const { compatibility } = require('../compatibility');

const a = Object.freeze({ 年: '丁巳', 月: '甲辰', 日: '甲子', 时: '丙寅' });
const b = Object.freeze({ 年: '壬申', 月: '丙辰', 日: '己丑', 时: '甲子' });

test('甲己五合、子丑六合，双向十神与藏干以观察方为准', () => {
  const result = compatibility(a, b);
  expect(result.日主关系).toMatchObject({
    甲看乙: { 十神: '正财', 生克: '克' }, 乙看甲: { 十神: '正官', 生克: '被克' },
    天干五合: { 成立: true, 化: '土' },
  });
  expect(result.夫妻宫关系).toEqual({ 甲方: '子', 乙方: '丑', 同支: false, 关系: ['六合'] });
  expect(result.互看十神.甲看乙[2].藏干).toContainEqual(expect.objectContaining({ 干: '己', 十神: '正财' }));
  expect(result.互看十神.乙看甲).toEqual(compatibility(b, a).互看十神.甲看乙);
  expect(result.五行对照.甲方).toEqual({ 木: 3, 火: 3, 土: 1, 金: 0, 水: 1 });
});

test('全矩阵不遗漏空项、同支、自刑、多重关系或重复柱', () => {
  const pairs = compatibility(a, b).跨盘四柱;
  expect(new Set(pairs.map(p => p.甲柱 + p.乙柱)).size).toBe(16);
  expect(pairs[0]).toMatchObject({ 甲干支: '丁巳', 乙干支: '壬申', 地支关系: ['六合', '相破', '相刑'] });
  expect(pairs[5]).toMatchObject({ 同支: true, 地支关系: ['相刑'] });
  expect(pairs[11]).toMatchObject({ 同支: true, 地支关系: [] });
  expect(compatibility(a, { ...b, 时: b.日 }).跨盘四柱.filter(p => p.乙干支 === b.日)).toHaveLength(8);
});

test('用仓内 lunar-javascript 的十神表独立交叉验证十干的全部有向组合', () => {
  const days = JIAZI.slice(0, 10);
  for (const left of days) for (const right of days) {
    const { 日主关系 } = compatibility({ ...a, 日: left }, { ...b, 日: right });
    expect(日主关系.甲看乙.十神).toBe(LunarUtil.SHI_SHEN[left[0] + right[0]]);
    expect(日主关系.乙看甲.十神).toBe(LunarUtil.SHI_SHEN[right[0] + left[0]]);
  }
});

test('双方各自校验六十甲子', () => {
  expect(() => compatibility(null, b)).toThrow(/四柱/);
  expect(() => compatibility(a, { ...b, 时: '甲丑' })).toThrow(/时柱/);
  expect(() => compatibility({}, b)).toThrow(/年柱/);
});
