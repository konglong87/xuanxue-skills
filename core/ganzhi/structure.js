const { chartDetails } = require('./chart');
const { shengke } = require('./basic');
const { ganHe } = require('./relation');
const { usage, TREND } = require('./structure-usage');

const { PILLARS } = require('./constants');
const MAIN = '本气';
const SEASON_STATE = { 同: '旺', 生: '相', 被生: '休', 被克: '囚', 克: '死' };
const LU = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const BLADE = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const CHECKS = {
  正官: '查财生官、印护官及伤官见官', 七杀: '查食神制杀或印化杀，制化不可混断',
  正印: '查官生印与财破印', 偏印: '查杀印相生及枭夺食条件',
  正财: '查食伤生财与比劫争财', 偏财: '查食伤生财与比劫争财',
  食神: '查食神生财与偏印夺食', 伤官: '查生财、佩印及见官条件',
  比肩: '另查财官杀食，不单立比肩格', 劫财: '另查财官杀食，不单立劫财格',
};
const LINKS = [
  ['食神', '七杀', '食神制杀'], ['七杀', '正印', '杀印相生'], ['正官', '正印', '官印相生'],
  ['伤官', '正印', '伤官佩印'], ['伤官', '正官', '伤官见官'], ['偏印', '食神', '枭食同见'],
  ['正官', '七杀', '官杀并见'], ['食神', '财', '食神生财'], ['伤官', '财', '伤官生财'],
  ['财', '正官', '财生官'], ['财', '正印', '财印相克'],
];

function readChart(pillars) {
  if (!pillars || typeof pillars !== 'object' || Array.isArray(pillars)
      || Reflect.ownKeys(pillars).some(key => !PILLARS.includes(key))) {
    throw new TypeError('只接收年、月、日、时四柱干支对象');
  }
  const input = {};
  for (const name of PILLARS) {
    if (!Object.hasOwn(pillars, name)) throw new TypeError(`缺少${name}柱`);
    input[name] = pillars[name];
    if (typeof input[name] !== 'string') throw new TypeError(`${name}柱必须是干支串`);
  }
  return chartDetails(input);
}

function positions({ 四柱 }) {
  const visible = [];
  const hidden = [];
  for (const 柱 of PILLARS) {
    const item = 四柱[柱];
    visible.push({ 柱, 干: item.天干, 五行: item.天干五行, 十神: item.天干十神 });
    hidden.push(...item.藏干.map(part => ({ 柱, 地支: item.地支, ...part })));
  }
  return { visible, hidden };
}

function exposures(others, hidden) {
  const stems = new Set(hidden.map(item => item.干));
  return [...stems].flatMap(干 => {
    const shown = others.filter(item => item.干 === 干);
    if (!shown.length) return [];
    const 来源 = hidden.filter(item => item.干 === 干).map(({ 柱, 地支, 类型 }) => ({ 柱, 地支, 类型 }));
    return [{ 干, 十神: shown[0].十神, 透出: shown.map(item => item.柱), 来源 }];
  });
}

function monthOrder({ 日主, 四柱 }, exposed) {
  const 藏干 = 四柱.月.藏干.map(item => ({
    ...item, 透出: [...(exposed.find(row => row.干 === item.干)?.透出 || [])],
  }));
  const main = 藏干.find(item => item.类型 === MAIN);
  return {
    月支: 四柱.月.地支, 本气: main.干, 五行: main.五行, 十神: main.十神,
    日主时令: SEASON_STATE[shengke(main.五行, 日主.五行)], 藏干,
  };
}

function interactions(chart, visible) {
  const clashes = chart.地支关系.filter(pair => pair.关系.includes('六冲'));
  const notes = clashes.map(pair => `${pair.柱一}${pair.地支一}冲${pair.柱二}${pair.地支二}`);
  for (const [i, a] of visible.entries()) {
    for (const b of visible.slice(i + 1)) {
      if (ganHe(a.干, b.干).成立) notes.push(`${a.柱}${a.干}合${b.柱}${b.干}`);
    }
  }
  for (const kind of ['三合', '三会']) {
    if (chart[kind].成立) notes.push(`${kind}${chart[kind].局}`);
  }
  return { clashes, notes };
}

