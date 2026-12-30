'use strict';

// Serialized as a single CSP-hashed script. No request data or generated code.
function mount() {
  const articles = [...document.querySelectorAll('article')];
  const selected = [articles[0].dataset.a, articles[0].dataset.b];
  const save = document.getElementById('save');
  let tab = 0;
  const cells = article => [...article.querySelectorAll('.matrix button')];
  let cell = cells(articles[0]).findIndex(button => button.getAttribute('aria-pressed') === 'true');
  function render() {
    for (const article of articles) {
      article.hidden = article.dataset.a !== selected[0] || article.dataset.b !== selected[1];
      if (article.hidden) continue;
      article.querySelectorAll('nav button').forEach((button, i) => button.setAttribute('aria-pressed', i === tab));
      article.querySelectorAll('.panel').forEach((panel, i) => { panel.hidden = i !== tab; });
      const buttons = cells(article);
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === cell));
      article.querySelector('output').textContent = buttons[cell].getAttribute('aria-label');
    }
  }
  document.querySelectorAll('select').forEach(select => {
    select.value = selected[select.dataset.side];
    select.onchange = () => { selected[select.dataset.side] = select.value; render(); };
  });
  for (const article of articles) {
    article.querySelectorAll('nav button').forEach((button, i) => {
      button.onclick = () => { tab = i; render(); };
    });
    cells(article).forEach((button, i) => { button.onclick = () => { cell = i; render(); }; });
  }
  render();
  let timer;
  function notify(message) {
    const notice = document.getElementById('notice');
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { notice.hidden = true; }, 3500);
  }
  function download(blob, filename) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  save.onclick = async () => {
    const article = articles.find(item => !item.hidden);
    const name = `婚恋合盘-${article.dataset.a}-${article.dataset.b}`.replaceAll(':', '');
    const svg = article.querySelector('template').content.textContent;
    const vector = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(vector);
    save.disabled = true;
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth * 2;
      canvas.height = image.naturalHeight * 2;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('PNG 编码失败');
      download(png, `${name}.png`);
      notify('已生成当前换日组合的 PNG 总览。');
    } catch {
      download(vector, `${name}.svg`);
      notify('无法转换 PNG，已改为 SVG。');
    } finally {
      URL.revokeObjectURL(url);
      save.disabled = false;
    }
  };
}
module.exports = { mount };
