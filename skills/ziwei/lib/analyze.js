'use strict';
const { birthChart } = require('../../../core/ziwei');
const { normalizeRequest, annualFor, annualEvidence, projectFrame, selectView } = require('./annual');
const { explain } = require('./insight');
const { REQUIRED_FIELDS } = require('../../../core/ziwei/birth-input');
const { disclaimerFor, EVIDENCE_RULES } = require('../../_shared/safety');
const { debuglog, isDeepStrictEqual } = require('node:util');
const { standardReport } = require('../../_shared/report');
const { normalizeHistory } = require('../../_shared/history-check');
const debug = debuglog('ziwei');
const originals = new WeakSet();

const QUESTIONS = Object.freeze({
  birthDate: '请补充公历出生日期（YYYY-MM-DD，本版支持 1900–2100 年）。',
  birthTime: '请补充出生地民用时间（HH:mm[:ss]）。',
  longitude: '请补充出生地经度（东经为正、西经为负）。',
  'utcOffsetMinutes|standardMeridian': '请补充出生当日 UTC 偏移分钟或标准经线，不能猜测历史时区或夏令时。',
  gender: '请补充性别（male 或 female），用于大限顺逆。',
});
const DISCLAIMER = Object.freeze(disclaimerFor('命理', '婚恋', '财经'));
const TOPICS = Object.freeze({ 命宫: '自我与资源', 夫妻宫: '关系互动', 官禄宫: '事业角色', 财帛宫: '财务习惯' });
const LIMITS = Object.freeze([
  '闰月仅支持同月口径，四化仅支持 traditional 表；其他流派尚未实现，不能据此给出唯一裁决。',
  '亮度缺表留空；不排流月流日、额外流曜、飞星与小限。未起限不补造童限。',
]);
function missingFields(input) {
  return normalizeRequest(input).missing;
}

// 年界不改变换算日。同一日界的两个年界组合只提示一次，不把对照盘风险算到主盘上。
function lunarNoticeFor(result) {
  const variants = [result, ...result.alternatives];
  const affected = variants.filter(v => v.calendar.lunarRisk);
  if (!affected.length) return;
  const { calendar: { lunarRisk }, policies } = affected[0];
  const scope = affected.length === variants.length ? '主盘和全部对照盘'
    : `${policies.dayBoundary}换日的${result.calendar.lunarRisk ? '主盘和对照盘' : '对照盘（不含主盘）'}`;
  debug('农历换算提示：%s，涉及 %d 个口径', lunarRisk.code, affected.length);
  return `${scope}：${lunarRisk.message}${lunarRisk.advice}`;
}

