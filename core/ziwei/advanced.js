'use strict';

/**
 * const { advancedChart } = require('./core/ziwei/advanced');
 * const dto = advancedChart(result.calculation, { birthYear: result.calendar.year, targetYear: 2026 });
 * 仅传排盘年（不是公历生日直接截年），targetYear >= birthYear，均为整数。
 *
 * DTO = { 出生年, 目标年, 虚岁, 宫位: 宫[], 本命四化: 化[], 大限: 限[],
 *         当前大限: 限|null, 流年: 年, 年运表: [{ 年份, 虚岁, 大限序号: number|null, 流年: 年 }] }
 * 宫 = { 索引, 宫名, 天干, 地支, 命宫: boolean, 身宫: boolean,
 *        星曜: [{ 名称, 类别: '主星'|'辅星'|'煞曜', 亮度: string|null, 四化: string|null }],
 *        三方四正: { 本宫: i, 三方: [i4,i8], 对宫: i6, 四正: [i,i4,i6,i8] } }
 * 化 = { 星曜: string, 四化: '禄'|'权'|'科'|'忌', 宫位索引, 宫名, 地支 }
 * 限 = { 序号, 宫位索引, 宫名, 天干, 地支, 起始虚岁, 结束虚岁, 起始年, 结束年, 顺逆, 宫名表: string[], 四化: 化[] }
 * 年 = { 年份, 天干, 地支, 宫位索引, 宫名, 宫名表: string[], 四化: 化[] }
 *
 * 寅=0，丑=11。宫名为本命名，宫名表[i] 为动态名；星曜.四化仅本命，三层按星名叠加。
 * 浏览器：const row = dto.年运表.find(x => x.年份 === Number(year));
 * const decade = row.大限序号 === null ? null : dto.大限[row.大限序号 - 1];
 * 使用 row.虚岁、row.流年、decade；年运表从出生年至末限结束年，另含超限目标年。
 */

const { debuglog } = require('node:util');
const { deepFreeze, isPlainObject } = require('../_shared/objects');
const { JIAZI } = require('../ganzhi/constants');
const { BRANCH_ORDER, MAIN_STARS, PALACE_NAMES, STEM_TRANSFORMATIONS, TIANGAN } = require('./constants');
const { assertInteger } = require('./input');
const { verifyChart } = require('./verify');
const { brightnessAt } = require('./advanced-brightness');

const debug = debuglog('ziwei');
const FIRST_JIAZI_YEAR = 4;
const MAX_YEAR = 9999;
const AUXILIARY_SCOPES = Object.freeze(['辅星', '煞曜']);
const PALACE_COUNT = BRANCH_ORDER.length;
const branchIndex = branch => BRANCH_ORDER.indexOf(branch);
const yearPair = year => JIAZI[(year - FIRST_JIAZI_YEAR + JIAZI.length) % JIAZI.length];

// 按命宫落点复用十二种宫名表；顺逆只影响大限落点，不影响宫名排列方向。
const NAMES_BY_ORIGIN = deepFreeze(BRANCH_ORDER.map((_, origin) =>
  PALACE_NAMES.map((_, index) => PALACE_NAMES[(index - origin + PALACE_COUNT) % PALACE_COUNT])));

function validate(chart, options) {
  if (!isPlainObject(options)) throw new TypeError('请提供 { birthYear, targetYear }');
  const { birthYear, targetYear } = options;
  assertInteger(birthYear, 1, MAX_YEAR, 'birthYear');
  assertInteger(targetYear, birthYear, MAX_YEAR, 'targetYear');
  if (verifyChart(chart).status !== 'passed') throw new Error('紫微主盘校验失败，请传入 calculation');
  if (birthYear + chart.大限.at(-1).结束虚岁 - 1 > MAX_YEAR) throw new Error('birthYear 导致末限超过年份上限');
  const { 生年干, 生年支 } = chart.输入;
  if (yearPair(birthYear) !== 生年干 + 生年支) throw new Error('birthYear 与主盘生年干支不符');
  const expected = STEM_TRANSFORMATIONS[生年干];
  if (!chart.安星.四化.every(t => expected[t.四化] === t.星曜)) throw new Error('主盘四化与生年干不符');
  const life = branchIndex(chart.命身.命宫);
  if (chart.宫位.some(p => p.宫名 !== NAMES_BY_ORIGIN[life][p.索引])) throw new Error('主盘宫名顺序不符');
  for (const p of chart.宫位) {
    if (p.星曜.some(s => !MAIN_STARS.includes(s.name) && !AUXILIARY_SCOPES.includes(s.scope))) {
      throw new Error('主盘星曜类别无效');
    }
  }
  debug('主盘通过校验');
}

