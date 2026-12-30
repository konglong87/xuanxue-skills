const { marriageSignals } = require('../../../core/ganzhi/domains');
const { hehun } = require('../../../core/ganzhi/marriage');
const { analyze: analyzeBazi } = require('../../bazi/lib/analyze');
const {
  normalizeChart, 天干,
  REPORT_CONTRACT: QIMEN_REPORT_CONTRACT,
} = require('../../qimen/lib/chart');
const { EVIDENCE_RULES, REDLINES, disclaimerFor, FORBIDDEN_CLAIMS } = require('../../_shared/safety');
const { deepFreeze, isPlainObject } = require('../../_shared/lib/objects');
const { domainReport, publicPalace, uniquePalace, publicSymbol } = require('../../_shared/qimen-report');
const { MODE: PAIR_MODE, isPairInput, analyzePair, pairReport } = require('./pair');
const reportSections = modeSection => Object.freeze([
  '输入与口径',
  '八字婚恋信号',
  modeSection,
  '现实核验与行动',
  '流派与限制',
  '免责声明',
]);
const REPORT_SECTIONS = reportSections('奇门可选增强');

const REPORT_CONTRACT = deepFreeze({
  章节: [...REPORT_SECTIONS],
  disclaimer: [...disclaimerFor('婚恋')],
  evidenceRules: [...EVIDENCE_RULES],
  redlines: [...REDLINES.婚恋],
  禁止断语: FORBIDDEN_CLAIMS,
});
const PAIR_REPORT_CONTRACT = deepFreeze({
  ...REPORT_CONTRACT,
  章节: reportSections('双人互动主题'),
});
const QIMEN_SHARED_CONTRACT = deepFreeze({
  disclaimer: [...QIMEN_REPORT_CONTRACT.disclaimer],
  evidenceRules: [...QIMEN_REPORT_CONTRACT.evidenceRules],
  redlines: [...QIMEN_REPORT_CONTRACT.redlines],
  // 逐项浅拷贝：快照必须与 qimen 模块的常量互不共享引用
  禁止断语: QIMEN_REPORT_CONTRACT.禁止断语.map(item => ({ ...item })),
});

function pillarsOf(calculation) {
  const source = calculation.四柱结果;
  return { 年: source.年, 月: source.月, 日: source.日, 时: source.时 };
}

function palaceRef(palace) {
  return { 宫数: palace.宫数, 方向: palace.方向.value };
}

function locationsOf(chart, stem, field) {
  return chart.九宫
    .filter(palace => palace[field].status === 'confirmed' && palace[field].value === stem)
    .map(palaceRef);
}

function locationProblem(layer, role, stem, locations) {
  if (locations.length === 1) return null;
  return `${layer}中${role} ${stem} 出现 ${locations.length} 次，须唯一确认后才能比较宫位。`;
}

function samePalace(left, right) {
  return left.宫数 === right.宫数;
}

function stemPairing(chart, dayStem) {
  const partnerStem = hehun(dayStem).所合之干;
  const dayLocations = {
    天盘: locationsOf(chart, dayStem, '天盘干'),
    地盘: locationsOf(chart, dayStem, '地盘干'),
  };
  const partnerLocations = {
    天盘: locationsOf(chart, partnerStem, '天盘干'),
    地盘: locationsOf(chart, partnerStem, '地盘干'),
  };
  const problems = [
    locationProblem('天盘', '日干', dayStem, dayLocations.天盘),
    locationProblem('地盘', '日干', dayStem, dayLocations.地盘),
    locationProblem('天盘', '所合之干', partnerStem, partnerLocations.天盘),
    locationProblem('地盘', '所合之干', partnerStem, partnerLocations.地盘),
  ].filter(Boolean);
  const samePalacePairs = [];

  if (problems.length === 0) {
    if (samePalace(dayLocations.天盘[0], partnerLocations.地盘[0])) {
      samePalacePairs.push({
        日干层: '天盘', 所合干层: '地盘', 宫位: { ...dayLocations.天盘[0] },
      });
    }
    if (samePalace(dayLocations.地盘[0], partnerLocations.天盘[0])) {
      samePalacePairs.push({
        日干层: '地盘', 所合干层: '天盘', 宫位: { ...dayLocations.地盘[0] },
      });
    }
  }

  return {
    日干: dayStem,
    所合之干: partnerStem,
    状态: problems.length > 0 ? '不足' : (samePalacePairs.length > 0 ? '同宫' : '分宫'),
    日干宫位: dayLocations,
    所合之干宫位: partnerLocations,
    同宫组合: samePalacePairs,
    问题: problems,
  };
}

function unionPalace(chart) {
  const candidates = chart.九宫
    .filter(palace => palace.八神.status === 'confirmed' && palace.八神.value === '六合')
    .map(palaceRef);
  return {
    状态: candidates.length === 1 ? '已确认' : '不足',
    候选: candidates,
  };
}

function observedHarms(chart) {
  const observations = [];
  chart.九宫.forEach(palace => {
    const 宫位 = palaceRef(palace);
    ['天盘干', '地盘干'].forEach(field => {
      if (palace[field].status === 'confirmed' && palace[field].value === '庚') {
        observations.push({ 名称: '庚', 宫位: { ...宫位 }, 来源字段: field });
      }
    });
    if (palace.八神.status === 'confirmed' && palace.八神.value === '白虎') {
      observations.push({ 名称: '白虎', 宫位: { ...宫位 }, 来源字段: '八神' });
    }
    palace.标记.forEach(marker => {
      if (marker.名称.status !== 'confirmed') return;
      observations.push({
        名称: marker.名称.value,
        宫位: { ...宫位 },
        来源字段: '标记',
        provenance: { ...marker.provenance },
      });
    });
  });
  return observations;
}

