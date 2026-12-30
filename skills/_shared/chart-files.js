'use strict';
const fs = require('fs');
const path = require('path');

// File names are application constants, never paths supplied in the birth request.
function writeChartFiles(directory, bundle) {
  const folder = path.resolve(directory);
  const files = Object.entries(bundle);
  if (files.length < 2 || files[0][0] !== 'index.html' ||
      files.slice(1).some(([name]) => !/^[a-z][a-z0-9-]*\.svg$/.test(name))) {
    throw new Error('图表文件名无效');
  }
  const paths = { page: path.join(folder, files[0][0]), image: path.join(folder, files[1][0]) };
  for (const [name] of files.slice(2)) paths[name.slice(0, -4)] = path.join(folder, name);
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
