'use strict';

const { deepFreeze } = require('./lib/objects');

const STATUS = Object.freeze({ SAME: 'same', DIFFERENT: 'different', INDEPENDENT: 'independent', UNKNOWN: 'unknown' });
function normalizeDayBoundary(value) {
  return { 'zi-hour': '23:00', midnight: '00:00' }[value] || value;
}
function comparePolicy(a, b) {
  if (a === undefined || a === null || b === undefined || b === null) return STATUS.UNKNOWN;
  return a === b ? STATUS.SAME : STATUS.DIFFERENT;
}
function row(id, title, status, bazi, ziwei, basis) {
  return { id, title, status, bazi, ziwei, basis };
}
function policyOf(bazi, ziwei) {
  const bp = bazi?.calculation?.四柱结果?.采用规则;
  const zp = ziwei?.输入口径?.policies;
  return {
    dayBoundary: row('day-boundary', '换日口径', comparePolicy(normalizeDayBoundary(bp?.dayBoundary), normalizeDayBoundary(zp?.dayBoundary)),
      normalizeDayBoundary(bp?.dayBoundary) ?? null, normalizeDayBoundary(zp?.dayBoundary) ?? null, '两套技能的输入政策分别保留'),
    trueSolar: row('true-solar', '真太阳时', comparePolicy(bp?.useTrueSolar, zp?.useTrueSolar),
      bp?.useTrueSolar ?? null, zp?.useTrueSolar ?? null, '两套技能分别记录是否启用真太阳时'),
    targetYear: row('target-year', '目标年份', comparePolicy(bazi?.input?.targetYear, ziwei?.输入口径?.targetYear),
      bazi?.input?.targetYear ?? null, ziwei?.输入口径?.targetYear ?? null, '只比较显式或注入后的目标年份'),
    annualEvidence: row('annual-evidence', '年度证据', STATUS.INDEPENDENT,
      bazi?.calculation?.目标流年?.干支 ?? null, ziwei?.算出?.find?.(item => new RegExp(`^${ziwei?.输入口径?.targetYear}(?:年|\\s)`).test(String(item?.算出 || '')))?.算出 ?? null,
      '八字的岁运关系和紫微的宫位、四化属于不同证据体系，不能合并成同一结论'),
  };
}
function crossSystemAudit({ bazi, ziwei }) {
  if (bazi?.status !== 'ready' || ziwei?.status !== 'ready') {
    return deepFreeze({ status: 'needs_input', rows: [], limitations: ['两个技能都需要先取得 ready 结果。'] });
  }
  const policies = policyOf(bazi, ziwei);
  const rows = Object.values(policies);
  return deepFreeze({
    status: 'ready',
    version: 1,
    rows,
    summary: {
      same: rows.filter(item => item.status === STATUS.SAME).length,
      different: rows.filter(item => item.status === STATUS.DIFFERENT).length,
      independent: rows.filter(item => item.status === STATUS.INDEPENDENT).length,
      unknown: rows.filter(item => item.status === STATUS.UNKNOWN).length,
    },
    limitations: [
      '跨体系一致只说明输入政策或标签相同，不证明现实事件相同。',
      '年度证据保留为 independent，不把八字和紫微的术语拼接成预测。',
      '没有用户历史记录时，不输出现实经历结论。',
    ],
  });
}
module.exports = { STATUS, crossSystemAudit, normalizeDayBoundary, policyOf };
