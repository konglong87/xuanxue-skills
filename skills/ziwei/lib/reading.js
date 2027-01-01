'use strict';

const { verifiedReport } = require('./analyze');
const { historySection } = require('../../_shared/history-check');
const { readingSummary } = require('../../_shared/reading-summary');
const { annualFor, projectFrame, selectView } = require('./annual');
const { explain, combination, topics: TOPICS, cues: CUES } = require('./insight');

const policy = p => `${p.yearBoundary === 'lichun' ? '立春' : '春节'}年界、${p.dayBoundary}换日`;
const place = p => `${p.宫名}（${p.天干}${p.地支}）`;

function summaryFor(dto, nearBoundary) {
  const { 宫名, 地支, 四化 } = dto.流年;
  const layers = dto.当前大限 ? '把平时、这十年和这一年分开看' : '图上没有这一年的十年阶段记录，只比较平时和当年';
  const example = 四化.find(item => item.宫名 === 宫名);
  const question = example ? `例如，图中「化${example.四化}」提示你问：${CUES[example.四化]}？` : '哪一步跟平时不同？换个场合还会这样吗？';
  return readingSummary({
    nearBoundary,
    takeaway: `${dto.目标年}年可以从「${TOPICS[宫名]}」入手。这个话题来自流年命宫所在的格子，不表示会发生某件事。`,
    how: `在图上找地支「${地支}」的${宫名}，${layers}。`,
    check: `挑一件和「${TOPICS[宫名]}」有关的小事，写下原计划和实际做法。${question}`,
  });
}

function lifeReading(dto, note) {
  const body = dto.宫位.find(p => p.身宫);
  const bodyNote = body.命宫 ? '命身同宫，可以对照同一件事里的想法和做法' :
    `身宫落在${place(body)}，可以从${TOPICS[body.宫名]}中找一个实际行动，对照当初的打算`;
  return { title: '命宫与身宫：想法怎样变成行动', paragraphs: [
    note.combo, `${bodyNote}。星名旁的小字是亮度，空白表示未收录。`,
    `看命宫的三方四正。${note.relations}`, note.check,
  ] };
}

function dailyReading(frame) {
  const byName = name => frame.palaces.find(p => p.name === name);
  const opposite = p => frame.palaces.find(other => other.branch === p.opposite);
  const couple = byName('夫妻宫'), money = byName('财帛宫');
  const work = opposite(couple);
  return { title: '星曜组合：把两组对宫放回日常', paragraphs: [
    combination(couple), combination(work),
    `夫妻宫与${work.name}相对。找一次临时任务打乱共同安排的经历：介意的是计划改变，还是直到最后才知道？下次先说清最晚确认时间和备选方案，再看分歧是否减少。`,
    combination(money),
    `财帛宫与${opposite(money).name}相对。选一笔为了省时间而花的钱，记下原本想腾出多少时间、实际省了多少、最后用在了哪里。若总被新任务占满，再评估这笔开销。`,
  ] };
}

function periodNote(dto) {
  const d = dto.当前大限;
  if (d) return `第${d.序号}大限${d.顺逆}，覆盖虚岁${d.起始虚岁}至${d.结束虚岁}，大限命宫落在本命${d.宫名}（${d.天干}${d.地支}）`;
  const first = dto.大限[0];
  return dto.目标年 < first.起始年 ? `尚未起限，首限从虚岁${first.起始虚岁}开始，不补造童限` :
    '已超出十二大限的排表范围，不沿用末限';
}

function layerReading(chart, dto) {
  const { 当前大限: decade, 流年: flow } = dto;
  const list = items => items.map(t => `${t.星曜}化${t.四化}在${t.宫名}`).join('，');
  return { title: `${dto.目标年}年：沿着图上的四化读`, paragraphs: [
    `下面的落点都用本命宫名，便于在同一张图上找星。按生年干${chart.输入.生年干}查本命四化：${list(dto.本命四化)}。`,
    `目标年为虚岁${dto.虚岁}，${periodNote(dto)}。` + (decade ?
      `以限宫天干${decade.天干}查大限四化：${list(decade.四化)}。` : '这一年只读本命与流年两层。'),
    `${flow.天干}${flow.地支}年以年支${flow.地支}安流年命宫，落在本命${flow.宫名}。以年干${flow.天干}查流年四化：${list(flow.四化)}。年份只作对照，不推具体交限日。`,
  ] };
}

