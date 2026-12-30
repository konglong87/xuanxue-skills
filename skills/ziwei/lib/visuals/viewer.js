'use strict';

// This function is embedded in the CSP-hashed script. Keep browser code independent of Node APIs.
function mount(model, selectView, poster) {
  const el = id => document.getElementById(id);
  const board = el('board');
  const picker = el('period');
  const state = {};
  let view;

  function node(tag, label, className) {
    const item = document.createElement(tag);
    if (label != null) item.textContent = label;
    if (className) item.className = className;
    return item;
  }

  function related(p, relation) {
    const button = node('button', null, 'related');
    button.append(node('span', relation), node('strong', p.name), node('small', p.gz));
    const stars = node('div', p.stars.length ? '' : '无主星', 'stars');
    for (const s of p.stars) {
      const star = node('span', s.name, s.type === '主星' ? 'main' : '');
      star.title = s.type;
      if (s.light) star.append(node('small', s.light));
      s.marks.forEach((mark, level) => {
        if (mark) star.append(node('b', '本限年'[level] + mark, `change ${mark}`));
      });
      stars.append(star);
    }
    button.append(stars);
    if (p === view.focus) {
      button.append(
        node(
          'div',
          [p.decadeName && `大限 · ${p.decadeName}`, `流年 · ${p.annualName}`].filter(Boolean).join('　'),
          'dynamic',
        ),
      );
    }
    button.onclick = () => choosePalace(p.branch, true);
    return button;
  }

  function draw() {
    view = selectView(model, state);
    const { focus, allies, opposite } = view;
    board.innerHTML = poster(view, true);
    el('links').replaceChildren(
      related(focus, '本宫'),
      ...allies.map(p => related(p, '三方')),
      related(opposite, '对宫'),
    );
  }

  function choosePalace(branch, keyboard) {
    state.branch = branch;
    draw();
    if (keyboard) board.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }

  function activate(event) {
    const cell = event.target.closest('[data-branch]');
    if (!cell) return;
    const keyboard = event.type === 'keydown';
    if (keyboard && event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    choosePalace(cell.dataset.branch, keyboard);
  }
  board.addEventListener('click', activate);
  board.addEventListener('keydown', activate);
  el('home').onclick = () => choosePalace(model.life);

  function chooseYear(year) {
    state.year = year;
    draw();
    const { flow, decadePalace, annualPalace } = view;
    for (const button of el('years').children) {
      button.setAttribute('aria-pressed', String(Number(button.value) === flow?.year));
    }
    const summary = el('summary');
    summary.replaceChildren();
    const summaryLink = (label, palace) => {
      const button = node('button', `${label} · ${palace.name} ${palace.gz} ›`);
      button.onclick = () => choosePalace(palace.branch);
      return button;
    };
    summary.append(node('strong', `${flow.year} ${flow.gz}　${flow.age} 虚岁`));
    if (decadePalace) summary.append(summaryLink('限', decadePalace));
    summary.append(summaryLink('年', annualPalace));
  }

  function choosePeriod(index, year) {
    state.period = index;
    picker.value = String(index);
    el('prev').disabled = index <= 0;
    el('next').disabled = index >= model.periods.length - 1;
    const years = model.periods[index].years;
    el('years').replaceChildren(
      ...years.map(y => {
        const button = node('button', y.year);
        button.value = y.year;
        button.append(node('small', y.gz));
        button.onclick = () => chooseYear(y.year);
        return button;
      }),
    );
    chooseYear(year ?? years[0].year);
  }
  model.periods.forEach((p, i) => picker.add(new Option(p.label, i)));
  picker.onchange = () => choosePeriod(Number(picker.value));
  el('prev').onclick = () => choosePeriod(state.period - 1);
  el('next').onclick = () => choosePeriod(state.period + 1);
  el('reset').onclick = () =>
    choosePeriod(
      model.periods.findIndex(p => p.years.some(y => y.year === model.target)),
      model.target,
    );

  function download(blob, filename) {
    const link = node('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  let timer;
  function notify(message) {
    clearTimeout(timer);
    const notice = el('notice');
    notice.textContent = message;
    notice.hidden = false;
    timer = setTimeout(() => {
      notice.hidden = true;
    }, 3500);
  }
  el('save').onclick = async () => {
    const name = ['紫微斗数', view.focus.name, view.flow?.year].filter(Boolean).join('-');
    const vector = new Blob([poster(view)], { type: 'image/svg+xml;charset=utf-8' });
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
      const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('PNG 编码失败');
      download(png, `${name}.png`);
      notify('已生成高清 PNG，请查看浏览器下载。');
    } catch {
      download(vector, `${name}.svg`);
      notify('此浏览器无法转换 PNG，已改用 SVG。');
    } finally {
      URL.revokeObjectURL(url);
      el('save').disabled = false;
    }
  };
  el('reset').onclick();
}
module.exports = { mount };
