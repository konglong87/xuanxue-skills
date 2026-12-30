'use strict';

const { deepFreeze } = require('../../_shared/lib/objects');

const CONNECTIVE_RELATIONS = Object.freeze(['同支', '六合', '暗合']);
const NEGOTIATION_RELATIONS = Object.freeze(['六冲', '相刑', '相害', '相破']);
const PILLAR_NAMES = Object.freeze(['年', '月', '日', '时']);

const TEN_GOD_GUIDES = Object.freeze({
  比肩: Object.freeze({
    title: '并肩决策',
    support: '可以先并列表达各自方案，再共同决定下一步。',
    conflict: '双方都坚持自身节奏时，协商容易被听成争主导权。',
    question: '最近一次共同决定中，双方是否都完整说出了自己的方案？',
  }),
  劫财: Object.freeze({
    title: '资源与主导权',
    support: '共同承担时可以明确谁负责哪一步，减少临场争抢。',
    conflict: '时间、金钱或决定权的边界若未说清，容易出现互相代替。',
    question: '下一件需要共同承担的事，哪些部分可以由一方独立决定？',
  }),
  食神: Object.freeze({
    title: '照顾与舒适',
    support: '可以把照顾落实成具体安排，让对方知道怎样回应最有帮助。',
    conflict: '一方自认为体贴的安排，可能没有先确认对方是否需要。',
    question: '最近一次照顾对方时，你是否先问过对方想要什么？',
  }),
  伤官: Object.freeze({
    title: '表达与改进',
    support: '能够指出问题并提出新做法，适合把意见转成可执行选项。',
    conflict: '改进意见若缺少确认，可能被听成否定或挑错。',
    question: '提出建议前，双方是否先确认这次需要倾听还是需要方案？',
  }),
  偏财: Object.freeze({
    title: '弹性与安排',
    support: '可以为关系保留弹性，临时出现机会时一起调整计划。',
    conflict: '临时安排或资源分配若没有提前说明，容易造成落差。',
    question: '下次临时改变计划时，是否先给对方说明和选择时间？',
  }),
  正财: Object.freeze({
    title: '承诺与分工',
    support: '适合把承诺写成明确时间、责任和完成标准。',
    conflict: '对落实的重视若变成单方面考核，容易让沟通失去余地。',
    question: '双方对同一件事的完成标准，是否已经用同样的话说清楚？',
  }),
  七杀: Object.freeze({
    title: '压力与应对',
    support: '遇到紧急事项时可以快速分工，先处理眼前问题。',
    conflict: '催促和高压表达可能压缩对方的考虑空间。',
    question: '遇到急事时，双方能否说出各自需要的考虑时间和支持方式？',
  }),
  正官: Object.freeze({
    title: '规则与约定',
    support: '适合把双方认可的边界写成可重复执行的约定。',
    conflict: '一方默认的规矩若未经过共同确认，可能被另一方感到受限。',
    question: '当前最重要的一条关系规则，是双方明确同意的还是一方自行推定的？',
  }),
  偏印: Object.freeze({
    title: '独处与换位',
    support: '可以给彼此整理思绪的缓冲，再约定继续谈话的时间。',
    conflict: '暂时抽离若没有交代何时回来，可能被理解成回避。',
    question: '需要独处时，是否同时说明了何时可以继续沟通？',
  }),
  正印: Object.freeze({
    title: '安抚与支持',
    support: '适合先确认对方想被安慰、被倾听还是一起解决问题。',
    conflict: '支持若变成替对方做决定，可能减少对方的自主空间。',
    question: '对方需要支持时，双方是否先说清希望得到的支持类型？',
  }),
});

const LIMITATIONS = Object.freeze({
  dayMaster: '日主十神只描述一方看另一方的关系位置，不能替代双方各自原局的配偶星。',
  palace: '日支关系只保留所查关系并允许并存，不能据此判断关系质量或事件结果。',
  pillars: '16 组柱位是逐格的干支关系坐标，不能当作事件数量、发生时间或强弱排名。',
  tenGods: '十神互看保留显干与藏干层次，属于观察角度，不能改写另一方的四柱。',
  elements: '明五行只数四干与四支的本五行，不含藏干、不加权，也不推出谁应补足谁。',
  boundary: '每组结论只对应当前甲方与乙方的换日组合，不能跨组合拼接。',
});

