'use strict';

const { chartModel } = require('./visuals/model');
const { themeParagraphs, TEN_GOD_GUIDES } = require('./interaction');
const { readingSummary } = require('../../_shared/reading-summary');

// 以观察者的口吻发问，不替另一方描述感受或动机。
const QUESTIONS = Object.freeze({
  比肩: '一起做决定时，我有没有给对方和自己同样多的发言空间？',
  劫财: '两人都想主导时，我愿意把哪一步交给对方独立决定？',
  食神: '我花心思安排的照顾，是对方说过想要的，还是我自己喜欢的？',
  伤官: '我提出改进意见前，有没有先问对方现在想听建议还是想被倾听？',
  偏财: '临时多出一段空闲时，我会先问彼此的意愿，还是直接安排活动？',
  正财: '我在意的是分工平均，还是说好的事能按时做到？两者冲突时怎么选？',
  七杀: '遇到催促时，我能否说出自己需要多久考虑，而不是先答应下来？',
  正官: '我理解的约定，哪些是双方说清楚的，哪些只是我以为的规矩？',
  偏印: '我需要先独处整理思绪时，有没有说清什么时候可以接着谈？',
  正印: '上次我需要支持时，有没有具体说出想被安慰，还是想一起想办法？',
});
const ELEMENTS = Object.freeze(['木', '火', '土', '金', '水']);
const links = (same, relations) => [...(same ? ['同支'] : []), ...relations];
const asList = items => items.join('、') || '未见所列关系';

function summaryFor({ sides }) {
  const [a, b] = sides.map(side => TEN_GOD_GUIDES[side.god].title);
  const focus = a === b ? `双方都可以从「${a}」谈起。同一个话题，两个人的需要也可能不同。` :
    `甲方可以从「${a}」谈起，乙方可以从「${b}」谈起。两种视角不代表谁对谁错。`;
  return readingSummary({
    nearBoundary: sides.some(side => side.warning),
    takeaway: focus,
    how: '这里只看第一组换日结果。读“十神互看”时，各自回答自己的问题，不替对方下结论。',
    check: '如果双方都愿意，选同一次共同决定，各自说说当时最希望对方做什么。听完先复述，请对方确认。',
  });
}

function guide(model) {
  const count = model.views.length;
  const source = model.injected ? '未指定目标年，系统按当前年份选取' : '双方共同对照的年份为';
  const choice = count > 1 ? `图页有${count}组换日组合，静态图只画第一组。请分别切换甲乙两方的换日时刻，每次只读对应的一组，不跨组借用日柱或累计关系。` :
    '这次只有一组换日结果。图页中，甲方在行，乙方在列，点开交叉格可以核对两根柱子。';
  return { title: '先分清两个人的视角', paragraphs: [
    ...model.views[0].sides.filter(s => s.termNotice).map(s => `${s.label}：${s.termNotice}`),
    ...summaryFor(model.views[0]),
    `甲乙只表示资料顺序，不代表性别。${choice}`,
    `${source}${model.year}年，流年以立春为界。先在“婚恋信号”看各自原局，再对照“十神互看”和“四柱交互”。前者是各自盘内的记录，跨盘的十神不能替换原局配偶星。`,
  ] };
}

function spousePosition(item) {
  const [first, ...others] = item.位置;
  if (!first) return `${item.十神}未见`;
  const position = first.层 === '藏干' ? `${first.柱}支${first.地支}所藏的${first.干}` : `${first.柱}干${first.干}`;
  return `${item.十神}${others.length ? '可见于' : '见于'}${position}`;
}

function individual(person, side) {
  const { 配偶星, 夫妻宫关系 } = person.marriageSignals;
  const source = person.source === 'calculation' ? '主派' : '另一派';
  const warning = side.warning ? '时间校正有临界提示，请先核实记录精度。' : '';
  const stars = 配偶星.位置.map(spousePosition).join('，');
  const annual = 夫妻宫关系.目标流年;
  const relation = annual.关系.length ? `见${asList(annual.关系)}` : '未见所查的刑冲合害';
  return `${side.label}按${source}排盘，采用${side.solar}，日柱${person.pillars.日}，夫妻宫取日支${side.palace}。${warning}` +
    `按传统配偶星查原局，${stars}。${person.annual.干支}年，年干对这位日主为${person.annual.天干十神}，年支${annual.地支}与日支${relation}。`;
}

