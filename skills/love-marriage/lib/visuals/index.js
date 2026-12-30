'use strict';

const { writeChartFiles } = require('../../../_shared/chart-files');
const { chartModel } = require('./model');
const { poster } = require('./poster');
const { page } = require('./page');

function writeChart(result, directory) {
  const model = chartModel(result);
  const posters = model.views.map(view => poster(model, view));
  return writeChartFiles(directory, { 'index.html': page(model, posters), 'pair.svg': posters[0] });
}
module.exports = { writeChart };
