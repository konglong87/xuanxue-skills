'use strict';

// Serialized as a single CSP-hashed script. No request data or generated code.
function mount(bindChartExport, shareCard) {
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
  const notice = document.getElementById('notice');
  bindChartExport(document.getElementById('share'), notice, shareCard, { share: true });
  bindChartExport(save, notice, () => {
    const article = articles.find(item => !item.hidden);
    const name = `婚恋合盘-${article.dataset.a}-${article.dataset.b}`.replaceAll(':', '');
    return { name, svg: article.querySelector('template').content.textContent };
  });
}
module.exports = { mount };
