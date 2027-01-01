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
const { monthView, calendarIndex } = require('./months');
const { longPoster } = require('./long-poster');
const { poster } = require('./poster');

function overview({ plan, method, period, flow, note }, model, career) {
  const policy = ['立春年界', plan.solar ? '真太阳时' : '民用时', `${plan.boundary} 换日`, method.label];
  if (model.plans.length > 1) policy.push('另有换日分盘');
  if (plan.warnings.length) policy.push('临界时间待核');
  const timing = period ? `${period.from}–${period.to} 年的${period.gz}大运` : note;
  const topic = model.career[flow.god];
  const guide = career ? `复盘「${topic.topic}」时，可以试着${topic.opportunity}，也要留意${topic.cost}。`
    : `先在图中找到${flow.gz}年，再看它与四柱的关系。颜色深浅表示关联数量，不是吉凶。`;
  const summary = flow.age ? `${flow.year} 年（${flow.gz}）｜${timing}。${guide}` : '目标年份早于出生年，不作个人岁运解读。';
  return { summary, policy: policy.join(' · ') };
}

function writeChart(result, directory, { careerSections } = {}) {
  const projected = chartModel(result);
  const model = { ...projected, calendar: calendarIndex(projected.plans) };
  const art = `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'mountains.jpg'), 'base64')}`;
  const view = selectView(model);
  const cycles = poster(view, art);
  const natal = poster(view, art, true);
  const life = atlas(view, art, 'life');
  const career = atlas(view, art, 'career');
  debug('bazi: atlas plans=%d periods=%d career=%s', model.plans.length, view.method.periods.length, Boolean(careerSections));
  const images = { 'dayun.svg': cycles, 'natal.svg': natal, 'life.svg': life, 'career.svg': career };
  const figures = [{ label: '人生阶段', svg: life }, { label: '事业财运', svg: career }];
  const selection = monthView(model.calendar, view);
  if (selection) images['long.svg'] = longPoster(careerSections ? career : cycles, selection, view, model.version);
  debug('bazi: visual exports images=%d history=%d', Object.keys(images).length, model.history.length);
  const sections = reading(result, { includeSummary: !careerSections });
  if (careerSections) {
    figures.reverse();
    sections.unshift(...careerSections);
  } else {
    figures.unshift({ label: '四柱详盘', svg: natal }, { label: '大运流年', svg: cycles });
  }
  return writeChartFiles(directory, {
    'index.html': page(model, art, careerSections ? 'career' : 'cycles'),
    ...(careerSections ? { 'career.svg': career } : {}), ...images,
    ...readingFiles({ skill: careerSections ? 'wealth-career' : 'bazi',
      title: careerSections ? '事业与财运' : '四柱与岁运', year: model.target, sections, figures,
      ...overview(view, model, careerSections) }),
  });
}
module.exports = { writeChart };
