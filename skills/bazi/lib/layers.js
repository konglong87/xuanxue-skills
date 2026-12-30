'use strict';
const { PILLARS, RULE, makeLayerReader } = require('../../../core/ganzhi');
const { deepFreeze } = require('../../_shared/lib/objects');

const debug = require('node:util').debuglog('xuanxue');
const LABEL = Object.freeze({ 年: '年柱', 月: '月柱', 日: '日柱', 时: '时柱', 运: '大运', 岁: '流年' });
const outside = (year, school) => year < school.出生年份 ? '出生前' :
  year < school.大运[0].起始年份 ? '尚未起运' : '超出八步大运';

function evidence(signal, describe) {
  const { id, 组合, 依据, 关系, 藏干 } = signal;
  if (组合) return [id, `${组合}：${依据.map(keys => keys.map(describe).join('、')).join('；')}`];
  if (!关系) return [id, '未见干合或表内地支关系'];
  const pairs = 关系.map(p => {
    const relation = [RULE.STEM, RULE.MULTIPLE].includes(id) ? '天干五合' : p.地支.join('、');
    return `${describe(p.甲)}与${describe(p.乙)}见${relation}`;
  });
  return [id, pairs.join('；') + (藏干 ? `，${describe(关系[0].甲)}藏${藏干}` : '')];
}

function makeProjection(chart) {
  const pillars = Object.fromEntries(PILLARS.map(k => [k, chart.四柱结果[k]]));
  const read = makeLayerReader(pillars);
  const cache = new Map();
  return (decade, annual) => {
    const key = `${decade || ''}:${annual}`;
    if (!cache.has(key)) {
      const { layers: dto, signals } = read(decade, annual);
      const values = { ...pillars, 运: decade, 岁: annual };
      const describe = k => `${LABEL[k]}${values[k]}`;
      const links = dto.关系.flatMap(p => {
        const labels = [...(p.干合 ? ['天干五合'] : []), ...p.地支];
        return labels.length ? [[describe(p.甲), describe(p.乙), labels.join('、')]] : [];
      });
      const groups = dto.成局.map(g => `${g.柱位.map(describe).join('、')}：${g.类型} ${g.局}`);
      // Each annual pair counts once even if it has multiple branch and stem markers.
      const annualCount = dto.关系.filter(p => p.乙 === '岁' && (p.干合 || p.地支.length)).length;
      cache.set(key, { links, groups, annualCount, count: dto.关系.length, signals: signals.map(s => evidence(s, describe)) });
    }
    return cache.get(key);
  };
}

function targetLayers(chart) {
  const flow = chart.目标流年;
  const project = makeProjection(chart);
  return deepFreeze(chart.起运大运.起运流派.map(school => {
    const p = school.大运.find(d => d.起始年份 <= flow.年份 && d.结束年份 >= flow.年份);
    const position = p ? `${p.起始年份}–${p.结束年份} ${p.干支}大运` : outside(flow.年份, school);
    const facts = flow.年份 < school.出生年份 ? null : project(p?.干支 ?? null, flow.干支);
    debug('bazi: layers pairs=%d signals=%d', facts?.count || 0, facts?.signals.length || 0);
    return { method: school.折算法, position, facts };
  }));
}
module.exports = { makeProjection, targetLayers };