function source(path, value, role) {
  return { path, value, role };
}

function list(items) {
  return items.length ? items.join('、') : '未见所列关系';
}

function relationText(cell) {
  return [
    ...(cell.天干五合.成立 ? ['干合'] : []),
    ...(cell.同支 ? ['同支'] : []),
    ...cell.地支关系,
  ];
}

function relationEvidence(cell, index) {
  const relations = relationText(cell);
  return {
    index: index + 1,
    甲柱: cell.甲柱,
    乙柱: cell.乙柱,
    甲干支: cell.甲干支,
    乙干支: cell.乙干支,
    关系: relations,
    连接线索: relations.filter(item => item === '干合' || CONNECTIVE_RELATIONS.includes(item)),
    重协商线索: relations.filter(item => NEGOTIATION_RELATIONS.includes(item)),
    依据: [
      source(`compatibility.跨盘四柱[${index}].甲柱`, cell.甲柱, '柱位'),
      source(`compatibility.跨盘四柱[${index}].乙柱`, cell.乙柱, '柱位'),
      source(`compatibility.跨盘四柱[${index}].甲干支`, cell.甲干支, '原局'),
      source(`compatibility.跨盘四柱[${index}].乙干支`, cell.乙干支, '原局'),
      source(`compatibility.跨盘四柱[${index}].关系`, relations, '关系'),
    ],
  };
}

function item(id, text, evidence, direction) {
  return { id, text, direction, 依据: evidence };
}

function dayMasterTheme(c) {
  const directions = [
    ['甲看乙', c.日主关系.甲看乙, '甲方'],
    ['乙看甲', c.日主关系.乙看甲, '乙方'],
  ];
  const support = [];
  const conflict = [];
  const evidence = [];
  directions.forEach(([direction, relation, observer]) => {
    const god = relation.十神;
    const rule = TEN_GOD_GUIDES[god];
    const refs = [
      source(`compatibility.日主关系.${direction}.生克`, relation.生克, '生克'),
      source(`compatibility.日主关系.${direction}.十神`, god, '十神'),
    ];
    evidence.push(...refs);
    support.push(item(`${direction}-support`, `${observer}看乙方日主为${relation.生克}、${god}，可把“${rule.title}”中的做法先变成双方都能执行的步骤：${rule.support}`, refs, direction));
    conflict.push(item(`${direction}-conflict`, `${observer}看乙方日主为${relation.生克}、${god}，同一主题的提醒是：${rule.conflict}`, refs, direction));
  });
  return {
    id: 'day-master',
    title: '日主互动：主导、回应与空间',
    summary: '双方日主分别从两个方向观察，十神含义随观察方变化。',
    支持面: support,
    冲突面: conflict,
    核验问题: directions.map(([direction, relation]) => TEN_GOD_GUIDES[relation.十神].question),
    限制: [LIMITATIONS.dayMaster, LIMITATIONS.boundary],
    依据: evidence,
  };
}

function palaceTheme(c) {
  const house = c.夫妻宫关系;
  const relations = [
    ...(house.同支 ? ['同支'] : []),
    ...house.关系,
  ];
  const refs = [
    source('compatibility.夫妻宫关系.甲方', house.甲方, '甲方日支'),
    source('compatibility.夫妻宫关系.乙方', house.乙方, '乙方日支'),
    source('compatibility.夫妻宫关系.同支', house.同支, '同支'),
    source('compatibility.夫妻宫关系.关系', house.关系, '日支关系'),
  ];
  const support = relations.filter(item => item === '同支' || CONNECTIVE_RELATIONS.includes(item))
    .map(name => item(`palace-support-${name}`, `夫妻宫日支${name}，可以把已有的靠近感落实为具体的时间、分工或回应方式。`, refs, '夫妻宫'));
  const conflict = relations.filter(name => NEGOTIATION_RELATIONS.includes(name))
    .map(name => item(`palace-conflict-${name}`, `夫妻宫日支${name}，需要把分歧落到具体议题，再确认双方都接受的调整步骤。`, refs, '夫妻宫'));
  if (!support.length) support.push(item('palace-support-none', '夫妻宫未见所列连接关系，仍可从现实中的共同安排找出可复用的相处方式。', refs, '夫妻宫'));
  if (!conflict.length) conflict.push(item('palace-conflict-none', '夫妻宫未见所列重协商关系，空白不等于无需沟通，仍应以实际经历核对。', refs, '夫妻宫'));
  return {
    id: 'palace',
    title: '夫妻宫互动：靠近方式与重协商点',
    summary: `甲方日支为${house.甲方}，乙方日支为${house.乙方}，${list(relations)}。`,
    支持面: support,
    冲突面: conflict,
    核验问题: ['选一次双方都认可的安排，分别写下时间、分工和变动处理方式，再比较两份记录是否一致。'],
    限制: [LIMITATIONS.palace, LIMITATIONS.boundary],
    依据: refs,
  };
}

