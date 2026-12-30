'use strict';

const { landscape } = require('./art');
const { escape, COLORS } = require('./model');

const INK = '#183e39';
const MUTE = '#536a62';
const RED = '#a7402f';
const JADE = '#176356';
const PAPER = '#faf6ea';
const text = (x, y, value, size = 24, color = INK, weight = 400) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}">${escape(value)}</text>`;
const rule = y => `<path d="M62 ${y}H962" stroke="#d7ceba" stroke-width="1.5"/>`;

function pillars(side, index) {
  const x = index ? 742 : 282;
  const accent = index ? RED : JADE;
  return `${text(x, 326, `${side.label}  ·  ${side.master}日主`, 33, accent, 600)}
    ${text(x, 368, `${side.solar}  /  ${side.boundary} 换日`, 22, MUTE)}
    ${side.pillars.map(({ gz, name, colors }, i) => {
    const pos = x - 150 + i * 100;
    return `${name === '日' ? `<rect x="${pos - 41}" y="394" width="82" height="194" rx="38" fill="${accent}" opacity=".09"/>` : ''}
      ${text(pos, 432, name + '柱', 22, MUTE)}${text(pos, 500, gz[0], 54, colors[0], 600)}${text(pos, 565, gz[1], 54, colors[1], 600)}`;
  }).join('')}`;
}

function poster(model, view) {
  const [a, b] = view.sides;
  const rows = [
    ['互看日干', `甲看乙 · ${a.god}`, `乙看甲 · ${b.god}`],
    ['配偶星', a.stars, b.stars],
    ['流年对照', a.flow, b.flow],
  ];
  const notes = [model.views.length > 1 && '换日有分歧，其他组合见交互页',
    (a.warning || b.warning) && '临界时刻请核对资料'].filter(Boolean);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1410" viewBox="0 0 1024 1410" role="img" aria-label="婚恋双人合盘">
  <title>婚恋合盘 · ${escape(model.year)} ${escape(view.annual)}</title>
  <rect width="1024" height="1410" fill="${PAPER}"/>${landscape()}
  <g text-anchor="middle" font-family="Songti SC, STSong, Noto Serif CJK SC, SimSun, serif">
  ${text(214, 68, '岁 序   /   双 人 命 盘', 24, JADE)}${text(235, 162, '婚恋合盘', 76, INK, 600)}
  <rect x="422" y="99" width="47" height="70" rx="7" fill="${RED}"/>${text(446, 127, '四', 23, PAPER)}${text(446, 155, '柱', 23, PAPER)}
  ${view.sides.map(pillars).join('')}<path d="M512 305V582" stroke="#d7ceba"/>
  <rect x="57" y="614" width="910" height="123" rx="16" fill="${INK}"/>
  ${text(286, 660, `日干  ·  ${a.master}与${b.master}`, 24, '#ecd195')}${text(286, 706, view.stems, 31, PAPER)}
  ${text(738, 660, `夫妻宫  ·  ${a.palace}与${b.palace}`, 24, '#ecd195')}${text(738, 706, view.palace, 31, PAPER)}
  ${text(512, 804, `${model.year} ${view.annual}  ·  ${model.injected ? '当前干支年' : '指定流年'}  /  立春为界`, 28, INK, 600)}
  ${rows.map(([name, left, right], i) => {
    const y = 871 + i * 68;
    return rule(y - 44) + text(255, y, left, 26, JADE) + text(512, y, name, 22, MUTE) + text(769, y, right, 26, RED);
  }).join('')}${rule(1031)}
  ${text(512, 1081, '明八字五行  ·  四干四支各计一次', 24)}
  ${Object.entries(COLORS).map(([element, color], i) => {
    const x = 256 + i * 128;
    return text(x, 1136, element, 26, color, 600) + text(x, 1182, a.elements[i], 28, JADE) + text(x, 1227, b.elements[i], 28, RED);
  }).join('')}${text(121, 1182, '甲方', 22, JADE)}${text(121, 1227, '乙方', 22, RED)}
  ${rule(1258)}${text(512, 1303, '流年对照依次列出年干十神、年支与日支的刑冲合害。五行数量不代表旺衰。', 21, MUTE)}
  ${text(512, 1341, notes.join('；') || '各自说说，最近一次分歧时希望对方如何回应？', 21, RED)}
  ${text(512, 1379, model.disclaimer, 21, MUTE)}
  </g></svg>`;
}
module.exports = { poster };