function qimenContext(transcribed, dayStem, alternateDayStem) {
  const normalized = normalizeChart(transcribed);
  if (!normalized.safeChart || normalized.errors.length > 0) {
    return { status: 'degraded', errors: normalized.errors.map(error => ({ ...error })) };
  }
  const chart = normalized.safeChart;
  return {
    status: 'ready',
    输入来源: {
      类型: chart.来源.类型.value,
      名称: { ...chart.来源.名称 },
    },
    干合宫位: stemPairing(chart, dayStem),
    另一派干合宫位: alternateDayStem
      ? stemPairing(chart, alternateDayStem)
      : null,
    六合宫: unionPalace(chart),
    六害观察: observedHarms(chart),
    共享安全契约: QIMEN_SHARED_CONTRACT,
  };
}

function signalsOf(calculation, gender) {
  return marriageSignals(pillarsOf(calculation), {
    gender,
    targetGanzhi: calculation.目标流年.干支,
  });
}

function analyze(input, options) {
  if (!isPlainObject(input)) throw new Error('input 必须是非数组的普通对象');
  if (isPairInput(input)) return analyzePair(input, options, PAIR_REPORT_CONTRACT);
  const hasQimen = Object.prototype.hasOwnProperty.call(input, 'qimen');
  const { qimen, ...baziInput } = input;
  const bazi = analyzeBazi(baziInput, options);
  if (bazi.status !== 'ready') return bazi;

  const marriage = signalsOf(bazi.calculation, bazi.input.gender);
  const alternateMarriage = bazi.alternateCalculation
    ? signalsOf(bazi.alternateCalculation, bazi.input.gender)
    : null;
  const qimenEnhancement = hasQimen
    ? qimenContext(
      qimen,
      bazi.calculation.命盘详情.日主.天干,
      bazi.alternateCalculation?.命盘详情.日主.天干 ?? null,
    )
    : { status: 'not_provided' };

  return {
    status: 'ready',
    bazi,
    marriageSignals: marriage,
    alternateMarriageSignals: alternateMarriage,
    qimenEnhancement,
    analysisContext: {
      八字分析上下文: bazi.analysisContext,
      报告契约: REPORT_CONTRACT,
      奇门边界: '奇门仅使用 errors 为空的 safeChart；审计原词不进入判读，宫位缺失或重复时保留“不足”，不猜寄宫。',
    },
  };
}

function publicLocations({ 天盘, 地盘 }) {
  const heaven = uniquePalace(天盘);
  const earth = uniquePalace(地盘);
  return heaven && earth ? { 天盘: [heaven], 地盘: [earth] } : null;
}

function publicPair({ 日干层, 所合干层, 宫位 }) {
  const validLayers = (日干层 === '天盘' && 所合干层 === '地盘')
    || (日干层 === '地盘' && 所合干层 === '天盘');
  const palace = publicPalace(宫位);
  return validLayers && palace ? { 日干层, 所合干层, 宫位: palace } : null;
}

function publicPairing(pairing, label) {
  const { 日干, 所合之干, 状态 } = pairing;
  if (!天干.includes(日干) || !天干.includes(所合之干)) return { ...label, 状态: '不足' };
  const stems = { ...label, 日干, 所合之干 };
  if (!['同宫', '分宫'].includes(状态)) return { ...stems, 状态: '不足' };
  const 日干宫位 = publicLocations(pairing.日干宫位);
  const 所合之干宫位 = publicLocations(pairing.所合之干宫位);
  const 同宫组合 = pairing.同宫组合.map(publicPair);
  if (!日干宫位 || !所合之干宫位 || 同宫组合.includes(null)) return { ...stems, 状态: '不足' };
  return { ...stems, 状态, 日干宫位, 所合之干宫位, 同宫组合 };
}

function projectQimen(qimen, labels) {
  const { 六合宫, 六害观察 } = qimen;
  const union = 六合宫.状态 === '已确认' && uniquePalace(六合宫.候选);
  return {
    干合宫位: publicPairing(qimen.干合宫位, labels.main),
    另一派干合宫位: labels.alternate && publicPairing(qimen.另一派干合宫位, labels.alternate),
    六合宫: union ? { 状态: '已确认', 候选: [union] } : { 状态: '不足' },
    六害观察: 六害观察.flatMap(({ 名称, 来源字段, 宫位 }) => {
      const signal = publicSymbol(来源字段, 名称, 宫位);
      return signal ? [{ 名称, 来源字段, 宫位: signal.宫位 }] : [];
    }),
  };
}

function toStandardReport(result) {
  if (result?.mode === PAIR_MODE) return pairReport(result);
  return domainReport(result, {
    main: result?.marriageSignals,
    alternate: result?.alternateMarriageSignals,
    projectReady: projectQimen,
    interpretation: ['婚恋信号只形成互动倾向与现实核验假设。'],
    actions: ['结合真实互动记录核对期待、边界和沟通方式。'],
  });
}

module.exports = {
  REPORT_CONTRACT,
  REPORT_SECTIONS,
  analyze,
  toStandardReport,
};
