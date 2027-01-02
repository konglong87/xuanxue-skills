'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Only editorial copy and packaged illustrations enter the share script. Never pass
// it a model, a chart SVG, DOM text, a file name or the viewer's current image URL.
const THEMES = Object.freeze({
  bazi: ['八字', '顺时而行', '山有山的时节，水有水的去处。', '最近哪件小事，让你找回了自己的节奏？'],
  career: ['事业', '积微成著', '把远处的山，走成脚下的路。', '想做的那件事，今天能先试哪一步？'],
  ziwei: ['紫微', '循光而望', '换个位置看，星光也会不同。', '如果是朋友遇到这件事，你会怎么说？'],
  pair: ['合盘', '相听相伴', '两条游鱼，不必时刻朝向同一方。', '此刻你想让我听你说，还是一起想办法？'],
});

function mountains() {
  const jpeg = fs.readFileSync(path.join(__dirname, '../bazi/lib/visuals/mountains.jpg'), 'base64');
  return `<image x="-508" width="1200" height="260" xlink:href="data:image/jpeg;base64,${jpeg}"/>`;
}

function nightSky() {
  // Decorative stars from the fixed Ziwei masthead, not the interactive star board.
  const stars = [[188, 67], [222, 48], [247, 72], [285, 63], [314, 40], [354, 46], [382, 30]];
  return `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0d3435"/><stop offset=".65" stop-color="#286057"/><stop offset="1" stop-color="#c1c6a4"/></linearGradient></defs>
    <rect width="540" height="260" fill="url(#sky)"/>
    <g fill="none" stroke="#f6d59a" opacity=".38">
      <circle cx="270" cy="210" r="190"/><circle cx="270" cy="210" r="181" stroke-width="5" stroke-dasharray="1 8"/>
      <path d="M0 114h76a14 14 0 1 0-13-19h-8a21 21 0 0 0-40 6H0M0 124h132m-40-13h56M540 126h-97a15 15 0 1 1 14-20h10a26 26 0 0 1 49 7h24m0 25H410"/>
    </g>
    <g fill="#ffe5a8" transform="translate(-15 44)">
      <polyline points="${stars.join(' ')}" fill="none" stroke="#ffe5a8" opacity=".65"/>
      ${stars.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 3 : 5}"/>`).join('')}
      <circle cx="365" cy="139" r="28"/>
    </g>
    <path fill="#639084" d="M0 147l36 20 25-5 42 27 30-12 29 16 20-3 55 27 50-20 29 5 25-13 49 9 59-33 23 6 68-41v130H0Z"/>
    <path fill="#265e55" d="M0 167l60 17 41-4 28 14 42 2 86 32 77-11 38 7 54-21 34 3 57-29 23 4v79H0Z"/>
    <path fill="#103d3b" d="M0 193q34 16 97 11t106 28q145 23 247-6l60-6 30-17v57H0Z"/>`;
}

// Serialized inside the existing script hash. The only variable is a public tab;
// different charts, selections and history edits must yield identical snapshots.
function createShareCard(art, theme, career) {
  return mode => {
    const [label, title, line, question] = career && mode === 'career' ? career : theme;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="540" height="720" viewBox="0 0 540 720" fill="#173f39" font-family="'Songti SC',STSong,'Noto Serif CJK SC',SimSun,serif">
      <rect width="540" height="720" fill="#fbf6e9"/>
      <svg y="88" width="540" height="260" overflow="hidden">${art}</svg>
      <g fill="none" stroke="#bf9759"><rect x="16" y="16" width="508" height="688"/>
        <path d="M16 42h13V29h13V16m456 0v13h13v13h13M16 678h13v13h13v13m456 0v-13h13v-13h13"/></g>
      <rect x="44" y="37" width="55" height="32" rx="4" fill="#ae402f"/>
      <text x="52" y="60" font-size="19" fill="#fff9e9">岁序</text>
      <text x="496" y="60" font-size="19" text-anchor="end" letter-spacing="3">${label} · 寄语</text>
      <g text-anchor="middle">
        <text x="275" y="440" font-size="52" font-weight="bold" letter-spacing="10">${title}</text>
        <text x="270" y="497" font-size="23">${line}</text>
        <g stroke="#b58a4a"><path d="M83 550h159m56 0h159"/><path d="M270 543l7 7-7 7-7-7Z" fill="#b58a4a"/></g>
        <text x="272" y="603" font-size="17" letter-spacing="4" fill="#98412f">留一问</text>
        <text x="270" y="649" font-size="21">${question}</text>
      </g></svg>`;
    return { name: `岁序-脱敏分享-${title}`, svg };
  };
}

function shareSource(skill) {
  let args;
  switch (skill) {
    case 'bazi':
      args = [mountains(), THEMES.bazi, THEMES.career];
      break;
    case 'ziwei':
      args = [nightSky(), THEMES.ziwei];
      break;
    case 'love-marriage': {
      const { landscape } = require('../love-marriage/lib/visuals/art');
      args = [`<g transform="translate(-620 -8) scale(1.14)">${landscape()}</g>`, THEMES.pair];
      break;
    }
    default: throw new Error('不支持的分享主题');
  }
  return `(${createShareCard.toString()})(...${JSON.stringify(args).replaceAll('<', '\\u003c')})`;
}

module.exports = { shareSource };
