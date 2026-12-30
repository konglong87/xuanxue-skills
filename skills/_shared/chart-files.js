'use strict';
const fs = require('fs');
const path = require('path');

// File names are application constants, never paths supplied in the birth request.
function writeChartFiles(directory, bundle) {
  const folder = path.resolve(directory);
  const { 'index.html': page, 'report.html': report, 'report.md': text, ...images } = bundle;
  const names = Object.keys(images);
  const files = Object.entries(bundle);
  if (!page || !names.length || Boolean(report) !== Boolean(text) ||
      files.some(([, body]) => typeof body !== 'string' || !body.length) ||
      names.some(name => !/^[a-z][a-z0-9-]*\.svg$/.test(name))) {
    throw new Error('图表文件名或内容无效');
  }
  const paths = { page: path.join(folder, 'index.html'), image: path.join(folder, names[0]) };
  if (report) {
    paths.report = path.join(folder, 'report.html');
    paths.text = path.join(folder, 'report.md');
  }
  for (const name of names.slice(1)) {
    const key = name.slice(0, -4);
    if (Object.hasOwn(paths, key)) throw new Error('图表文件名冲突');
    paths[key] = path.join(folder, name);
  }
  // Create a private directory exclusively. Never merge into a previous result or overwrite user files.
  if (!fs.mkdirSync(folder, { recursive: true, mode: 0o700 })) throw new Error('结果目录已存在，请指定新目录');
  const created = [];
  try {
    for (const [name, content] of files) {
      const file = path.join(folder, name);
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
module.exports = { writeChartFiles };
