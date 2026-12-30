'use strict';
// Serialized into the offline page, fed only the active variant's display fields.
function renderNatal(view, el, node) {
  const { plan, colors } = view;
  function tone(tag, value, element) {
    const part = node(tag, value);
    part.style.color = colors[element];
    return part;
  }
  const table = el('columns');
  table.replaceChildren();
  function row(label, render) {
    const tr = node('tr');
    tr.append(node('th', label));
    for (const p of plan.pillars) {
      const cell = node('td');
      cell.append(...render(p));
      tr.append(cell);
    }
    table.append(tr);
  }
  row('四柱', p => [node('b', p.name)]);
  row('十神', p => [p.god]);
  ['天干', '地支'].forEach((label, i) => row(label, p => [
    tone('strong', p.gz[i], p.elements[i]), node('small', p.polarity[i] + p.elements[i]),
  ]));
  row('藏干', p => p.hidden.map(h => {
    const item = tone('div', h.label, h.element);
    item.title = h.type;
    return item;
  }));
  row('纳音', p => [p.sound]);
  const max = Math.max(...plan.distribution.flatMap(d => [d.visible, d.hidden]));
  el('elements').replaceChildren(...plan.distribution.map(({name, visible, hidden}) => {
    const line = node('div');
    const bars = node('div');
    for (const n of [visible, hidden]) {
      const track = node('div');
      const bar = node('i');
      bar.style.width = `${100 * n / max}%`;
      bar.style.background = colors[name];
      track.append(bar);
      bars.append(track);
    }
    line.append(tone('b', name, name), bars, node('span', `${visible} / ${hidden}`));
    return line;
  }));
  el('pairs').replaceChildren(...plan.pairs.map(({left, right, label}) => {
    const line = node('div');
    line.append(node('span', left), node('i'), node('em', label || '—'), node('i'), node('span', right));
    return line;
  }));
  el('groups').textContent = plan.groups.join(' · ') || '未列三合、半合或三会';
  el('reasoning').replaceChildren(...plan.notes.map(([name, value]) => {
    const line = node('p');
    line.append(node('b', name), value);
    return line;
  }));
}
module.exports = { renderNatal };