function strength({ 日主, 月令, 通根 }, others, hidden, { clashes, notes }) {
  const supports = item => ['同', '被生'].includes(shengke(日主.五行, item.五行));
  const inSeason = supports(月令);
  const help = [];
  const drain = [];
  const month = `${月令.月支}月本气${月令.本气}${月令.十神}，日主时令${月令.日主时令}`;
  (inSeason ? help : drain).push(month);
  for (const root of 通根) help.push(`${root.柱}${root.地支}${root.类型}${root.干}通根`);
  if (!通根.length) drain.push('四支不见日主同五行根');
  for (const item of others) {
    (supports(item) ? help : drain).push(`${item.柱}干${item.干}${item.十神}`);
  }
  for (const item of hidden) {
    if (item.柱 === '月' && item.类型 === MAIN) continue;
    if (item.五行 === 日主.五行) continue; // 已在通根列出
    (supports(item) ? help : drain).push(`${item.柱}${item.地支}${item.类型}${item.干}${item.十神}`);
  }

  // 令、地、势须同向才给倾向；冲只标不确定，不把根直接抹去。
  const touched = new Set(clashes.flatMap(pair => [pair.柱一, pair.柱二]));
  const firmRoot = 通根.some(root => !touched.has(root.柱));
  const helped = others.some(supports);
  const mainHelp = hidden.some(item => item.类型 === MAIN && supports(item));
  let 倾向 = TREND.OPEN;
  if (!touched.has('月')) {
    if (inSeason && firmRoot && helped) 倾向 = TREND.STRONG;
    if (!inSeason && !通根.length && !helped && !mainHelp) 倾向 = TREND.WEAK;
  }
  const 限制 = ['按月支本气，不推分日司令；不按个数计分，不裁从化'];
  if (touched.has('月')) 限制.push('月支受冲，暂缓定向');
  else if (通根.length && !firmRoot) 限制.push('所见根支均受冲，根力待核');
  if (倾向 === TREND.OPEN) 限制.push('令、根、助力未能同向确认；证据列生扶，反证列克泄耗');
  if (notes.length) 限制.push(`${notes.join('、')}：复核根气与制化，不径断冲散或合化`);
  const [证据, 反证] = 倾向 === TREND.WEAK ? [drain, help] : [help, drain];
  return { 倾向, 证据, 反证, 限制 };
}

function patternName(day, month, item) {
  if (item.类型 === MAIN && LU[day] === month) return '建禄';
  if (item.类型 === MAIN && BLADE[day] === month) return '阳刃';
  if (item.十神 === '比肩' || item.十神 === '劫财') return item.类型 === MAIN ? '月令比劫' : '月藏比劫透出';
  return `${item.十神}格`;
}

function patterns({ 日主, 月令 }, others, notes) {
  const 候选 = 月令.藏干.filter(item => item.类型 === MAIN || item.透出.length).map(item => {
    const 名称 = patternName(日主.天干, 月令.月支, item);
    const shown = item.透出.length ? `透${item.透出.join('、')}干` : '未透';
    const base = ['建禄', '阳刃'].includes(名称) ? `${日主.天干}日见${月令.月支}月，` : `${月令.月支}月`;
    return {
      名称, 依据: `${base}${item.类型}${item.干}${item.十神}，${shown}`,
      复核: ['建禄', '阳刃'].includes(名称) ? '另查财官杀食与制化，不据禄刃定成败' : CHECKS[item.十神],
    };
  });
  const 制化线索 = [];
  const at = god => others.filter(item => god === '财' ? ['正财', '偏财'].includes(item.十神) : item.十神 === god)
    .map(item => `${item.柱}干${item.干}`).join('、');
  for (const [left, right, label] of LINKS) {
    const a = at(left);
    const b = at(right);
    if (a && b) 制化线索.push(`${label}：${a}与${b}`);
  }
  const 限制 = ['本气与月藏透出并列，明干同见不等于制化成立；不定唯一格局'];
  if (notes.length) 限制.push(`成破另查${notes.join('、')}`);
  return { 候选, 制化线索, 限制 };
}

function analyzeStructure(pillars) {
  const chart = readChart(pillars);
  const { visible, hidden } = positions(chart);
  const others = visible.filter(item => item.柱 !== '日');
  const 日主 = chart.日主;
  const 通根 = hidden.filter(item => item.五行 === 日主.五行)
    .map(item => ({ ...item, 同干: item.干 === 日主.天干 }));
  const 透干 = exposures(others, hidden);
  const result = { 日主, 月令: monthOrder(chart, 透干), 通根, 透干 };
  const context = interactions(chart, visible);
  result.旺衰 = strength(result, others, hidden, context);
  result.格局 = patterns(result, others, context.notes);
  result.取用 = usage(result, visible, hidden);
  return result;
}

module.exports = { analyzeStructure };
