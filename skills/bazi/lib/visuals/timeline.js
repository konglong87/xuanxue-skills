'use strict';

// Browser only consumes precomputed year/decade records for the active school.
function renderTimeline(view, mode, el, node, choose) {
  const { flow, period, method, plan, overlay, career, heat } = view;
  const life = mode === 'life';
  el('life').hidden = !life;
  el('career').hidden = mode !== 'career';
  el('decadeSection').hidden = life;
  el('yearSection').hidden = mode !== 'cycles';
  if (!life && mode !== 'career') return;
  function yearButton(year, label) {
    const button = node('button');
    button.setAttribute('aria-label', `${year} 年 ${label}`);
    button.setAttribute('aria-pressed', String(flow.year === year));
    button.onclick = () => choose(year, life ? 'heatmap' : 'ledger');
    return button;
  }
  if (life) {
    el('heatmap').replaceChildren(...method.periods.map(p => {
      const row = node('div');
      const title = node('div');
      title.append(node('b', `${p.gz} · ${p.god}`), node('span', `${p.age}–${p.endAge} 虚岁`));
      row.append(title);
      p.years.forEach((year, index) => {
        const n = p.counts[index];
        const button = yearButton(year, `${plan.years[year].gz}，${n} 组柱对`);
        button.style.background = heat[n];
        button.style.color = n >= 3 ? '#fff' : '#163d34';
        button.append(node('span', year), node('b', n));
        row.append(button);
      });
      return row;
    }));
    el('heatNote').textContent = period ? `${flow.year} 年 · ${flow.gz}　${overlay.annualCount} / 5 组柱对有关系。`
      : `${flow.year} 年${view.note}，不标入八步大运。可点选图中年份。`;
    return;
  }
  const active = period ? view.years : overlay ? [flow] : [];
  el('careerRange').textContent = period ? `${period.gz}大运 · ${period.from}–${period.to}` : view.note;
  el('ledger').replaceChildren(...active.map(y => {
    const { topic, opportunity, cost } = career[y.god];
    const button = yearButton(y.year, `${y.gz} ${y.god} ${topic}，${opportunity}，${cost}`);
    button.append(node('b', `${y.year} ${y.gz}`), node('span', `${y.god} · ${topic}`),
      node('span', opportunity), node('span', cost));
    return button;
  }));
  const current = career[flow.god];
  el('careerFocus').textContent = overlay ? `${flow.year} 年 · ${period ? `运干${period.gz[0]}为${period.god}，` : ''}岁干${flow.gz[0]}对日主${plan.master[0]}为${flow.god}（${current.group}）。${view.question}`
    : '目标年早于出生年，不作个人事业财运解读。请选择上方大运。';
  el('careerNotice').textContent = view.careerNotice;
}
module.exports = { renderTimeline };
