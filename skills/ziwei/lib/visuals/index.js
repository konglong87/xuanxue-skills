'use strict';
const debug = require('node:util').debuglog('ziwei');
const { writeChartFiles } = require('../../../_shared/chart-files');
const { chartModel, selectView } = require('./model');
const { poster } = require('./poster');
const { page } = require('./page');

function writeChart(result, directory) {
  const model = chartModel(result);
  debug('图表投影完成：%d 宫', model.palaces.length);
  const svg = poster(selectView(model));
  const paths = writeChartFiles(directory, { 'index.html': page(model), 'ziwei.svg': svg });
  debug('已写入离线紫微盘及 SVG');
  return paths;
}

module.exports = { writeChart };
