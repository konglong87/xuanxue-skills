'use strict';

// Plain SVG, shared by the static file, interactive board and raster export. No fonts or images to fetch.
function poster(view, interactive = false) {
  const { model, focus, allies, opposite, period, decade, flow, decadePalace, annualPalace } = view;
  const ink = '#193f39',
    pine = '#176258',
    red = '#ad412d',
    ochre = '#8c5a1f',
    paper = '#fffcf4';
  const gold = '#f1d59a',
    pale = '#fff7df',
    muted = '#5f7066';
  const colors = { 禄: '#24735a', 权: '#995a16', 科: '#39679a', 忌: '#b43b2b' };
  const side = 292,
    margin = 16,
    size = 4 * side + 2 * margin;
  const escape = value =>
    String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  const text = (x, y, label, font, fill = ink, weight = 500, align = 'middle') =>
    `<text x="${x}" y="${y}" font-size="${font}" font-weight="${weight}" fill="${fill}" text-anchor="${align}">${escape(label)}</text>`;
  const seal = (x, y, label, fill, width = 36) =>
    `<rect x="${x - width / 2}" y="${y - 18}" width="${width}" height="36" rx="5" fill="${fill}"/>${text(x, y + 10, label, 27, paper, 700)}`;

  function stars(list) {
    if (!list.length) return text(146, 160, '无主星', 29, muted);
    const spacing = Math.min(61, 254 / list.length);
    const depth = Math.max(...list.map(s => s.marks.filter(Boolean).length));
    const top = 97 + (3 - depth) * 9;
    return list
      .map((s, i) => {
        const x = 146 + ((list.length - 1) / 2 - i) * spacing;
        const font = Math.min(spacing - 3, s.type === '主星' ? 36 : 31);
        const color = s.type === '主星' ? ink : s.type === '煞曜' ? ochre : muted;
        const glyphs = [...s.name]
          .map((glyph, row) => text(x, top + 36 * row, glyph, font, color, s.type === '主星' ? 700 : 500))
          .join('');
        const light = s.light ? text(x, top + 62, s.light, 22, muted) : '';
        const width = Math.min(spacing - 3, 50);
        const marks = s.marks
          .flatMap((mark, level) => (mark ? [{ mark, level }] : []))
          .map(({ mark, level }, i) => {
            const y = top + 79 + 26 * i;
            return `<rect x="${x - width / 2}" y="${y - 12}" width="${width}" height="24" rx="4" fill="${colors[mark]}"/>${text(x, y + 8, '本限年'[level] + mark, Math.min(21, width / 2), paper, 700)}`;
          })
          .join('');
        return `<g aria-label="${escape(s.name)}">${glyphs}${light}${marks}</g>`;
      })
      .join('');
  }

  function palace(p) {
    const selected = p === focus,
      ally = allies.includes(p),
      facing = p === opposite;
    const accent = selected ? red : ally ? pine : facing ? ochre : ink;
    const fill = selected ? '#fae6d8' : ally ? '#e1f0e6' : facing ? '#faf0cd' : paper;
    const relation = selected ? '本宫' : ally ? '三方' : facing ? '对宫' : '';
    const body = p.branch === model.body ? seal(154, 40, '身', red) : '';
    const badges = [];
    if (relation) badges.push(text(47, 267, relation, 28, accent, 700));
    let x = relation ? 101 : 38;
    if (p === decadePalace) {
      badges.push(seal(x, 256, '限', pine));
      x += 40;
    }
    if (p === annualPalace) badges.push(seal(x, 256, '年', ochre));
    const label = [p.name, p.gz, body && '身宫', relation, ...p.stars.map(s => s.name + (s.change || ''))]
      .filter(Boolean)
      .join(' ');
    const attrs = interactive
      ? `role="button" tabindex="0" aria-pressed="${selected}" aria-label="${escape(label)}"`
      : '';
    return `<g data-branch="${escape(p.branch)}" ${attrs} transform="translate(${margin + p.x * side} ${margin + p.y * side})">
      <rect x="4" y="4" width="284" height="284" rx="5" fill="${fill}" stroke="${relation ? accent : '#b6ab8e'}" stroke-width="${selected ? 6 : relation ? 3 : 1.5}"/>
      ${text(22, 50, p.name, 36, accent, 700, 'start')}${body}${text(269, 49, p.gz, 30, muted, 600, 'end')}
      <path d="M22 64H270" stroke="${accent}" opacity=".3" stroke-width="1.6"/>
      ${stars(p.stars)}${badges.join('')}${text(272, 267, p.ages, 27, p === decadePalace ? pine : muted, 600, 'end')}
    </g>`;
  }

  function landscape() {
    const constellation = [
      [188, 67],
      [222, 48],
      [247, 72],
      [285, 63],
      [314, 40],
      [354, 46],
      [382, 30],
    ];
    return `<defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0d3435"/><stop offset=".68" stop-color="#205950"/><stop offset="1" stop-color="#8ca897"/></linearGradient>
      <linearGradient id="mist" x2="0" y2="1"><stop stop-color="#b9c6a9"/><stop offset="1" stop-color="#386760"/></linearGradient>
    </defs>
    <rect width="576" height="576" rx="5" fill="url(#sky)"/>
    <g fill="none" stroke="${gold}" opacity=".21">
      <circle cx="288" cy="282" r="266"/><circle cx="288" cy="282" r="256" stroke-width="8" stroke-dasharray="1.5 8.55"/>
      <path d="M0 87h76a14 14 0 1 0-13-19h-8a21 21 0 0 0-40 6H0M0 98h132m-40-13h56M576 88h-97a15 15 0 1 1 14-20h10a26 26 0 0 1 49 7h24m0 25H446" stroke-width="2"/>
    </g>
    <polyline points="${constellation.join(' ')}" stroke="${gold}" opacity=".6" stroke-width="1.5" fill="none"/>
    ${constellation.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 5 : 3.5}" fill="${gold}"/>`).join('')}
    <circle cx="460" cy="503" r="36" fill="${gold}"/>
    <path fill="url(#mist)" d="M0 453l28 13 16-7 39 30 25 4 19 13 39-7 44 17 58-8 36 6 25-10 20 2 43-23 52 21 29-8 41-29 15 5 47-28v132H0Z"/>
    <path fill="#356660" d="M0 486l60 17 41-4 28 14 42 2 86 22 77-11 38 7 54-21 34 3 57-29 17 4 42-20v106H0Z"/>
    <path fill="#184a47" d="M0 495l29 21 34-3 43 17 44-1 53 18 75 10 84-13 26 4 53-19 33 4 48-22 54-5v70H0Z"/>
    <path d="M0 526q34 16 97 11t106 21q145 23 247-6l60-6 66-22v52H0Z" fill="#0c3839"/>
    <path d="M9 528V9H567V528M9 43H24V24H43V9M533 9v15h19v19h15" fill="none" stroke="${gold}" opacity=".7" stroke-width="2"/>`;
  }

  function center() {
    function row(y, label, list) {
      const values = list
        ? list
            .map(({ name, change }, i) => {
              const x = 140 + i * 111;
              return text(x, y + 9, name, 28, pale, 600) + seal(x + 50, y, change, colors[change]);
            })
            .join('')
        : text(330, y + 9, period.label, 26, pale);
      return text(59, y + 9, label, 26, gold, 600) + values;
    }
    const names = [focus.name, focus.decadeName && '限·' + focus.decadeName, '年·' + focus.annualName];
    const time = [
      decade && `限 ${decadePalace.name}`,
      `${flow.year} ${flow.gz} ${flow.age}岁`,
      `年 ${annualPalace.name}`,
    ].filter(Boolean);
    return `<g transform="translate(312 312)">${landscape()}
      ${text(262, 147, '紫 微 斗 数', 61, pale, 700)}${seal(467, 104, '星', red)}${seal(467, 141, '盘', red)}
      ${text(288, 199, `命宫 ${model.life}　·　${model.bureau}　·　身宫 ${model.body}`, 31, gold, 600)}
      <path d="M52 218H524M52 280H524" stroke="${gold}" stroke-width="1.5" opacity=".58"/>
      ${text(288, 260, names.filter(Boolean).join('  /  '), 27, pale, 700)}
      ${row(312, '本命', model.changes)}${row(358, '大限', decade?.changes)}${row(404, '流年', flow.changes)}
      ${text(288, 460, time.join(' · '), 26, pale, 600)}
    </g>`;
  }
  const height = interactive ? size : size + 60;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${height}" viewBox="0 0 ${size} ${height}" font-family="Songti SC,STSong,SimSun,Noto Serif CJK SC,serif" aria-label="紫微斗数十二宫">
    <title>紫微斗数 · ${escape(focus.name)}三方四正 · ${escape(flow.year)} 年</title>
    <rect width="100%" height="100%" fill="#f5efdf"/>
    <rect x="8" y="8" width="1184" height="1184" fill="none" stroke="#978052" stroke-width="2"/>
    ${view.palaces.map(palace).join('')}${center()}
    ${interactive ? '' : text(600, 1220, model.policy, 20, muted) + text(600, 1246, model.disclaimer, 19, muted)}
  </svg>`;
}
module.exports = { poster };