function perspective(direction, observer, other, gods) {
  const month = gods.find(item => item.柱 === '月');
  const hidden = month.藏干[0];
  return `${direction}，以${observer.master}日主看${other.master}日主，生克关系为“${observer.movement}”，十神为${observer.god}。` +
    `同一视角看对方月柱，月干${month.天干}为${month.十神}，月支${month.地支}所藏的${hidden.干}为${hidden.十神}。` +
    `${observer.label}可以问自己：${QUESTIONS[observer.god]}`;
}

function interaction(c) {
  const house = c.夫妻宫关系;
  const branchLinks = links(house.同支, house.关系);
  const stem = c.日主关系.天干五合.成立 ? '两日干构成天干五合，只记配对，不推合化' : '两日干未见天干五合';
  const facts = `${stem}。两方夫妻宫分别是${house.甲方}和${house.乙方}，${branchLinks.length ? `日支之间见${asList(branchLinks)}` : '日支之间未见所列关系'}。`;
  if (branchLinks.length > 1) return facts + '这些标记可以并存。回想一次目标一致、做法却不同的经历：具体是从哪一步开始需要重新商量的？';
  if (house.同支 || house.关系.includes('六合')) return facts + '选一次双方都说“可以”的安排，各自写下具体时间和分工。两张纸上的意思一样吗？';
  if (house.关系.length) return facts + '回想一次临时改计划却配合得很顺利的经历。当时是谁先说明了变化，又怎样给另一方留下选择？';
  return facts + '空白不表示不合。上次意见不同的时候，双方能否在不催促的情况下商量出一个都能接受的方案？';
}

function crossExample(pairs) {
  const others = pairs.filter(p => p.甲柱 !== '日' || p.乙柱 !== '日');
  const labels = p => [...(p.天干五合.成立 ? ['干合'] : []), ...links(p.同支, p.地支关系)];
  // 固定取一个非日对日的例格，不统计“吉凶”或把重复干支当成多份证据。
  const cell = others.find(p => labels(p).length > 1) || others.find(p => labels(p).length) || others[0];
  return `再看交互矩阵的甲方${cell.甲柱}柱${cell.甲干支}与乙方${cell.乙柱}柱${cell.乙干支}，这一格${labels(cell).length ? '标有' : ''}${asList(labels(cell))}。它描述的是这两个柱位，不是对夫妻宫的第二次判定。`;
}

function elements(counts) {
  const name = ELEMENTS.find(key => counts.甲方[key] !== counts.乙方[key]);
  if (!name) return '两方的明五行计数逐项相同，也不能由此认定彼此的需要相同。';
  return `例如，明五行中的${name}，甲方有${counts.甲方[name]}处，乙方有${counts.乙方[name]}处。这样的差异不能说明谁需要由谁来补足。`;
}

function variantReading(variant, view, index) {
  const { personA, personB, compatibility: c } = variant;
  const [a, b] = view.sides;
  return {
    title: `第${index + 1}组换日：甲方${a.boundary}，乙方${b.boundary}`,
    paragraphs: [
      individual(personA, a), individual(personB, b),
      perspective('甲看乙', a, b, c.互看十神.甲看乙),
      perspective('乙看甲', b, a, c.互看十神.乙看甲),
      interaction(c), crossExample(c.跨盘四柱), elements(c.五行对照),
      ...themeParagraphs(variant.interaction),
    ],
  };
}

function reading(result) {
  // 沿用图页的双侧校验和完整组合检查；不读取原始输入或转述临界提示原文。
  const model = chartModel(result);
  const sections = result.variants.map((variant, i) => variantReading(variant, model.views[i], i));
  return [guide(model), ...sections, {
    title: '用一次真实的分歧核验', paragraphs: [
      '双方愿意时，各选一次最近的分歧，只写自己听到的原话、当时的需要和希望对方下次做的一件小事。交换后先复述，问一句：“我理解得对吗？”允许对方纠正，也可以暂时不谈。',
      '再找一个反例：同样的安排，哪一次相处得很轻松？如果差别在于提前通知，可以约好下一次变动时先发一句说明，再给出两个可选时间。一周后各自说说这样做是否有用，没用就换办法。',
      '配偶星、桃花和红鸾天喜属于传统查表结果，未见不等于缺少机会。五行只数四干与四支的本五行，不含藏干，不加权，也不据此判断旺衰。没有双方的实际反馈，就不足以判断相处质量。',
    ],
  }];
}

module.exports = { reading };