function pillarTheme(c) {
  const grid = c.跨盘四柱.map(relationEvidence);
  const connective = grid.filter(cell => cell.连接线索.length);
  const negotiation = grid.filter(cell => cell.重协商线索.length);
  const evidence = grid.flatMap(cell => cell.依据);
  const cellText = cell => `甲方${cell.甲柱}柱${cell.甲干支}与乙方${cell.乙柱}柱${cell.乙干支}见${list(cell.关系)}`;
  const support = connective.length
    ? connective.map(cell => item(`pillar-support-${cell.index}`, `${cellText(cell)}，可作为共同议题的切入点，先核对双方如何理解这件事。`, cell.依据, `${cell.甲柱}×${cell.乙柱}`))
    : [item('pillar-support-none', '16 组柱位未见所列连接线索，可直接以现实中的共同目标和分工做核验。', evidence, '16组柱位')];
  const conflict = negotiation.length
    ? negotiation.map(cell => item(`pillar-conflict-${cell.index}`, `${cellText(cell)}，适合提前说明变化、保留选择，并约定如何重新商量。`, cell.依据, `${cell.甲柱}×${cell.乙柱}`))
    : [item('pillar-conflict-none', '16 组柱位未见所列重协商线索，仍不能据此推断相处没有分歧。', evidence, '16组柱位')];
  return {
    id: 'pillars',
    title: '16 组柱位互动：连接与重协商',
    summary: `甲乙四柱逐格保留，共有${grid.length}组柱位，${connective.length}组出现连接线索，${negotiation.length}组出现重协商线索。`,
    支持面: support,
    冲突面: conflict,
    核验问题: ['从上面的具体柱位中选一格，找一件现实中相似的安排，记录当时谁先说明、谁保留了选择，以及结果如何。'],
    限制: [LIMITATIONS.pillars, LIMITATIONS.boundary],
    依据: evidence,
    柱位证据: grid,
  };
}

function tenGodTheme(c) {
  const directions = [
    ['甲看乙', c.互看十神.甲看乙, '甲方'],
    ['乙看甲', c.互看十神.乙看甲, '乙方'],
  ];
  const rows = directions.flatMap(([direction, pillars, observer]) => pillars.map((pillar, index) => ({
    direction,
    observer,
    pillar,
    index,
    依据: [
      source(`compatibility.互看十神.${direction}[${index}].柱`, pillar.柱, '柱位'),
      source(`compatibility.互看十神.${direction}[${index}].天干`, pillar.天干, '显干'),
      source(`compatibility.互看十神.${direction}[${index}].十神`, pillar.十神, '显干十神'),
      ...pillar.藏干.map((hidden, hiddenIndex) => source(
        `compatibility.互看十神.${direction}[${index}].藏干[${hiddenIndex}].十神`, hidden.十神, '藏干十神')),
    ],
  })));
  const support = [];
  const conflict = [];
  rows.forEach(row => {
    const visible = TEN_GOD_GUIDES[row.pillar.十神];
    const target = row.direction === '甲看乙' ? '乙方' : '甲方';
    support.push(item(`ten-god-support-${row.direction}-${row.index}`, `${row.observer}看${target}${row.pillar.柱}柱显干为${row.pillar.天干}、${row.pillar.十神}，可从“${visible.title}”先问清对方需要的支持方式。`, row.依据, row.direction));
    conflict.push(item(`ten-god-conflict-${row.direction}-${row.index}`, `${row.observer}看${target}${row.pillar.柱}柱显干为${row.pillar.天干}、${row.pillar.十神}，若直接代入自己的理解，可能忽略对方对这件事的实际定义。`, row.依据, row.direction));
  });
  return {
    id: 'ten-gods',
    title: '双方十神互看：支持语言与边界',
    summary: '双方分别以自己的日干查看对方四柱显干和藏干，保留甲看乙、乙看甲两个方向。',
    支持面: support,
    冲突面: conflict,
    核验问题: directions.map(([direction, pillars, observer]) => {
      const gods = [...new Set(pillars.map(pillar => pillar.十神))];
      const questions = gods.map(god => TEN_GOD_GUIDES[god].question);
      return `${observer}${direction === '甲看乙' ? '看乙' : '看甲'}出现${gods.join('、')}时，先从这些问题中选一条向自己核对：${questions[0]}`;
    }),
    限制: [LIMITATIONS.tenGods, LIMITATIONS.boundary],
    依据: rows.flatMap(row => row.依据),
    十神证据: rows,
  };
}

