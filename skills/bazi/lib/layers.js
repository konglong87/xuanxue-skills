'use strict';
const { PILLARS, analyzeLayers } = require('../../../core/ganzhi');
const { deepFreeze } = require('../../_shared/lib/objects');

const LABEL = Object.freeze({ 年: '年柱', 月: '月柱', 日: '日柱', 时: '时柱', 运: '大运', 岁: '流年' });
const outside = (year, school) => year < school.出生年份 ? '出生前' :
  year < school.大运[0].起始年份 ? '尚未起运' : '超出八步大运';

function makeProjection(chart) {
  const pillars = Object.fromEntries(PILLARS.map(k => [k, chart.四柱结果[k]]));
  const cache = new Map();
  return (decade, annual) => {
    const key = `${decade || ''}:${annual}`;
    if (!cache.has(key)) {
      const dto = analyzeLayers(pillars, decade, annual);
      const values = { ...pillars, 运: decade, 岁: annual };
      const describe = k => `${LABEL[k]}${values[k]}`;
      const links = dto.关系.flatMap(p => {
        const labels = [...(p.干合 ? ['天干五合'] : []), ...p.地支];
        return labels.length ? [[describe(p.甲), describe(p.乙), labels.join('、')]] : [];
      });
      const groups = dto.成局.map(g => `${g.柱位.map(describe).join('、')}：${g.类型} ${g.局}`);
      cache.set(key, { links, groups, count: dto.关系.length });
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
    return { method: school.折算法, position, facts };
  }));
}
module.exports = { makeProjection, targetLayers };
