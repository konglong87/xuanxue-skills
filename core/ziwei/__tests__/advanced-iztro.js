'use strict';
// Optional live comparison only. No network, package install or fixture write in this script.
const assert = require('node:assert/strict');
const path = require('node:path');
const { cases } = require('./fixtures/golden.json');
const { birthChart } = require('../calendar');
const { advancedChart } = require('../advanced');
const { brightnessAt } = require('../advanced-brightness');
const { ALL_STARS, BRANCH_ORDER } = require('../constants');

const root = process.argv[2];
assert(root && path.isAbsolute(root), '请提供隔离安装的 iztro@2.7.1 绝对路径');
const pkg = require(path.join(root, 'package.json'));
assert.equal(`${pkg.name}@${pkg.version}`, 'iztro@2.7.1');
const { astro, util } = require(root);
astro.config({ yearDivide: 'normal', horoscopeDivide: 'normal', ageDivide: 'normal', dayDivide: 'current' });
const palaceName = name => name === '命宫' ? name : `${name}宫`;
const labels = ['禄', '权', '科', '忌'];
const counts = { charts: 0, brightness: 0, palaces: 0, stars: 0, decades: 0, years: 0, inDecade: 0 };

function checkLayer(actual, reference, locations) {
  assert.equal(actual.宫位索引, reference.index);
  assert.equal(actual.宫名, locations.names[reference.index]);
  assert.equal(actual.天干, reference.heavenlyStem);
  assert.equal(actual.地支, reference.earthlyBranch);
  assert.deepEqual(actual.宫名表, reference.palaceNames.map(palaceName));
  assert.deepEqual(actual.四化, reference.mutagen.map((星曜, i) => ({ 星曜, 四化: labels[i], ...locations.stars.get(星曜) })));
}

function checkPalaces(dto, oracle) {
  const names = oracle.palaces.map(p => palaceName(p.name));
  const stars = new Map();
  for (const p of oracle.palaces) {
    const actual = dto.宫位[p.index];
    const ring = oracle.surroundedPalaces(p.index);
    const indices = [ring.target, ring.career, ring.opposite, ring.wealth].map(x => x.index);
    assert.deepEqual(actual.三方四正, { 本宫: indices[0], 三方: [indices[1], indices[3]], 对宫: indices[2], 四正: indices });
    assert.equal(actual.宫名, names[p.index]);
    assert.equal(actual.地支, p.earthlyBranch);
    assert.equal(actual.天干, p.heavenlyStem);
    counts.palaces++;
    for (const s of [...p.majorStars, ...p.minorStars].filter(star => ALL_STARS.includes(star.name))) {
      const star = actual.星曜.find(item => item.名称 === s.name);
      assert(star, `${s.name} 不在 ${p.earthlyBranch}`);
      assert.equal(star.亮度, s.brightness || null, s.name);
      assert.equal(star.四化, s.mutagen || null, s.name);
      stars.set(s.name, { 宫位索引: p.index, 宫名: names[p.index], 地支: p.earthlyBranch });
      counts.stars++;
    }
  }
  assert.equal(stars.size, ALL_STARS.length);
  return { names, stars };
}

function compare({ input, oracleDate }) {
  // 晚子样本的次日已经由旧样本显式指定，不从被测计算结果推回参考日期。
  const hour = Math.floor((Number(input.birthTime.slice(0, 2)) + 1) / 2) % 12;
  const oracle = astro.bySolar(oracleDate, hour, input.gender === 'male' ? '男' : '女', false, 'zh-CN');
  const birthYear = oracle.rawDates.lunarDate.lunarYear;
  const result = birthChart(input);
  assert.equal(result.calendar.year, birthYear);
  const dto = advancedChart(result.calculation, { birthYear, targetYear: birthYear });
  const locations = checkPalaces(dto, oracle);
  const ranges = oracle.decadalList();
  assert.equal(dto.大限.length, ranges.length);
  ranges.forEach((range, index) => {
    const actual = dto.大限[index];
    checkLayer(actual, range, locations);
    assert.deepEqual([actual.起始虚岁, actual.结束虚岁], range.ageRange);
    assert.deepEqual([actual.起始年, actual.结束年], range.yearRange);
    counts.decades++;
  });
  assert.equal(dto.年运表.length, ranges.at(-1).ageRange[1]);
  for (const [i, row] of dto.年运表.entries()) {
    const year = birthYear + i;
    const h = oracle.horoscope(`${year}-07-01`, 6);
    assert.equal(row.年份, year);
    assert.equal(row.虚岁, h.age.nominalAge);
    checkLayer(row.流年, h.yearly, locations);
    if (year < ranges[0].yearRange[0]) {
      assert.equal(row.大限序号, null); // 不采用童限
    } else {
      assert.equal(row.大限序号, ranges.findIndex(r => r.index === h.decadal.index) + 1);
      checkLayer(dto.大限[row.大限序号 - 1], h.decadal, locations);
      counts.inDecade++;
    }
    counts.years++;
  }
  counts.charts++;
}

for (const star of ALL_STARS) {
  for (const [i, branch] of BRANCH_ORDER.entries()) {
    assert.equal(brightnessAt(star, i), util.getBrightness(star, i) || null, `${star}@${branch}`);
    counts.brightness++;
  }
}
for (const fixture of cases) {
  try { compare(fixture); } catch (error) {
    console.error('对照失败', fixture.oracleDate, fixture.input.birthTime, fixture.input.gender, counts);
    throw error;
  }
}
console.log('iztro 对照通过', counts);
