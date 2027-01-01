'use strict';

// Serialized into each offline page. Capture the selected SVG before decoding asynchronously.
function bindChartExport(button, notice, snapshot) {
  const defaultScale = 2;
  let timer;
  function notify(message) {
    clearTimeout(timer);
    notice.textContent = message;
    notice.hidden = false;
    timer = setTimeout(() => { notice.hidden = true; }, 3500);
  }
  function download(blob, filename) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  button.onclick = async () => {
    const { name, svg, scale = defaultScale } = snapshot();
    const vector = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(vector);
    button.disabled = true;
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth * scale;
      canvas.height = image.naturalHeight * scale;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('PNG 编码失败');
      download(png, `${name}.png`);
      notify('已生成高清 PNG，请查看浏览器下载。');
    } catch {
      download(vector, `${name}.svg`);
      notify('此浏览器无法转换 PNG，已改用 SVG。');
    } finally {
      URL.revokeObjectURL(url);
      button.disabled = false;
    }
  };
}
module.exports = { bindChartExport };
