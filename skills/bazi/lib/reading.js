'use strict';
const { PILLARS } = require('../../../core/ganzhi');
const { TREND } = require('../../../core/ganzhi/structure-usage');
const { historySection } = require('../../_shared/history-check');
const { readingSummary, beforeBirthSummary } = require('../../_shared/reading-summary');
const { evidenceCharts } = require('./evidence');

const { GUIDE, QUESTIONS } = require('./layer-guide');
const list = items => items.join('、') || '未见';

function summaryFor(chart, { 日主, 旺衰 }, layers, nearBoundary) {
  if (!layers[0].facts) return beforeBirthSummary(nearBoundary);
  const { 年份, 天干十神 } = chart.目标流年;
  const support = 旺衰.倾向 === TREND.OPEN ? '现有线索还不足以判断它的强弱' : `结合季节和其他干支来看，它${旺衰.倾向}`;
  return readingSummary({
    nearBoundary,
    takeaway: `主盘以「${日主.五行}」为参照，${support}。这说的是盘里五行的关系，不是你的能力强弱。`,
    how: `先看“旺衰”一节的正反两面。${年份}年的「${天干十神}」只用来选下面这个问题，不预测结果。`,
    check: `${QUESTIONS[天干十神]}再找一次结果不同的经历，看当时哪些条件变了。`,
  });
}

function yearSection(chart, layers) {
  const f = chart.目标流年;
  const paragraphs = [];
  const grouped = new Map();
  for (const { method, position, facts } of layers) {
    if (!grouped.has(position)) grouped.set(position, { methods: [], facts });
    grouped.get(position).methods.push(method);
  }
  for (const [position, { methods, facts }] of grouped) {
    paragraphs.push(`${methods.join('、')}：${position}。`);
    if (!facts) {
      paragraphs.push('这一年早于出生年，不作个人岁运解读。');
      continue;
    }
    const links = facts.links.map(([a, b, rule]) => `${a}与${b}见${rule}`);
    paragraphs.push(`核对${facts.count}组柱位，${links.join('；') || '未见表内干合或地支关系'}。`);
    paragraphs.push(facts.groups.length ? `相比原局，新凑齐的三支有：${facts.groups.join('；')}。同支出现在不同柱位时会分别列出，不重复加权。` :
      '本次对照没有新增完整的三合或三会。');
    for (const [id, witness] of facts.signals) {
      const [meaning, limit] = GUIDE[id];
      paragraphs.push(`${id}｜${witness}。${meaning}复核：${limit}`);
    }
  }
  if (layers.some(row => row.facts)) {
    paragraphs.push(`以立春为界，${f.年份}年岁干${f.天干}对日主为${f.天干十神}。${QUESTIONS[f.天干十神]}再找一次情况相反的例子，对照当时可用的时间、支持与约束。`);
  }
  paragraphs.push('大运按年份分段，不细分交运当天。干合只说明两干配对，三支齐备也不直接判合化，更不能据此推定事情一定发生。');
  return { title: `${f.年份} ${f.干支}年 · 原局与岁运`, paragraphs };
}

