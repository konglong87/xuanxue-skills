'use strict';

const { isPlainObject } = require('../_shared/objects');
const { PILLARS, JIAZI } = require('./constants');
const { ganHe, relation, sanhe, sanhui } = require('./relation');
const { shiShen } = require('./shishen');

const FORMATIONS = Object.entries({ 三合: sanhe, 三会: sanhui });

function position(name, ganzhi, label) {
  if (!JIAZI.includes(ganzhi)) throw new TypeError(`${label}必须是合法干支`);
  return { name, stem: ganzhi[0], branch: ganzhi[1] };
}

function compare(left, right) {
  return {
    甲: left.name, 乙: right.name,
    干合: ganHe(left.stem, right.stem).成立,
    地支: relation(left.branch, right.branch),
  };
}

// 每组三柱只取一次，以运或岁收尾；同支不同柱仍是不同位置。
function* layerTriples(natal, layers) {
  const earlier = [...natal];
  for (const last of layers) {
    for (let i = 0; i < earlier.length; i++) {
      for (let j = i + 1; j < earlier.length; j++) {
        yield [earlier[i], earlier[j], last];
      }
    }
    earlier.push(last);
  }
}

function newFormations(natal, layers) {
  const original = new Set(natal.map(item => item.branch));
  const results = [];
  for (const triple of layerTriples(natal, layers)) {
    const branches = triple.map(item => item.branch);
    if (branches.every(branch => original.has(branch))) continue;
    for (const [类型, check] of FORMATIONS) {
      const { 成立, 局 } = check(branches);
      if (成立) results.push({ 类型, 局, 柱位: triple.map(item => item.name) });
    }
  }
  return results;
}

function natalPositions(pillars) {
  if (!isPlainObject(pillars) || Reflect.ownKeys(pillars).some(key => !PILLARS.includes(key))) {
    throw new TypeError('只接收年、月、日、时四柱干支对象');
  }
  return PILLARS.map(name => {
    if (!Object.hasOwn(pillars, name)) throw new TypeError(`缺少${name}柱`);
    return position(name, pillars[name], `${name}柱`);
  });
}

function natalContext(pillars) {
  const natal = natalPositions(pillars);
  return {
    关系: natal.flatMap((p, i) => natal.slice(i + 1).map(q => compare(p, q))),
    成局: newFormations([], natal),
  };
}

function analyzeLayers(pillars, decade, annual) {
  const natal = natalPositions(pillars);
  const luck = decade === null ? null : position('运', decade, '大运');
  const year = position('岁', annual, '流年');
  const layers = luck ? [luck, year] : [year];
  const pairs = natal.flatMap(left => layers.map(right => compare(left, right)));
  if (luck) pairs.push(compare(luck, year));

  const dayStem = pillars.日[0];
  return {
    大运: luck && { 干支: decade, 十神: shiShen(dayStem, luck.stem) },
    流年: { 干支: annual, 十神: shiShen(dayStem, year.stem) },
    关系: pairs,
    成局: newFormations(natal, layers),
  };
}

module.exports = { analyzeLayers, natalContext };
