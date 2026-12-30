'use strict';
const { analyzeStructure } = require('../../../core/ganzhi/structure');
const { deepFreeze } = require('../../_shared/lib/objects');
const debug = require('node:util').debuglog('xuanxue');

function structureFor({ 四柱结果: { 年, 月, 日, 时, 采用规则 } }) {
  const structure = analyzeStructure({ 年, 月, 日, 时 });
  debug('bazi: structure evaluated, day boundary %s', 采用规则.dayBoundary);
  return deepFreeze({ 换日: 采用规则.dayBoundary, ...structure });
}

// Reused by both reports and the offline view. Never promote a candidate to an event.
function explanation({ 月令, 通根, 透干, 旺衰, 格局, 取用 }) {
  const list = items => items.join('、') || '未见';
  return [
    ['月令', `${月令.月支}月，本气${月令.本气}${月令.五行}，对应${月令.十神}。${月令.日主时令 === '死' ? '“死”仅为时令术语，不指生命或健康。' : ''}`],
    ['通根', list(通根.map(r => `${r.柱}支${r.地支}藏${r.干}（${r.类型}）`))],
    ['透干', list(透干.map(r => `${r.干}透${r.透出.join('、')}干`))],
    [`旺衰·${旺衰.倾向}`, 旺衰.限制.join('；')],
    ['依据', list(旺衰.证据)], ['反证', list(旺衰.反证)],
    ...格局.候选.map(c => [`候选·${c.名称}`, `${c.依据}；${c.复核}。`]),
    ['格局限制', [...格局.制化线索, ...格局.限制].join('；')],
    ...['扶抑', '调候', '通关'].map(key => [key, [...取用[key].依据, 取用[key].限制].join('；')]),
    ['取用分歧', 取用.分歧.join('；')],
    ['如何核验', '先核实时间和换日口径。记录一条支持和一条相反的现实经历；没有证据时保留判断。'],
  ];
}
module.exports = { structureFor, explanation };
