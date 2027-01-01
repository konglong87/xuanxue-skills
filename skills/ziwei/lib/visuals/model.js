'use strict';
const { deepFreeze } = require('../../../../core/_shared/objects');
const { DISCLAIMER_BASE } = require('../../../_shared/safety');
const { projectHistory } = require('../../../_shared/history-view');
const { verifiedReport } = require('../analyze');
const { projectFrame, selectView } = require('../annual');

// Row-major coordinates of the traditional square; the four central cells are reserved.
const GRID = ['巳午未申', '辰  酉', '卯  戌', '寅丑子亥'].join('');

// Project computed facts explicitly. Never serialize the input, calendar, other plans or report text.
function chartModel(result) {
  const { supplement, 输入口径 } = verifiedReport(result);
  const { calculation: chart, advanced: dto } = supplement;
  const frame = projectFrame(dto, { timeline: true });
  const policy = chart.采用规则;
  const policyNote = [policy.yearBoundary === 'lichun' ? '立春年界' : '春节年界',
    policy.dayBoundary === '23:00' ? '23 时换日' : '零时换日', policy.useTrueSolar ? '真太阳时' : '民用时', '虚岁'];
  if (输入口径.calendar.trueSolar?.warnings?.length) policyNote.push('临界时间待核');
  if (supplement.alternatives.some(p => p.differs)) policyNote.push('另有分盘');
  if (supplement.lunarNotice) {
    const scope = 输入口径.calendar.lunarRisk ? '主盘' : '仅对照盘';
    policyNote.push(`${scope}有历法分歧，可能影响宫位，请先核验`);
  }
  return deepFreeze({
    ...frame,
    history: projectHistory(supplement),
    ...(supplement.lunarNotice && { lunarNotice: supplement.lunarNotice }),
    policy: policyNote.join(' · '),
    body: chart.命身.身宫,
    bureau: chart.五行局.name,
    palaces: frame.palaces.map(p => {
      const cell = GRID.indexOf(p.branch);
      const d = dto.大限.find(item => item.宫位索引 === p.index);
      return { ...p, x: cell % 4, y: Math.floor(cell / 4), ages: `${d.起始虚岁}–${d.结束虚岁}` };
    }),
    disclaimer: DISCLAIMER_BASE[0],
  });
}

module.exports = { chartModel, selectView };
