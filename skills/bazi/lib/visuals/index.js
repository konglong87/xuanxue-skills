'use strict';
const fs = require('fs');
const path = require('path');
const { chartModel, selectView } = require('./model');
const { page } = require('./page');
const { poster } = require('./poster');

function writeChart(result, directory) {
  const model = chartModel(result);
  const art = `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'mountains.jpg'), 'base64')}`;
  const folder = path.resolve(directory);
  const paths = { page: path.join(folder, 'index.html'), image: path.join(folder, 'dayun.svg') };
  const files = [
    [paths.page, page(model, art)],
    [paths.image, poster(selectView(model), art)],
  ];
  // Create a private directory exclusively. Never merge into a previous result or overwrite user files.
  if (!fs.mkdirSync(folder, { recursive: true, mode: 0o700 })) throw new Error('结果目录已存在，请指定新目录');
  const created = [];
  try {
    for (const [file, content] of files) {
      const fd = fs.openSync(file, 'wx', 0o600);
      created.push(file);
      try {
        fs.writeFileSync(fd, content);
      } finally {
        fs.closeSync(fd);
      }
    }
  } catch (error) {
    for (const file of created) fs.rmSync(file, { force: true });
    try {
      fs.rmdirSync(folder);
    } catch {
      /* Never remove unrelated files. */
    }
    throw error;
  }
  return paths;
}
module.exports = { writeChart };