function sectionsFor({ chart, structure, layers, label, facts }, includeSummary = false) {
  const { 四柱结果: raw, 命盘详情: detail } = chart;
  const { 日主, 月令, 通根, 透干, 旺衰, 格局, 取用 } = structure;
  const roots = 通根.map(r => `${r.柱}支${r.地支}藏${r.干}（${r.类型}）`);
  const shown = 透干.map(t => `${t.干}透在${t.透出.join('、')}干`);
  const count = detail.五行统计.明八字[日主.五行];
  const evidence = 旺衰.倾向 === TREND.WEAK ? ['克泄耗', '生扶'] : ['生扶', '克泄耗'];
  const nearBoundary = Boolean(raw.真太阳时信息?.临界提示?.length);
  const intro = includeSummary ? summaryFor(chart, structure, layers, nearBoundary) : [];
  if (raw.termRisk && includeSummary) intro.unshift(raw.termRisk.message);
  if (!includeSummary && nearBoundary) intro.push('时间校正接近边界，先核实出生记录精度。');
  const basis = (conclusion, ...groups) => ({
    scope: `${label} · ${structure.换日} 换日`, conclusion,
    rows: groups.flat().map(({ label, claim }) => ({ label, ...claim })),
  });
  const year = layers[0].facts ? `岁干${chart.目标流年.天干}为${chart.目标流年.天干十神}` : '仅核对历年干支';
  return [
    { title: `${label} · ${structure.换日} 换日`,
      evidence: basis(`日主${日主.天干}${日主.五行}，时干为${detail.四柱.时.天干十神}`, facts.policy, facts.pillars, facts.day, facts.gods),
      paragraphs: [
        ...intro,
        `按${raw.采用规则.useTrueSolar ? '真太阳时' : '民用时间'}排日时。年、月、日、时依次是${PILLARS.map(k => raw[k]).join('、')}。以日干${日主.天干}为观察点，日主属${日主.五行}，时干${raw.时[0]}对应${detail.四柱.时.天干十神}。`,
        `明八字中${日主.五行}出现${count}次。这个数只描述组成；判断强弱还要看季节和根气。${月令.月支}月本气${月令.本气}${月令.五行}，对日主为${月令.十神}。`,
        `通根看地支所藏是否和日主同五行：${list(roots)}。透干看藏干是否也出现在年、月、时干：${list(shown)}。`,
      ],
    },
    { title: `旺衰为什么${旺衰.倾向 === TREND.OPEN ? '保留判断' : '倾向' + 旺衰.倾向}`,
      evidence: basis(`旺衰${旺衰.倾向}，核对月令与干支`, facts.strength, facts.month, facts.pillars, facts.gods, facts.counts),
      paragraphs: [
        `${evidence[0]}一侧的依据：${list(旺衰.证据)}。`,
        `另一侧的反证（${evidence[1]}）：${list(旺衰.反证)}。${月令.日主时令 === '死' ? '“死”在这里仅指五行时令，不指生命或健康。' : ''}`,
        `${旺衰.限制.join('；')}。`,
      ],
    },
    { ...yearSection(chart, layers), evidence: basis(year, facts.annual, layers[0].facts ? facts.day : [], facts.cycles) },
    { title: '格局候选与三种取用',
      evidence: basis(`${月令.月支}月本气${月令.本气}为${月令.十神}`, facts.month, facts.pillars, facts.gods),
      paragraphs: [
        ...格局.候选.map(p => `${p.名称}列为候选，是因为${p.依据}。还要${p.复核}。`),
        `${[...格局.制化线索, ...格局.限制].join('；')}。`,
        ...['扶抑', '调候', '通关'].map(key => `${key}：${[...取用[key].依据, 取用[key].限制].join('；')}。`),
        `${取用.分歧.join('；')}。`,
      ],
    },
  ];
}

function reading(result, { includeSummary = true } = {}) {
  const [main, alternate] = evidenceCharts(result);
  const sections = sectionsFor(main, includeSummary);
  if (alternate) {
    sections[0].paragraphs.unshift('两种换日口径得出不同日柱。静态图使用主盘，后文另列对照盘，不跨盘合并证据。');
    sections.push(...sectionsFor(alternate));
  }
  if (result.flowCalendar && main.layers[0].facts) {
    const { year, months } = result.flowCalendar;
    sections.push({ title: `${year} 年 · 十二节月`, paragraphs: [
      '固定 UTC+8，以交节时刻为起点，不按农历初一换月。流日按所选换日点切分，交节当天可能跨两个节月。',
      ...months.map(m => `${m.term} · ${m.gz}月：${m.start} 至 ${m.end} 前。${m.termRisk?.message || ''}`),
    ] });
  }
  const history = historySection(result.history, [
    '按事业、关系、学习、资源或其他主题选一个过去年份，先写当时可观察的事实。',
    '若标记为支持或反例，请补一条相反经历，避免只挑符合的记忆。',
  ]);
  if (history) sections.push(history);
  return sections;
}
module.exports = { reading };
