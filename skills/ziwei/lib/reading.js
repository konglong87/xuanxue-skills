'use strict';

const { verifyChart } = require('../../../core/ziwei/verify');
const { annualFor } = require('./annual');

// 星名只用于选取复盘问题，不把星性写成人格结论。
const QUESTIONS = Object.freeze({
  紫微: '上次统筹一件事时，哪些决定需要你拍板，哪些交给别人反而更顺？',
  天机: '上次改变方案，是因为得到了新信息，还是因为一直没定下取舍标准？',
  太阳: '上次主动帮忙之前，你有没有先问对方想自己完成哪一部分？',
  武曲: '你上次安排时间和预算时，哪项投入真的换来了想要的结果？',
  天同: '上次气氛缓和后，原来的分歧也解决了，还是只暂时搁下了？',
  廉贞: '你上次拒绝一项请求时，事先说好的边界起了多大作用？',
  天府: '上次留出的余量派上了什么用场？有没有因为准备太久而耽误尝试？',
  太阴: '上次默默做的准备中，哪一项需要说出来，别人才知道怎样配合？',
  贪狼: '上次面对几个都想尝试的选择，你用什么标准决定先做哪一个？',
  巨门: '上次提出不同意见时，哪些追问澄清了事实，哪些只让讨论绕回了原点？',
  天相: '上次协调两方意见时，你自己的需要有没有也被写进约定？',
  天梁: '上次替人收尾之前，你和对方怎样确认谁来承担下一步？',
  七杀: '上次时间紧迫时，你先试了哪一步，又给自己留下了怎样的退路？',
  破军: '上次想推翻旧办法时，哪些部分值得保留，哪些可以先小范围替换？',
});
const TOPICS = Object.freeze({
  命宫: '自己的选择', 父母宫: '与长辈的沟通', 福德宫: '独处与休息', 田宅宫: '居住安排',
  官禄宫: '工作分工', 仆役宫: '同伴协作', 迁移宫: '适应新环境', 疾厄宫: '日常作息',
  财帛宫: '收支安排', 子女宫: '照料和培养', 夫妻宫: '亲密关系中的约定', 兄弟宫: '同辈互助',
});
const CUES = Object.freeze({ 禄: '谁提供了便利', 权: '谁有决定权', 科: '怎样确认成果', 忌: '哪一步反复费力' });
const policy = p => `${p.yearBoundary === 'lichun' ? '立春' : '春节'}年界、${p.dayBoundary}换日`;
const mains = p => p.星曜.filter(s => s.类别 === '主星');
const place = p => `${p.宫名}（${p.天干}${p.地支}）`;
const stars = p => mains(p).map(s => s.名称 + (s.亮度 ? `（${s.亮度}）` : '')).join('、') || '无主星';

function lifeReading(dto) {
  const life = dto.宫位.find(p => p.命宫);
  const body = dto.宫位.find(p => p.身宫);
  const opposite = dto.宫位[life.三方四正.对宫];
  const allies = life.三方四正.三方.map(i => dto.宫位[i]);
  const focus = mains(life).length ? life : opposite;
  const star = mains(focus)[0];
  const bodyNote = life === body ? '命身同宫，可以对照同一件事里的想法和做法' :
    `身宫落在${place(body)}，可以从${TOPICS[body.宫名]}中找一个实际行动，对照当初的打算`;
  return { title: '命宫与身宫：想法怎样变成行动', paragraphs: [
    `点开${place(life)}，这里${mains(life).length ? '的主星为' : ''}${stars(life)}。${bodyNote}。星名旁的小字是亮度，空白表示未收录，不作弱势解读。`,
    `在三方四正中，三方是${allies.map(place).join('和')}，对宫是${place(opposite)}，${mains(opposite).length ? '主星为' : ''}${stars(opposite)}。把熟悉的任务换到陌生环境，你的做法还一样吗？`,
    star ? `${focus === life ? '先以命宫' : '本宫没有主星，只把对宫当作对照，不把星移入命宫。以对宫'}的${star.名称}为线索：${QUESTIONS[star.名称]}再找一次做法相反的经历，看看差别是否只在时间或权限。` :
      '先不从主星推论。把两次相似的任务并排写下来，核对环境变化前后有哪些选择不同。',
  ] };
}

function dailyReading(dto) {
  const find = name => dto.宫位.find(p => p.宫名 === name);
  const couple = find('夫妻宫');
  const work = dto.宫位[couple.三方四正.对宫];
  const money = find('财帛宫');
  const rest = dto.宫位[money.三方四正.对宫];
  return { title: '把两组对宫放回日常', paragraphs: [
    `${place(couple)}与${place(work)}相对。找一次临时任务打乱共同安排的经历：让你介意的是计划改变，还是直到最后才知道？下次先说清最晚确认时间和备选方案。若提前沟通后仍不舒服，再谈双方实际承担的分量。`,
    `${place(money)}与${place(rest)}相对。选一笔为了省时间而花的钱，记下原本想腾出多少时间、实际省了多少、最后用在了哪里。若省下的时间总被新任务占满，先试着为休息保留一段空白，再评估这笔开销。`,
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

function overlayReading(dto) {
  const layers = [['本命', dto.本命四化], ['大限', dto.当前大限?.四化], ['流年', dto.流年.四化]];
  const byStar = new Map();
  for (const [name, items] of layers) {
    for (const item of items || []) {
      if (!byStar.has(item.星曜)) byStar.set(item.星曜, []);
      byStar.get(item.星曜).push({ name, ...item });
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
  const note = marks.length > 1 ? more + '同星的标记分层保留，既不抵消，也不按次数加重。' :
    '这张盘的有效层之间没有同星叠化。即使两颗星在同一宫，也要分开读。';
  const friction = dto.流年.四化.find(t => t.四化 === '忌');
  return { title: '同一格里的不同问题', paragraphs: [
    `点开本命${宫名}，这格同时对应${names.join('和')}。看${星曜}这一行，图上标的是${labels}。${note}`,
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

function reading(result) {
  const { calculation: chart, advanced: dto, alternatives, verification } = result?.supplement || {};
  if (result?.status !== 'ready' || verification?.status !== 'passed' || !dto ||
      !Array.isArray(alternatives) || alternatives.length + 1 !== verification.comparedPolicies ||
      [chart, ...alternatives.map(v => v.calculation)].some(c =>
        c?.verification?.status !== 'passed' || verifyChart(c).status !== 'passed')) {
    throw new Error('紫微命盘或对照盘未通过完整校验');
  }
  const rules = chart.采用规则;
  const warning = result.输入口径?.calendar?.trueSolar?.warnings?.length ? '时间校正有临界提示，请先核实原始记录的精度。' : '';
  const life = lifeReading(dto);
  life.paragraphs.unshift(`${warning}主盘用${rules.useTrueSolar ? '真太阳时' : '民用时'}，按${policy(rules)}，定为${chart.五行局.name}。图中的宫位以地支定位，切换年份时先认准同一格。`);
  return [life, dailyReading(dto), layerReading(chart, dto), overlayReading(dto), boundaries(alternatives, dto.目标年)];
}

module.exports = { reading };