function signalFor(frame, name, topic) {
  const view = selectView(frame, { branch: frame.palaces.find(p => p.name === name).branch });
  const { focus, allies, opposite } = view;
  const note = explain(view);
  const stars = focus.stars.map(s => `${s.name}${s.light ? `（${s.light}）` : ''}${s.change ? `化${s.change}` : ''}`).join('、');
  const describe = p => p.name + p.branch;
  return { 主题: topic,
    算出: `${name}位于${focus.gz}，本盘所列星曜为${stars || '无'}；三方为${allies.map(describe).join('、')}，对宫为${describe(opposite)}`,
    依据: `按已排出的 advanced.宫位[${focus.index}].三方四正 回查各宫，按宫位索引和星名逐层核对四化。`,
    可供判读: note.combo + note.relations + note.layers, 核验: note.check, 限制: note.limit };
}
function analyze(input = {}, options) {
  const { history: requestedHistory, ...sourceInput } = input;
  const history = normalizeHistory(requestedHistory);
  const normalized = normalizeRequest(sourceInput, options);
  if (normalized.missing.length) {
    return standardReport({ status: 'needs_input', input: { ...normalized.input, ...(normalized.targetYear === undefined ? {} : { targetYear: normalized.targetYear }), options: normalized.policies }, missing: normalized.missing,
      questions: normalized.missing.map(field => ({ field, question: QUESTIONS[field] })), boundaries: DISCLAIMER });
  }
  const result = birthChart(normalized.input, normalized.policies);
  if (result.verification.status !== 'passed') throw new Error('紫微验证未通过，停止判读');
  const lunarNotice = lunarNoticeFor(result);
  const chart = result.calculation;
  const advanced = annualFor(result, normalized.targetYear);
  const frame = projectFrame(advanced);
  const report = standardReport({
    input: { ...result.input, history, targetYear: advanced.目标年, targetYearSource: normalized.targetYear === undefined ? 'reference-or-birth' : 'user', policies: result.policies, calendar: result.calendar },
    calculated: [
      { 算出: `采用农历日期${result.calendar.lunar.中文}`, 依据: '先校正出生墙钟时间，再按换日口径移动完整日期，最后公历转农历。' },
      { 算出: `命宫${chart.命身.命宫}、身宫${chart.命身.身宫}、${chart.五行局.name}`, 依据: chart.规则.palaces },
      { 算出: `紫微在${chart.安星.紫微宫位}、天府在${chart.安星.天府宫位}`, 依据: chart.规则.stars },
      { 算出: `生年四化：${chart.安星.四化.map(t => `${t.星曜}${t.四化}`).join('、')}`, 依据: chart.规则.transformations },
      ...annualEvidence(advanced),
    ],
    evidence: [
      { 算出: result.policies, 依据: '年界可选农历新年或立春瞬间；日界可选23:00或00:00，不能沿用未声明的八字默认值。' },
      { 算出: result.verification, 依据: '已支持的四种年界/日界组合均复算；结构校验不等同于外部独立验证。' },
      ...EVIDENCE_RULES.map(rule => ({ 算出: '标准判读规则', 依据: rule })),
    ],
    interpretation: Object.entries(TOPICS).map(([name, topic]) => signalFor(frame, name, topic)),
    actions: [
      '把宫位主题与真实经历核对，记录支持与不支持的证据。',
      '对 supplement.alternatives 中 differs 为 true 的完整对照盘分别解读，不得跨盘拼接星曜。',
      '深入婚恋或事业财运可转对应技能；领域技能尚未自动接入紫微增强，不从单一符号替用户决定。',
    ],
    boundaries: [...(lunarNotice ? [lunarNotice] : []), ...(result.calendar.trueSolar?.warnings || []), ...DISCLAIMER, ...LIMITS],
    supplement: { skill: 'ziwei', version: 3, advanced, calculation: chart, rules: chart.规则说明, history,
      ...(lunarNotice && { lunarNotice }),
      alternatives: result.alternatives, verification: result.verification },
  });
  // standardReport deep-freezes this exact object. Never trust a copy just because its flags say passed.
  originals.add(report);
  debug('主盘判读完成：%d 个主题', report.可供判读.length);
  return report;
}

function verifiedReport(report) {
  if (originals.has(report)) return report;
  const { policies, calendar, targetYearSource, history, ...request } = report?.输入口径 || {};
  const supplied = report?.supplement;
  const failed = new Error('紫微主盘、对照盘或年运数据未通过一致性校验');
  if (report?.status !== 'ready' || !policies || !calendar || !Number.isInteger(request.targetYear) ||
      !supplied?.advanced || supplied.verification?.status !== 'passed') throw failed;
  // Replay only imported data, with its saved target (even if originally defaulted), never today's clock.
  const fresh = analyze({ ...request, ...(history ? { history } : {}) }, policies);
  const { 年运表, ...snapshot } = supplied.advanced;
  if (fresh.status !== 'ready' || !isDeepStrictEqual(calendar, fresh.输入口径.calendar) ||
      !isDeepStrictEqual(policies, fresh.输入口径.policies) ||
      !isDeepStrictEqual({ ...supplied, advanced: snapshot }, fresh.supplement) ||
      (年运表 !== undefined && !isDeepStrictEqual(年运表, fresh.supplement.advanced.年运表))) throw failed;
  debug('重载报告校验通过，使用同一主盘的完整年运表');
  return fresh;
}
module.exports = { DISCLAIMER, REQUIRED_FIELDS, analyze, missingFields, verifiedReport };
