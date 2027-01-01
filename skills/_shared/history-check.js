'use strict';

const { deepFreeze, isPlainObject } = require('./lib/objects');

const RULES = deepFreeze({
  version: 1, max: 24, years: [1900, 2100],
  domains: { career: '事业', relationship: '关系', study: '学习', resource: '资源', health: '健康', other: '其他' },
  marks: { support: '支持', counter: '反例', mixed: '混合', unknown: '未知' },
});
const DOMAINS = Object.freeze(Object.keys(RULES.domains));
const ASSESSMENTS = Object.freeze(Object.keys(RULES.marks));
const { max: MAX_CHECKS, years: YEAR_RANGE } = RULES;

// Compiled into both offline viewers. The CLI and JSON importer share one allowlist.
function validateHistory(value, rules, plain) {
  const { max, years: [min, end], marks, domains, version } = rules;
  if (!plain(value) || !Array.isArray(value.checks) || value.checks.length > max) {
    throw new Error(`history 必须是包含最多 ${max} 条 checks 的普通对象`);
  }
  if (Object.keys(value).some(k => k !== 'version' && k !== 'checks') ||
      (Object.hasOwn(value, 'version') && value.version !== version)) throw new Error('history 版本或字段不受支持');
  const identities = new Set();
  const checks = value.checks.map((check, index) => {
    if (!plain(check)) throw new Error(`history.checks[${index}] 必须是普通对象`);
    if (Object.keys(check).some(key => !['year', 'domain', 'assessment'].includes(key))) {
      throw new Error(`history.checks[${index}] 含未声明字段`);
    }
    const { year, domain, assessment } = check;
    if (!Number.isInteger(year) || year < min || year > end) throw new Error(`history.checks[${index}].year 必须是 ${min}~${end} 的整数`);
    if (typeof domain !== 'string' || !Object.hasOwn(domains, domain)) throw new Error(`history.checks[${index}].domain 无效`);
    if (typeof assessment !== 'string' || !Object.hasOwn(marks, assessment)) throw new Error(`history.checks[${index}].assessment 无效`);
    const identity = `${year}:${domain}`;
    if (identities.has(identity)) throw new Error(`history 不得重复 ${identity}`);
    identities.add(identity);
    return { year, domain, assessment };
  });
  return { version, checks };
}

function normalizeHistory(value) {
  return value === undefined ? null : deepFreeze(validateHistory(value, RULES, isPlainObject));
}

function assessmentText(assessment) {
  return {
    support: '用户标记为支持，仍需保留反例。',
    counter: '用户标记为反例，仍需核对当时口径和事件范围。',
    mixed: '用户标记为混合，不能压缩成单一结论。',
    unknown: '用户暂未判断，保持未知。',
  }[assessment];
}

function historySection(history, prompts = []) {
  if (!history) return null;
  const rows = history.checks.map(({ year, domain, assessment }) =>
    `${year} · ${domain} · ${assessment}：${assessmentText(assessment)}`);
  return {
    title: '历史经历回溯 · 用户自标记',
    paragraphs: [
      '以下记录只表达用户对历史经历的初步标记，不是系统对现实事件的验证，也不代表预测准确率。',
      ...(rows.length ? rows : ['暂无回溯记录。']),
      ...prompts,
      '请同时记录一条支持和一条相反经历，并核对出生时间、时区、年界、换日和目标年份口径。',
    ],
  };
}

module.exports = { RULES, validateHistory, ASSESSMENTS, DOMAINS, MAX_CHECKS, YEAR_RANGE, historySection, normalizeHistory };
