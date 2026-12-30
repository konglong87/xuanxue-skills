'use strict';
const fs = require('fs');
const path = require('path');
const { reading } = require('../reading');
const { readingFiles } = require('../../../_shared/reading-page');
const { writeChartFiles } = require('../../../_shared/chart-files');
const { chartModel, selectView } = require('./model');
const { page } = require('./page');
const { poster } = require('./poster');

function writeChart(result, directory) {
  const model = chartModel(result);
  const art = `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'mountains.jpg'), 'base64')}`;
  const view = selectView(model);
  const cycles = poster(view, art);
  const natal = poster(view, art, true);
  return writeChartFiles(directory, {
    'index.html': page(model, art),
    'dayun.svg': cycles,
    'natal.svg': natal,
    ...readingFiles({ title: '四柱与岁运', year: model.target, sections: reading(result),
      figures: [{ label: '四柱详盘', svg: natal }, { label: '大运流年', svg: cycles }] }),
  });
}
module.exports = { writeChart };
