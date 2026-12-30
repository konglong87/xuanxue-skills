'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { writeChartFiles } = require('../skills/_shared/chart-files');
const files = { 'index.html': 'page', 'test.svg': 'picture' };
let root;
beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'xs-files-')); });
afterEach(() => { jest.restoreAllMocks(); fs.rmSync(root, { recursive: true, force: true }); });

test('chart bundles are exclusive and private', () => {
  const dir = path.join(root, 'nested', '图');
  const paths = writeChartFiles(dir, files);
  expect(fs.readFileSync(paths.image, 'utf8')).toBe('picture');
  if (process.platform !== 'win32') {
    for (const file of [dir, paths.image, paths.page]) expect(fs.statSync(file).mode & 0o077).toBe(0);
  }
  expect(() => writeChartFiles(dir, files)).toThrow(/已存在/);
});
test('rejects path traversal and cleans up partial output on failed writes', () => {
  const dir = path.join(root, 'bundle');
  expect(() => writeChartFiles(dir, { ...files, '../bad.svg': 'bad' })).toThrow();
  const original = fs.writeFileSync;
  jest.spyOn(fs, 'writeFileSync').mockImplementationOnce(original).mockImplementationOnce(() => { throw Error('disk'); });
  expect(() => writeChartFiles(dir, files)).toThrow('disk');
  expect(fs.readdirSync(root)).toEqual([]);
});

test('a failed report write removes the two charts and leaves no orphaned report', () => {
  const dest = path.join(root, 'report');
  expect(() => writeChartFiles(dest, { ...files, 'report.md': 'incomplete' })).toThrow();
  const original = fs.writeFileSync;
  jest.spyOn(fs, 'writeFileSync').mockImplementation((fd, data) => {
    if (data === 'last') throw Error('disk');
    return original(fd, data);
  });
  expect(() => writeChartFiles(dest, { ...files, 'report.html': 'html', 'report.md': 'last' })).toThrow('disk');
  expect(fs.readdirSync(root)).toEqual([]);
});
