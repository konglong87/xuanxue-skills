'use strict';

// Embedded once in the offline page. No chart, current year or DOM state in the closure.
function createInterpreter() {
  const topics = Object.freeze({
    命宫: '自己的选择', 父母宫: '与长辈的沟通', 福德宫: '独处与休息', 田宅宫: '居住安排',
    官禄宫: '工作分工', 仆役宫: '同伴协作', 迁移宫: '适应新环境', 疾厄宫: '日常作息',
    财帛宫: '收支安排', 子女宫: '照料和培养', 夫妻宫: '亲密关系中的约定', 兄弟宫: '同辈互助',
  });
  const cues = Object.freeze({ 禄: '谁提供了便利', 权: '谁有决定权', 科: '怎样确认成果', 忌: '哪一步反复费力' });
  const contrasts = [
    ['禄', '忌', '如果有人帮忙，原来费力的步骤真的减少了吗？'],
    ['权', '忌', '如果改由能拍板的人直接处理，反复修改的次数变了吗？'],
    ['科', '忌', '如果事先约定验收标准，返工是否减少？'],
    ['禄', '权', '提供资源的人和作决定的人是同一位吗？'],
    ['禄', '科', '得到的支持，能从哪一项实际成果看出来？'],
    ['权', '科', '作决定的人和检查结果的人，用的是同一套标准吗？'],
  ];
  const actions = {
    紫微: '统筹分工', 天机: '调整方案', 太阳: '主动提供帮助', 武曲: '核算投入', 天同: '缓和分歧',
    廉贞: '约定边界', 天府: '预留余量', 太阴: '事先准备', 贪狼: '尝试新选择', 巨门: '追问细节',
    天相: '协调意见', 天梁: '承担后续责任', 七杀: '及时决断', 破军: '替换旧办法',
    左辅: '请人分担', 右弼: '找人补位', 文昌: '写清步骤', 文曲: '调整表达',
    禄存: '保留资源', 天马: '转换环境', 擎羊: '直接处理分歧', 陀罗: '留出返工时间',
  };
  const questions = {
    紫微: '哪些事需要自己拍板，哪些交给别人反而更顺？',
    天机: '改方案是因为有了新信息，还是一直没定取舍标准？',
    太阳: '主动帮忙前，问过对方想自己完成哪部分吗？',
    武曲: '哪项投入真的换来了想要的结果？',
    天同: '分歧解决了，还是暂时搁下了？',
    廉贞: '上次拒绝请求时，事先说好的边界起了多大作用？',
    天府: '准备的余量派上用场了吗？有没有因此耽误尝试？',
    太阴: '哪项准备需要说出来，别人才知道怎样配合？',
    贪狼: '面对几个想尝试的选择，按什么标准决定先做哪一个？',
    巨门: '哪些追问澄清了事实，哪些让讨论绕回了原点？',
    天相: '协调意见时，自己的需要也写进约定了吗？',
    天梁: '替人收尾前，怎样确认谁来承担下一步？',
    七杀: '时间紧时先试了哪一步，又留下了怎样的退路？',
    破军: '哪些旧办法值得保留，哪些可以先小范围替换？',
  };
  // Questions, not named patterns or auspiciousness scores. Match only two actual local main stars.
  const pairs = {
    紫微天府: '上次分派任务时，留给意外的时间够不够？',
    紫微贪狼: '尝试新方向时，原来负责的事由谁接手？',
    紫微天相: '协调各方意见后，谁来作最后决定？',
    紫微七杀: '时间紧时，哪些决定可以当场做，哪些仍需先问团队？',
    紫微破军: '换掉旧流程时，谁负责交接，谁检查遗漏？',
    天机太阴: '改动方案前，哪些准备仍然有用，哪些需要重做？',
    天机巨门: '哪一个追问改变了方案，哪些讨论没有带来新信息？',
    天机天梁: '计划临时改变后，谁承担了新增的收尾工作？',
    太阳太阴: '主动答应帮忙时，是否把前期准备也算进了时间？',
    太阳巨门: '给出建议前，有没有先确认对方想解决什么？',
    太阳天梁: '主动帮忙到哪一步结束，后续由谁负责？',
    武曲天府: '扣除固定投入后，实际还剩多少机动时间或预算？',
    武曲贪狼: '多试一个选项，需要从原计划挪走多少时间？',
    武曲天相: '谈妥的分工和每个人实际投入的时间相称吗？',
    武曲七杀: '快速拍板前，给这次尝试定了什么投入上限？',
    武曲破军: '换办法省下的时间，是否抵得过迁移和学习的成本？',
    天同太阴: '哪些提前准备真的让人放松，哪些反而增加负担？',
    天同巨门: '气氛缓和之后，原先没说清的分歧解决了吗？',
    天同天梁: '为缓和气氛而接手的事，后来怎样重新分配？',
    廉贞天府: '预留的资源在什么条件下可以动用，双方说清了吗？',
    廉贞贪狼: '尝试新选择时，原先的哪些约定需要先重谈？',
    廉贞天相: '协调分歧时，谁的底线没有写进最后的约定？',
    廉贞七杀: '必须马上决定时，哪些事仍需要先征得同意？',
    廉贞破军: '打破旧做法前，哪些承诺仍然要保留？',
  };
  const levels = ['本命', '大限', '流年'];
  const mains = p => p.stars.filter(s => s.type === '主星');
  const place = p => `${p.name}（${p.gz}）`;
  const star = s => s.name + (s.light ? `（${s.light}）` : '');
  const local = s => `${star(s)}看「${actions[s.name]}」`;

  function combination(p) {
    const [a, b] = mains(p);
    const extra = p.stars.find(s => s.type !== '主星');
    if (!a) {
      const note = extra ? `只用本宫${extra.type}${local(extra)}。` : '先从实际经历入手。';
      return `${place(p)}无主星，不借对宫星。${note}`;
    }
    if (b) {
      const question = pairs[a.name + b.name] || pairs[b.name + a.name];
      return `${place(p)}双主星同宫：${local(a)}，${local(b)}。${question || '这两种做法在哪一步需要取舍？'}`;
    }
    const context = extra ? `，同宫${extra.type}${local(extra)}` : '';
    return `${place(p)}主星${local(a)}${context}。${questions[a.name]}`;
  }

  function compareMarks(anchor, rows) {
    if (!anchor) {
      const marked = rows.filter(r => r.count);
      if (!marked.length) return '四宫都没有标记，不能据此断定这一年没有变化。';
      const shared = marked.find(r => marked.some(other => r !== other && r.p === other.p));
      if (!shared) return '四宫内没有同星叠化，分开核对各星。';
      const stars = marked.filter(r => r.p === shared.p).map(r => r.s.name);
      return `${shared.p.name}的${stars.join('、')}同宫不同星，不能合成同星叠化。`;
    }
    const marks = new Set(anchor.s.marks.filter(Boolean));
    if (marks.size === 1) return `${anchor.s.name}同星同化，核对同一做法是否在不同时间都出现过，不按次数加重。`;
    const [, , question] = contrasts.find(([a, b]) => marks.has(a) && marks.has(b));
    return `${anchor.s.name}同星异化，不相抵消。${question}`;
  }

  function relations({ focus, allies, opposite }) {
    const describe = p => {
      const stars = mains(p);
      if (!stars.length) return `${place(p)}无主星，只核对${topics[p.name]}的实际情况`;
      const action = stars.map(s => actions[s.name]).join('与');
      return `${place(p)}${stars.map(star).join('、')}，从${topics[p.name]}看「${action}」`;
    };
    const [a, b] = allies;
    return `三方：${describe(a)}；${describe(b)}。对宫：${describe(opposite)}。` +
      `回看${topics[focus.name]}，哪一项条件改变时，做法也跟着变了？`;
  }

  // Pick one example per active layer, keeping a multi-layer star intact. Never fill from outside these four cells.
  function linkage({ focus, allies, opposite, decade, flow }) {
    const cells = [focus, ...allies, opposite];
    const rows = cells.flatMap(p => p.stars.map(s => ({ p, s, count: s.marks.filter(Boolean).length })));
    const anchor = rows.filter(r => r.count > 1).sort((a, b) => b.count - a.count)[0];
    const examples = levels.map((level, i) => {
      if (!decade && level === '大限') return null;
      const hit = anchor?.s.marks[i] ? anchor : rows.find(r => r.s.marks[i]);
      if (!hit) return `${level}四化未落这四宫。`;
      const mark = hit.s.marks[i];
      return `${level}·${hit.p.name}（${hit.p.branch}）${hit.s.name}化${mark}：${cues[mark]}？`;
    });
    const names = [decade && `大限${focus.decadeName}`, `流年${focus.annualName}`].filter(Boolean);
    const timing = decade ? '依次核对平时、这十年和当年' : '不在大限内，只对照平时和当年';
    return `${flow.year}年，本命${focus.name}对应${names.join('、')}。${timing}。${examples.filter(Boolean).join('')}` +
      compareMarks(anchor, rows);
  }

  function explain(view) {
    const { focus } = view;
    return {
      combo: combination(focus), relations: relations(view), layers: linkage(view),
      check: `找两次与${topics[focus.name]}有关的经历，写下做法和结果。再找一个反例：换人或换环境后，结果是否相反？`,
      limit: '四化每层最多举一例，不作吉凶预测。缺亮度不评强弱，证据不足就保留判断。',
    };
  }
  return { explain, combination, topics, cues };
}

module.exports = { createInterpreter, ...createInterpreter() };
