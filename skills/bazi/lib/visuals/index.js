'use strict';
const debug = require('node:util').debuglog('xuanxue');
const fs = require('fs');
const path = require('path');
const { reading } = require('../reading');
const { readingFiles } = require('../../../_shared/reading-page');
const { writeChartFiles } = require('../../../_shared/chart-files');
const { chartModel, selectView } = require('./model');
const { page } = require('./page');
const { atlas } = require('./atlas');
const { poster } = require('./poster');

function writeChart(result, directory, { careerSections } = {}) {
  const model = chartModel(result);
  const art = `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'mountains.jpg'), 'base64')}`;
  const view = selectView(model);
  const cycles = poster(view, art);
  const natal = poster(view, art, true);
  const life = atlas(view, art, 'life');
  const career = atlas(view, art, 'career');
  debug('bazi: atlas plans=%d periods=%d career=%s', model.plans.length, view.method.periods.length, Boolean(careerSections));
  const images = { 'dayun.svg': cycles, 'natal.svg': natal, 'life.svg': life, 'career.svg': career };
  const figures = [{ label: '人生阶段', svg: life }, { label: '事业财运', svg: career }];
  const sections = reading(result);
  if (careerSections) {
    figures.reverse();
    sections.unshift(...careerSections);
  } else {
    figures.unshift({ label: '四柱详盘', svg: natal }, { label: '大运流年', svg: cycles });
  }
  return writeChartFiles(directory, {
    'index.html': page(model, art, careerSections ? 'career' : 'cycles'),
    ...(careerSections ? { 'career.svg': career } : {}), ...images,
    ...readingFiles({ title: careerSections ? '事业与财运' : '四柱与岁运', year: model.target, sections, figures }),
  });
}
module.exports = { writeChart };
