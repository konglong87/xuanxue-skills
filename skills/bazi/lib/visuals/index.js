'use strict';
const fs = require('fs');
const path = require('path');
const { writeChartFiles } = require('../../../_shared/chart-files');
const { chartModel, selectView } = require('./model');
const { page } = require('./page');
const { poster } = require('./poster');

function writeChart(result, directory) {
  const model = chartModel(result);
  const art = `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'mountains.jpg'), 'base64')}`;
  return writeChartFiles(directory, {
    'index.html': page(model, art),
    'dayun.svg': poster(selectView(model), art),
    'natal.svg': poster(selectView(model), art, true),
  });
}
module.exports = { writeChart };
