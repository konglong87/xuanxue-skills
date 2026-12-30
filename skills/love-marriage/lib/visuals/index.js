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
  return writeChartFiles(directory, {
    'index.html': page(model, posters), 'pair.svg': posters[0],
    ...readingFiles({ title: '双人合盘', year: model.year, sections: reading(result),
      figures: [{ label: '双方四柱与流年', svg: posters[0] }] }),
  });
}
module.exports = { writeChart };
