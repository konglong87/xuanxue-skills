'use strict';

function baziHistory({ plan, method, flow }) {
  const source = `证据来源：日柱${plan.pillars[2].gz}与岁运表。${plan.boundary} 换日，${method.label}，流年以立春为界。`;
  function lookup(year) {
    const flow = plan.years[year];
    if (flow?.age === null) return { facts: '出生前，不作个人岁运对照。', canJump: false };
    if (!flow) return null;
    const period = method.periods.find(p => p.years.includes(year));
    const decade = period ? `${period.gz}大运` : '不在本法大运范围内';
    const links = flow.links?.join('、') ?? '未知';
    return { canJump: true, facts: `${decade} · ${flow.gz}流年 · 岁干十神：${flow.god} · 与日支关系：${links || '无列示关系'}` };
  }

  return { source, year: flow.year, lookup };
}
module.exports = { baziHistory };
