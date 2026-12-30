'use strict';

const { reading } = require('../reading');
const { readingFiles } = require('../../../_shared/reading-page');
const { writeChartFiles } = require('../../../_shared/chart-files');
const { chartModel } = require('./model');
const { poster } = require('./poster');
const { page } = require('./page');

function writeChart(result, directory) {
  const model = chartModel(result);
  const posters = model.views.map(view => poster(model, view));
  const { sides, annual } = model.views[0];
  const policy = ['立春年界', ...sides.map(s => `${s.label}${s.solar} ${s.boundary} 换日`), `${model.views.length} 组口径`];
  if (sides.some(s => s.warning)) policy.push('临界时间待核');
  return writeChartFiles(directory, {
    'index.html': page(model, posters), 'pair.svg': posters[0],
    ...readingFiles({ skill: 'love-marriage', title: '双人合盘', year: model.year, policy: policy.join(' · '),
      summary: `${model.year} ${annual}年，先看第 1 组：甲方看乙方为${sides[0].god}，乙方看甲方为${sides[1].god}。这是两个观察方向，不是匹配分。请各自举一次分工的例子，看看双方理解是否一致。`,
      sections: reading(result),
      figures: [{ label: '双方四柱与流年', svg: posters[0] }] }),
  });
}
module.exports = { writeChart };
