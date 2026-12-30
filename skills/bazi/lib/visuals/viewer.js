'use strict';
// This function is bundled as plain JS into each offline document. No birth data or network calls.
function mount(model, selectView, poster, renderNatal) {
  const el = (id) => document.getElementById(id);
  const state = { plan: 0, method: 0, year: model.target };
  const dialog = el('options');
  let view;
  function node(tag, label, className) {
    const n = document.createElement(tag);
    if (label != null) n.textContent = label;
    if (className) n.className = className;
    return n;
  }
  function coloredPair(row) {
    const pair = node('strong');
    [...row.gz].forEach((value, index) => {
      const char = node('span', value);
      char.style.setProperty('--element', model.colors[row.elements[index]]);
      pair.append(char);
    });
    return pair;
  }
  function cell(row, decade) {
    const selected = row === (decade ? view.period : view.flow);
    const button = node('button');
    button.setAttribute('aria-pressed', String(selected));
    const date = decade ? `${row.from}–${row.to}` : String(row.year);
    const age = decade ? `${row.age}–${row.endAge}岁` : `${row.age}岁`;
    button.setAttribute('aria-label', `${date} ${row.gz} ${age} ${row.god}`);
    button.append(
      node('span', date, 'date'),
      coloredPair(row),
      node('span', row.god, 'god'),
      node('span', age, 'age'),
    );
    button.onclick = () => {
      if (!selected) choose(decade ? focusYear(row) : row.year, decade ? 'decades' : 'years');
    };
    return button;
  }
  function focusYear(period) {
    return period.years.includes(model.target) ? model.target : period.from;
  }
  function summary() {
    const { flow, plan } = view;
    const year = node('div', null, 'chosen');
    year.append(
      node('b', `${flow.year} 年`),
      node('span', `${flow.gz}流年${flow.age ? ` · 虚岁 ${flow.age}` : ''}`),
    );
    const facts = [
      ['天干十神', flow.god],
      ['干支五行', [...flow.gz].map((c, i) => c + flow.elements[i]).join(' · ')],
      ['纳音', flow.sound],
      ['与日支关系', flow.links.join('、') || '无列示关系'],
    ].map(([key, value]) => {
      const item = node('div');
      item.append(node('span', key), node('b', value));
      return item;
    });
    el('focus').replaceChildren(year, ...facts);
    const interval = view.period
      ? `属于 ${view.period.from}–${view.period.to} 年的${view.period.gz}大运`
      : view.note;
    el('guide').textContent =
      `当前查看 ${flow.year} ${flow.gz}年，${interval}。${view.method.label}，${plan.boundary} 换日。`;
    el('alert').hidden = !plan.warnings.length && !view.hasAlternate;
    el('alert').textContent = [
      ...plan.warnings,
      view.hasAlternate ? `换日分歧：当前按 ${plan.boundary}，可在「排盘口径」切换对照盘。` : '',
    ].join(' ');
  }
  function choose(year, focus) {
    state.year = year;
    view = selectView(model, state);
    const { method, plan, period, years, note } = view;
    const index = method.periods.indexOf(period);
    el('pillars').replaceChildren(
      ...plan.pillars.map((p) => {
        const item = node('div');
        item.append(node('span', p.name), node('b', p.gz));
        return item;
      }),
    );
    el('profile').textContent =
      `日主 ${plan.master}　·　${method.direction}　·　${method.periods[0].age} 虚岁起运`;
    el('range').textContent = period ? `${period.gz}大运　${period.from}–${period.to}` : note;
    el('decades').replaceChildren(...method.periods.map((p) => cell(p, true)));
    el('years').replaceChildren(...years.map((y) => cell(y, false)));
    if (!period) el('years').append(node('p', `${year} 年${note}，请选择上方大运查看对应流年。`));
    el('prev').disabled = index === 0 || (!period && year < method.periods[0].from);
    el('next').disabled = index === method.periods.length - 1 || (!period && year > method.periods.at(-1).to);
    summary();
    if (state.natal) renderNatal(view, el, node);
    if (focus) el(focus).querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
  function step(direction) {
    const { period, method } = view;
    const index = method.periods.indexOf(period);
    const destination = period ? method.periods[index + direction] : method.periods.at(direction > 0 ? 0 : -1);
    if (destination) choose(focusYear(destination));
  }
  function switchView(natal) {
    state.natal = natal;
    el('cycles').hidden = natal;
    el('natal').hidden = !natal;
    el('natalTab').setAttribute('aria-pressed', String(natal));
    el('cyclesTab').setAttribute('aria-pressed', String(!natal));
    el('title').textContent = el(natal ? 'natalTab' : 'cyclesTab').textContent;
    if (natal) renderNatal(view, el, node);
  }
  el('natalTab').onclick = () => switchView(true);
  el('cyclesTab').onclick = () => switchView(false);
  el('prev').onclick = () => step(-1);
  el('next').onclick = () => step(1);
  el('target').onclick = () => choose(model.target);
  el('settings').onclick = () => {
    const { plan, hasAlternate } = view;
    el('method').replaceChildren(
      ...plan.methods.map((m, i) => new Option(`${m.label} · ${m.periods[0].from} 年起`, i)),
    );
    el('plan').replaceChildren(
      ...model.plans.map((p, i) => new Option(`${p.boundary} 换日 · 日柱 ${p.pillars[2].gz}`, i)),
    );
    el('method').value = String(state.method);
    el('plan').value = String(state.plan);
    el('plan').disabled = !hasAlternate;
    el('policy').textContent =
      `${plan.solar ? '真太阳时' : '民用时间'}排日时。` +
      (hasAlternate ? '换日规则会改变此盘的日柱与十神。' : '本例两种换日口径的四柱相同。');
    dialog.showModal();
  };
  el('dismiss').onclick = () => dialog.close();
  el('apply').onclick = () => {
    state.plan = Number(el('plan').value);
    state.method = Number(el('method').value);
    dialog.close();
    const method = model.plans[state.plan].methods[state.method];
    choose(method.periods.some((p) => p.years.includes(state.year)) ? state.year : model.target);
  };
  let feedbackTimer;
  function notice(message) {
    clearTimeout(feedbackTimer);
    el('feedback').textContent = message;
    el('feedback').hidden = false;
    feedbackTimer = setTimeout(() => {
      el('feedback').hidden = true;
    }, 3600);
  }
  function download(blob, name) {
    const link = node('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  el('save').onclick = async () => {
    const selected = view;
    const name = state.natal ? `四柱详盘-${selected.plan.master}` : `大运流年-${selected.flow.year}-${selected.flow.gz}`;
    const vector = new Blob([poster(selected, el('art').src, state.natal)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(vector);
    el('save').disabled = true;
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = node('canvas');
      canvas.width = image.naturalWidth * 2;
      canvas.height = image.naturalHeight * 2;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error();
      download(png, `${name}.png`);
      notice('已生成高清 PNG，请查看浏览器下载。');
    } catch {
      download(vector, `${name}.svg`);
      notice('此浏览器无法转换 PNG，已改用 SVG。');
    } finally {
      el('save').disabled = false;
      URL.revokeObjectURL(url);
    }
  };
  el('legend').append(
    ...Object.entries(model.colors).map(([element, color]) => {
      const label = node('span', element);
      label.style.setProperty('--element', color);
      return label;
    }),
  );
  choose(model.target);
}
module.exports = { mount };
