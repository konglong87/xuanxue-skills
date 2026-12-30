'use strict';

const { isPlainObject } = require('../_shared/objects');
const { chartDetails } = require('./chart');
const { shengke } = require('./basic');
const { shiShen } = require('./shishen');
const { ganHe, relation } = require('./relation');

const PILLARS = Object.freeze(['年', '月', '日', '时']);
const RULES = Object.freeze({
  日主关系: '以观察方日干为基准，按五行生克及阴阳同异取对方日干的十神；五合只记配对，不断合化。',
  夫妻宫关系: '各取本盘日支。跨盘逐柱查六合、六冲、相刑、相害、相破、暗合，可并存；同支另记。',
  互看十神: '分别以本人日干查对方四柱显干和藏干，保留柱位和藏气层次，不替代本人原局配偶星。',
  五行对照: '只数各自四干与四支本五行，不含藏干，不加权，不据此断旺衰或补缺。',
});

function perspective(master, other) {
  return {
    生克: shengke(master.五行, other.五行),
    十神: shiShen(master.天干, other.天干),
  };
}

function crossGods(stem, pillars) {
  return PILLARS.map(柱 => {
    const { 天干, 地支, 藏干 } = pillars[柱];
    return {
      柱, 天干, 地支, 十神: shiShen(stem, 天干),
      藏干: 藏干.map(({ 干, 类型 }) => ({ 干, 类型, 十神: shiShen(stem, 干) })),
    };
  });
}

// Keep coordinates even for repeated symbols or an empty relation lookup.
function comparePillars(a, b) {
  return PILLARS.flatMap(甲柱 => PILLARS.map(乙柱 => {
    const left = a[甲柱];
    const right = b[乙柱];
    return {
      甲柱, 乙柱, 甲干支: left.干支, 乙干支: right.干支,
      天干五合: ganHe(left.天干, right.天干),
      同支: left.地支 === right.地支,
      地支关系: relation(left.地支, right.地支),
    };
  }));
}

function compatibility(personA, personB) {
  if (!isPlainObject(personA) || !isPlainObject(personB)) throw new TypeError('双方四柱必须是普通对象');
  const a = chartDetails(personA);
  const b = chartDetails(personB);
  const pairs = comparePillars(a.四柱, b.四柱);
  const day = pairs.find(p => p.甲柱 === '日' && p.乙柱 === '日');
  return {
    日主关系: {
      甲方: a.日主, 乙方: b.日主, 天干五合: day.天干五合,
      甲看乙: perspective(a.日主, b.日主), 乙看甲: perspective(b.日主, a.日主),
    },
    夫妻宫关系: {
      甲方: a.四柱.日.地支, 乙方: b.四柱.日.地支, 同支: day.同支, 关系: day.地支关系,
    },
    互看十神: { 甲看乙: crossGods(a.日主.天干, b.四柱), 乙看甲: crossGods(b.日主.天干, a.四柱) },
    五行对照: { 甲方: a.五行统计.明八字, 乙方: b.五行统计.明八字 },
    跨盘四柱: pairs,
    依据: RULES,
  };
}

module.exports = { compatibility, PILLARS };
