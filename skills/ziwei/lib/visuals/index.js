'use strict';
const debug = require('node:util').debuglog('ziwei');
const { verifiedReport } = require('../analyze');
const { reading } = require('../reading');
const { readingFiles } = require('../../../_shared/reading-page');
const { writeChartFiles } = require('../../../_shared/chart-files');
const { chartModel, selectView } = require('./model');
const { poster } = require('./poster');
const { page } = require('./page');

function writeChart(report, directory) {
  const result = verifiedReport(report);
  const model = chartModel(result);
  debug('图表投影完成：%d 宫', model.palaces.length);
  const svg = poster(selectView(model));
  const paths = writeChartFiles(directory, {
    'index.html': page(model), 'ziwei.svg': svg,
    ...readingFiles({ title: '紫微斗数', year: model.target, sections: reading(result),
      figures: [{ label: '十二宫与三层四化', svg }] }),
  });
  debug('已写入离线紫微盘及 SVG');
  return paths;
}

module.exports = { writeChart };