function overlayReading(dto, note) {
  const layers = [['本命', dto.本命四化], ['大限', dto.当前大限?.四化], ['流年', dto.流年.四化]];
  const byStar = new Map();
  for (const [name, items] of layers) {
    for (const item of items || []) {
      const key = `${item.宫位索引}:${item.星曜}`;
      if (!byStar.has(key)) byStar.set(key, []);
      byStar.get(key).push({ name, ...item });
    }
  }
  const groups = [...byStar.values()].sort((a, b) => b.length - a.length);
  // 同样多层时优先选图页当前流年也有标记的星。
  const marks = groups.find(group => group.length === groups[0].length && group.at(-1).name === '流年') || groups[0];
  const { 星曜, 宫位索引: i, 宫名 } = marks[0];
  const names = [dto.当前大限 && `大限${dto.当前大限.宫名表[i]}`, `流年${dto.流年.宫名表[i]}`].filter(Boolean);
  const labels = marks.map(m => `${m.name}化${m.四化}`).join('、');
  const cues = [...new Set(marks.map(m => CUES[m.四化]))];
  const others = groups.filter(group => group !== marks && group.length > 1).map(group => group[0].星曜);
  const more = others.length ? `同样有多层标记的还有${others.join('、')}。` : '';
  const overlap = marks.length > 1 ? more + '同星的标记分层保留，既不抵消，也不按次数加重。' :
    '这张盘的有效层之间没有同星叠化。即使两颗星在同一宫，也要分开读。';
  const friction = dto.流年.四化.find(t => t.四化 === '忌');
  return { title: '四化联动：先看命宫四正，再看全盘', paragraphs: [
    note.layers, note.limit, '以下例子从全盘选取，不限于命宫四正。',
    `点开本命${宫名}，这格同时对应${names.join('和')}。看${星曜}这一行，图上标的是${labels}。${overlap}`,
    `拿${TOPICS[宫名]}中的一件小事来核验：${cues.join('，')}？把答案写成能核对的行为，而不是给自己贴标签。`,
    `流年${friction.星曜}化忌落在本命${friction.宫名}。回看${TOPICS[friction.宫名]}时，有没有一件事需要反复确认？如果只发生过一次，或换个环境就很顺利，这就是反证，不足以判断存在长期阻力。`,
  ] };
}

function comparison(variant, target) {
  const { calculation: chart, calendar, policies } = variant;
  const life = chart.宫位.find(p => p.命宫);
  const main = life.星曜.filter(s => s.scope === '本命').map(s => s.name).join('、');
  const base = `${policy(policies)}：命宫在${life.地支}，${main ? `主星为${main}` : '无主星'}，身宫在${chart.命身.身宫}，${chart.五行局.name}，紫微在${chart.安星.紫微宫位}。`;
  if (target < calendar.year) return base + '目标年早于这张盘的排盘年，不列该年运限。';
  const dto = annualFor(variant, target);
  const lu = dto.本命四化.find(t => t.四化 === '禄');
  return base + `本命${lu.星曜}化禄在${lu.宫名}。目标年虚岁${dto.虚岁}，${periodNote(dto)}。`;
}

function boundaries(alternatives, target) {
  const changed = alternatives.filter(v => v.differs);
  const same = alternatives.filter(v => !v.differs).map(v => policy(v.policies));
  const paragraphs = changed.map(v => comparison(v, target));
  if (same.length) paragraphs.push(`${same.join('；')}。这些口径的排盘输入与主盘一致。`);
  if (changed.length) paragraphs.push('年界决定采用哪一年的干支，日界会影响用来换算农历的日期。图页只画主盘；如需核对分盘，请按对应口径单独重排，不把几张盘的落点拼在一起。');
  paragraphs.push('主盘与年日界组合通过了结构校验，并不验证现实经历。这里按闰月同月和固定四化表排盘，不推流月、流日或小限。');
  return { title: '年界与日界的对照', paragraphs };
}

function reading(report) {
  const result = verifiedReport(report);
  const { calculation: chart, advanced: dto, alternatives, lunarNotice } = result.supplement;
  const rules = chart.采用规则;
  const nearBoundary = Boolean(result.输入口径.calendar.trueSolar?.warnings?.length);
  const frame = projectFrame(dto);
  const note = explain(selectView(frame));
  const life = lifeReading(dto, note);
  life.paragraphs.unshift(...summaryFor(dto, nearBoundary),
    `主盘用${rules.useTrueSolar ? '真太阳时' : '民用时'}，按${policy(rules)}，定为${chart.五行局.name}。图中的宫位以地支定位，切换年份时先认准同一格。`);
  const comparisonSection = boundaries(alternatives, dto.目标年);
  if (lunarNotice) {
    const affected = result.输入口径.calendar.lunarRisk ? life : comparisonSection;
    affected.paragraphs.unshift(lunarNotice);
  }
  const sections = [life, dailyReading(frame), layerReading(chart, dto), overlayReading(dto, note), comparisonSection];
  const history = historySection(result.supplement.history, [
    '先挑一个过去年份，记录当时的选择、关系安排或资源变化，不把星曜直接翻译成事件。',
    '若标记为支持或反例，请同时找一条反方向经历，并核对采用的年界和换日。',
  ]);
  if (history) sections.push(history);
  return sections;
}

module.exports = { reading };
