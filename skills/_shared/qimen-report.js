'use strict';

const { standardReport } = require('./report');
const { ERROR_LIMITS, REPORT_CONTRACT, 九宫方位, 标记 } = require('../qimen/lib/chart');

// 只保留需要用户定位的公开问题。审计子字段统一定位到所属单元，不转发 message。
const PUBLIC_CODES = new Set([
  'invalid_chart', 'invalid_palaces', 'palace_count', 'palace_count_exceeded', 'invalid_palace',
  'missing_direction', 'duplicate_direction', 'missing_markers', 'marker_count_exceeded',
  'invalid_marker', 'missing_value', 'unknown_value', 'unreadable_value', 'uncertain_value',
  'text_too_long', 'control_character', 'unexpected_field', 'unexpected_fields_truncated',
  'errors_truncated',
]);
const PUBLIC_PATHS = [
  /^(?:来源(?:\.(?:名称|类型))?|月令|值符|值使|九宫|\$errors\[truncated\])$/,
  /^九宫\[\d\](?:\.(?:方向|天盘干|地盘干|八门|九星|八神))?$/,
  /^九宫\[\d\]\.标记(?:\[\d{1,2}\](?:\.名称)?)?$/,
];
const PRIVATE_SUFFIX = /\.(?:raw|source|school|\$unexpected\[(?:\d+|truncated)\])$/;

function publicIssue({ path, code }) {
  const field = typeof path === 'string' ? path.replace(PRIVATE_SUFFIX, '') : '';
  return {
    path: PUBLIC_PATHS.some(pattern => pattern.test(field)) ? field : '$',
    code: PUBLIC_CODES.has(code) ? code : 'invalid_field',
  };
}

function publicPalace(palace) {
  const { 宫数, 方向 } = palace || {};
  if (!Number.isInteger(宫数) || !方向 || 九宫方位[宫数 - 1] !== 方向) return null;
  return { 宫数, 方向 };
}

function uniquePalace(candidates) {
  return candidates?.length === 1 ? publicPalace(candidates[0]) : null;
}

// 领域只会引用这些已确认的符号；按来源字段配对检查，避免把虎标记当成白虎八神。
const SYMBOLS_BY_FIELD = new Map([
  ['天盘干', ['戊', '庚']], ['地盘干', ['戊', '庚']],
  ['八门', ['生门', '开门', '景门']], ['八神', ['六合', '玄武', '白虎']], ['标记', 标记],
]);

function publicSymbol(来源字段, 符号, palace) {
  if (!SYMBOLS_BY_FIELD.get(来源字段)?.includes(符号)) return null;
  const 宫位 = publicPalace(palace);
  return 宫位 && { 来源字段, 符号, 宫位 };
}

function projectEnhancement(enhancement, projectReady, labels) {
  if (!enhancement || enhancement.status === 'not_provided') return null;
  if (enhancement.status !== 'ready' || enhancement.errors?.length) {
    const errors = Array.isArray(enhancement.errors) ? enhancement.errors : [];
    return { status: 'degraded', errors: errors.slice(0, ERROR_LIMITS.MAX_PUBLIC_ERRORS).map(publicIssue) };
  }
  return { status: 'ready', ...projectReady(enhancement, labels) };
}

// 八字证据的 source 是计算路径，不是外部盘审计来源。显式保留其语义，不混用同名键。
function researchEvidence(research) {
  return (research?.证据包 || []).map(({ id, source, status, fields, rule }) => ({
    id, 计算路径: source, status, fields, rule,
  }));
}

function domainReport(result, { main, alternate, projectReady, interpretation, actions }) {
  if (result?.status !== 'ready') {
    return standardReport({
      status: result?.status || 'needs_input',
      input: result?.input,
      missing: result?.missing || [],
      questions: result?.questions || [],
      boundaries: result?.analysisContext?.报告契约?.disclaimer || [],
    });
  }

  const { bazi, analysisContext: { 报告契约: contract } } = result;
  const labels = {
    main: { 派别: '主派', dayBoundary: bazi.calculation.四柱结果.采用规则.dayBoundary },
    alternate: alternate && { 派别: '另一派', dayBoundary: bazi.alternateCalculation.四柱结果.采用规则.dayBoundary },
  };
  const calculated = alternate
    ? [{ ...main, ...labels.main }, { ...alternate, ...labels.alternate }]
    : [main];
  const enhancement = projectEnhancement(result.qimenEnhancement, projectReady, labels);
  if (enhancement) calculated.push({ 奇门增强: enhancement });

  const qimen = enhancement?.status === 'ready' ? REPORT_CONTRACT : null;
  return standardReport({
    input: bazi.input,
    calculated,
    evidence: [
      ...new Set([...contract.evidenceRules, ...(qimen?.evidenceRules || [])]),
      bazi.research?.一致性校验,
      ...researchEvidence(bazi.research),
    ].filter(Boolean),
    interpretation,
    actions,
    boundaries: [...new Set([...(bazi.calculation.四柱结果.真太阳时信息?.临界提示 || []),
      ...contract.disclaimer, ...(qimen?.disclaimer || [])])],
  });
}

module.exports = { domainReport, publicPalace, uniquePalace, publicSymbol };