function elementsTheme(c) {
  const differences = Object.keys(c.五行对照.甲方).filter(name => c.五行对照.甲方[name] !== c.五行对照.乙方[name]);
  const refs = [
    source('compatibility.五行对照.甲方', c.五行对照.甲方, '甲方明五行'),
    source('compatibility.五行对照.乙方', c.五行对照.乙方, '乙方明五行'),
  ];
  const summary = differences.length
    ? `明五行计数有差异的项目为${differences.join('、')}，只作为双方表达和安排的观察入口。`
    : '两方明五行计数逐项相同，仍需用现实互动核对彼此的需要。';
  return {
    id: 'elements',
    title: '明五行对照：节奏差异的观察入口',
    summary,
    支持面: [item('elements-support', '可以把明五行差异转成具体的作息、表达和分工问题，逐项询问而不替对方下结论。', refs, '五行对照')],
    冲突面: [item('elements-conflict', '明五行计数不能直接说明谁应补足谁，也不能把数量差异改写成相处好坏。', refs, '五行对照')],
    核验问题: ['选一个最近反复出现的生活安排，分别写下自己的节奏和需要，再协商一个一周内可试行的做法。'],
    限制: [LIMITATIONS.elements, LIMITATIONS.boundary],
    依据: refs,
  };
}

function buildInteractionReading({ personA, personB, compatibility }) {
  if (!compatibility || !personA || !personB) throw new TypeError('深度判读需要双方独立快照和 compatibility');
  const interactionThemes = [
    dayMasterTheme(compatibility),
    palaceTheme(compatibility),
    pillarTheme(compatibility),
    tenGodTheme(compatibility),
    elementsTheme(compatibility),
  ];
  const limits = [...new Set(interactionThemes.flatMap(theme => theme.限制))];
  return deepFreeze({
    version: '0.5.1',
    interactionThemes,
    limitations: limits,
    sourceBoundary: {
      personA: 'personA.pillars 与 personA.marriageSignals 来自甲方独立排盘快照。',
      personB: 'personB.pillars 与 personB.marriageSignals 来自乙方独立排盘快照。',
      comparison: 'compatibility 只读取当前变体的双方四柱，跨盘不回写任一方原局。',
    },
  });
}

function themeParagraphs(reading) {
  return reading.interactionThemes.flatMap(theme => [
    `${theme.title}。${theme.summary}`,
    `支持面：${theme.支持面.map(item => item.text).join('；')}`,
    `冲突面：${theme.冲突面.map(item => item.text).join('；')}`,
    `核验问题：${theme.核验问题.join('；')}`,
    `限制：${theme.限制.join('；')}`,
  ]);
}

module.exports = {
  buildInteractionReading,
  themeParagraphs,
  TEN_GOD_GUIDES,
  CONNECTIVE_RELATIONS,
  NEGOTIATION_RELATIONS,
  PILLAR_NAMES,
};
