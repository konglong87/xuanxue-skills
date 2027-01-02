'use strict';

// Serialized into each offline page. Capture the selected SVG before decoding asynchronously.
function bindChartExport(button, notice, snapshot, { share = false } = {}) {
  const defaultScale = 2;
  function notify(message) {
    clearTimeout(notice.hideTimer);
    notice.textContent = message;
    notice.hidden = false;
    notice.hideTimer = setTimeout(() => { notice.hidden = true; }, 3500);
  }
  function download(blob, filename) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  button.onclick = async () => {
    let name, vector, url;
    button.disabled = true;
    try {
      const card = snapshot();
      name = card.name;
      const scale = card.scale ?? defaultScale;
      vector = new Blob([card.svg], { type: 'image/svg+xml;charset=utf-8' });
      url = URL.createObjectURL(vector);
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth * scale;
      canvas.height = image.naturalHeight * scale;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (png?.type !== 'image/png') throw new Error('PNG 编码失败');
      download(png, `${name}.png`);
      notify(share ? '已生成脱敏分享图 PNG，未上传。请查看浏览器下载。' : '已生成高清 PNG，请查看浏览器下载。');
    } catch {
      if (share) return notify('脱敏分享图生成失败，未导出。请换用支持 PNG 的浏览器。');
      if (!vector || !url) return notify('图片生成失败，请重试。');
      download(vector, `${name}.svg`);
      notify('此浏览器无法转换 PNG，已改用 SVG。');
    } finally {
      if (url) URL.revokeObjectURL(url);
      button.disabled = false;
    }
  };
}
module.exports = { bindChartExport };
