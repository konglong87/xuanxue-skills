'use strict';
const { analyzeLayers, natalContext } = require('./layers');
const { canggan, wuxingOf } = require('./basic');
const { PILLARS } = require('./constants');
const { deepFreeze } = require('../_shared/objects');

// IDs are shared by the compact projection, browser and printable reader.
const RULE = deepFreeze({
  NATAL: '原局已齐', DECADE: '大运补齐', ANNUAL: '流年补齐', EITHER: '运岁各自可补', BOTH: '运岁共同补齐',
  MIXED: '同柱合与牵制', ROOT: '根支受冲', MONTH: '月支受冲', DAY: '日支受冲',
  MULTIPLE: '一干多合', STEM: '天干配对', LINK: '地支相联', TENSION: '地支牵制', NONE: '未见两柱关系',
});
const TENSION = new Set(['六冲', '相害', '相刑', '相破']);
const BOND = new Set(['六合', '暗合']);

// Positions can repeat a branch already in the natal chart. Use minimal sufficient
// witnesses, not merely the presence of 运 and 岁 in one arbitrary triple.
function formationSignals(original, additions) {
  const groups = new Map();
  for (const { 类型, 局, 柱位 } of [...original, ...additions]) {
    if (!groups.has(局)) groups.set(局, { 类型, witnesses: new Map() });
    const mask = 柱位.filter(k => !PILLARS.includes(k)).join('');
    const { witnesses } = groups.get(局);
    if (!witnesses.has(mask)) witnesses.set(mask, 柱位);
  }
  const signals = [];
  for (const [局, { 类型, witnesses: w }] of groups) {
    const single = ['运', '岁'].filter(k => w.has(k));
    const keys = w.has('') ? [''] : single.length ? single : ['运岁'];
    const id = keys.length === 2 ? RULE.EITHER : { '': RULE.NATAL, 运: RULE.DECADE, 岁: RULE.ANNUAL, 运岁: RULE.BOTH }[keys[0]];
    signals.push({ id, 组合: 类型 + 局, 依据: keys.map(key => w.get(key)) });
  }
  return signals;
}

function mixedSignal(original, added) {
  const all = [...original, ...added];
  const related = (pair, key) => pair.地支.some(v => key.has(v));
  for (const pair of added) {
    for (const position of [pair.甲, pair.乙]) {
      const others = all.filter(p => p.甲 === position || p.乙 === position);
      const bond = related(pair, BOND) ? pair : others.find(p => related(p, BOND));
      const pressure = related(pair, TENSION) ? pair : others.find(p => related(p, TENSION));
      if (bond && pressure && (bond === pair || pressure === pair)) {
        return { id: RULE.MIXED, 柱位: position, 关系: [...new Set([bond, pressure])] };
      }
    }
  }
  return null;
}

function stemSignal(original, pairs) {
  const matches = pairs.filter(p => p.干合);
  if (!matches.length) return null;
  const all = [...matches, ...original.filter(p => p.干合)];
  for (const pair of matches) {
    for (const key of [pair.甲, pair.乙]) {
      const shared = all.filter(p => p.甲 === key || p.乙 === key);
      if (shared.length > 1) return { id: RULE.MULTIPLE, 柱位: key, 关系: shared };
    }
  }
  return { id: RULE.STEM, 关系: matches };
}

function clashSignals(pillars, pairs) {
  const signals = [];
  const dayElement = wuxingOf(pillars.日[0]);
  for (const p of pairs) {
    if (!PILLARS.includes(p.甲) || !p.地支.includes('六冲')) continue;
    const root = canggan(pillars[p.甲][1]).find(r => wuxingOf(r.gan) === dayElement);
    if (root) signals.push({ id: RULE.ROOT, 关系: [p], 藏干: root.gan });
    if (p.甲 === '月' || p.甲 === '日') signals.push({ id: p.甲 === '月' ? RULE.MONTH : RULE.DAY, 关系: [p] });
  }
  return signals;
}

function makeLayerReader(pillars) {
  const original = deepFreeze(natalContext(pillars));
  const natal = Object.fromEntries(PILLARS.map(k => [k, pillars[k]]));
  return (decade, annual) => {
    const layers = analyzeLayers(natal, decade, annual);
    const pairs = layers.关系;
    const signals = formationSignals(original.成局, layers.成局);
    const mixed = mixedSignal(original.关系, pairs);
    if (mixed) signals.push(mixed);
    signals.push(...clashSignals(natal, pairs));
    const stem = stemSignal(original.关系, pairs);
    if (stem) signals.push(stem);
    if (!signals.some(s => s.关系)) {
      const pair = pairs.find(p => p.地支.length);
      signals.push(pair ? { id: pair.地支.some(k => TENSION.has(k)) ? RULE.TENSION : RULE.LINK, 关系: [pair] }
        : { id: RULE.NONE });
    }
    return { layers, signals };
  };
}
module.exports = { RULE, makeLayerReader };