function projectPalace({ 索引, 宫名, 天干, 地支, 命宫, 身宫, 星曜, 关系 }) {
  return {
    索引, 宫名, 天干, 地支, 命宫, 身宫,
    星曜: 星曜.map(star => ({
      名称: star.name,
      类别: MAIN_STARS.includes(star.name) ? '主星' : star.scope,
      亮度: brightnessAt(star.name, 索引),
      四化: star.四化 ?? null,
    })),
    三方四正: {
      本宫: 索引, 三方: 关系.三方.map(branchIndex), 对宫: branchIndex(关系.对宫), 四正: 关系.四正.map(branchIndex),
    },
  };
}

// 三层四化均回落到本命星位置，按十干建一次索引，绝不改写原星曜。
function transformationsByStem(palaces) {
  const locations = new Map();
  for (const { 索引, 宫名, 地支, 星曜 } of palaces) {
    for (const star of 星曜) locations.set(star.名称, { 宫位索引: 索引, 宫名, 地支 });
  }
  return Object.fromEntries(TIANGAN.map(stem => [stem,
    Object.entries(STEM_TRANSFORMATIONS[stem]).map(([四化, 星曜]) => ({ 星曜, 四化, ...locations.get(星曜) })),
  ]));
}

function projectYears(birthYear, targetYear, decades, transformations, palaces) {
  function atYear(年份) {
    const [天干, 地支] = yearPair(年份);
    const 宫位索引 = branchIndex(地支);
    const decade = decades.find(d => d.起始年 <= 年份 && 年份 <= d.结束年);
    return {
      年份, 虚岁: 年份 - birthYear + 1, 大限序号: decade?.序号 ?? null,
      流年: {
        年份, 天干, 地支, 宫位索引, 宫名: palaces[宫位索引].宫名,
        宫名表: NAMES_BY_ORIGIN[宫位索引], 四化: transformations[天干],
      },
    };
  }
  const end = decades.at(-1).结束年;
  const rows = Array.from({ length: end - birthYear + 1 }, (_, i) => atYear(birthYear + i));
  if (targetYear > end) rows.push(atYear(targetYear));
  debug('年运表完成，共%d条', rows.length);
  return rows;
}

function advancedChart(chart, options) {
  validate(chart, options);
  const { birthYear, targetYear } = options;
  const 宫位 = chart.宫位.map(projectPalace);
  const transformations = transformationsByStem(宫位);
  debug('完成亮度、三方四正与十干四化 %d宫', 宫位.length);
  const 大限 = chart.大限.map(d => {
    const { 宫名, 天干, 地支 } = 宫位[d.宫位索引];
    return {
      序号: d.序号, 宫位索引: d.宫位索引, 宫名, 天干, 地支, 顺逆: d.顺逆,
      起始虚岁: d.起始虚岁, 结束虚岁: d.结束虚岁,
      起始年: birthYear + d.起始虚岁 - 1, 结束年: birthYear + d.结束虚岁 - 1,
      宫名表: NAMES_BY_ORIGIN[d.宫位索引], 四化: transformations[天干],
    };
  });
  const 年运表 = projectYears(birthYear, targetYear, 大限, transformations, 宫位);
  const { 虚岁, 大限序号, 流年 } = 年运表.find(row => row.年份 === targetYear);
  debug('流年匹配完成，限内=%s', 大限序号 !== null);
  return deepFreeze({
    出生年: birthYear, 目标年: targetYear, 虚岁, 宫位, 本命四化: transformations[chart.输入.生年干],
    大限, 当前大限: 大限序号 === null ? null : 大限[大限序号 - 1], 流年, 年运表,
  });
}

module.exports = { advancedChart };
