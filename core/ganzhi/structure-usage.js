const { shengke } = require('./basic');
const { WUXING_OF_GAN } = require('./constants');

const ELEMENTS = [...new Set(Object.values(WUXING_OF_GAN))];
const TREND = Object.freeze({ STRONG: '偏强', WEAK: '偏弱', OPEN: '待定' });
const CLIMATE = [
  ['亥子丑', '寒，查火暖局', '火'],
  ['巳午未', '热，查水润燥', '水'],
  ['戌', '燥土，查水润燥', '水'],
  ['辰', '湿土，查火暖湿', '火'],
];

function balance(day, trend) {
  const help = ELEMENTS.filter(item => ['同', '被生'].includes(shengke(day, item)));
  const drain = ELEMENTS.filter(item => !help.includes(item));
  const views = {
    [TREND.STRONG]: [drain, '偏强假设：查食伤泄、财耗、官杀制'],
    [TREND.WEAK]: [help, '偏弱假设：查印生、比劫助'],
    [TREND.OPEN]: [[], `旺衰待定：若弱查印比${help.join('')}，若强查克泄耗${drain.join('')}`],
  };
  const [候选, reason] = views[trend];
  const 依据 = [候选.length ? `${reason}（${候选.join('、')}）` : reason];
  return { 候选, 依据, 限制: '仅列常格方向，须复核制化与从势，不按缺项补齐' };
}

function presence(element, visible, hidden) {
  const stems = visible.filter(item => item.五行 === element).map(item => `${item.柱}干${item.干}`);
  const branches = hidden.filter(item => item.五行 === element).map(item => `${item.柱}${item.地支}藏${item.干}`);
  return [...stems, ...branches].join('、') || '明干与藏干未见';
}

function climate(month, visible, hidden) {
  const rule = CLIMATE.find(([months]) => months.includes(month));
  const 限制 = '仅据月支提示寒暖燥湿，不推节内深浅或专用天干';
  if (!rule) return { 候选: [], 依据: [`${month}月，单凭月支不足以定调候方向`], 限制 };
  const [, reason, element] = rule;
  return { 候选: [element], 依据: [`${month}月${reason}`, `${element}：${presence(element, visible, hidden)}`], 限制 };
}

// 同一组相克只展开一次，保留两端所有明干位置。中介即使缺席也仅是待查方向。
function bridge(visible, hidden) {
  const positions = new Map();
  for (const { 柱, 干, 五行 } of visible) {
    if (!positions.has(五行)) positions.set(五行, []);
    positions.get(五行).push(`${柱}干${干}`);
  }
  const 候选 = [];
  const 依据 = [];
  for (const [from, left] of positions) {
    for (const [to, right] of positions) {
      if (shengke(from, to) !== '克') continue;
      const via = ELEMENTS.find(item => shengke(from, item) === '生' && shengke(item, to) === '生');
      候选.push(via);
      依据.push(`${left.join('、')}克${right.join('、')}：${from}生${via}生${to}；${via}：${presence(via, visible, hidden)}`);
    }
  }
  if (!候选.length) 依据.push('明干未见相克两端，不拟中介');
  return { 候选, 依据, 限制: '明干相克不等于交战；中介出现也须查位置、根气及合绊' };
}

function compare(methods) {
  const notes = [];
  const active = Object.entries(methods).filter(([, method]) => method.候选.length);
  for (const [i, [name, a]] of active.entries()) {
    for (const [other, b] of active.slice(i + 1)) {
      const common = a.候选.filter(item => b.候选.includes(item));
      notes.push(`${name}与${other}：${common.length ? `共同候选${common.join('、')}` : '候选无交集'}`);
    }
  }
  if (!notes.length) notes.push('有候选的方法不足两种，不能比较');
  notes.push('扶抑看强弱，调候看寒燥，通关看生克；不合并为唯一用神');
  return notes;
}

function usage({ 日主, 月令, 旺衰 }, visible, hidden) {
  const methods = {
    扶抑: balance(日主.五行, 旺衰.倾向),
    调候: climate(月令.月支, visible, hidden),
    通关: bridge(visible, hidden),
  };
  return { ...methods, 分歧: compare(methods) };
}

module.exports = { usage, TREND };
