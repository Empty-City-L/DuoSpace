const MAX_IMAGE_BYTES = 9 * 1024 * 1024;

function chooseMedia(count = 9) {
  return new Promise((resolve, reject) => {
    if (wx.chooseMedia) {
      wx.chooseMedia({
        count,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
        success(res) {
          resolve((res.tempFiles || []).map((file) => file.tempFilePath));
        },
        fail: reject
      });
      return;
    }
    wx.chooseImage({
      count,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success(res) {
        resolve(res.tempFilePaths || []);
      },
      fail: reject
    });
  });
}

function readBase64(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: 'base64',
      success(res) {
        resolve(res.data);
      },
      fail: reject
    });
  });
}

function fileSize(filePath) {
  return new Promise((resolve) => {
    wx.getFileSystemManager().stat({
      path: filePath,
      success(res) {
        resolve(res.stats && res.stats.size ? res.stats.size : 0);
      },
      fail() {
        resolve(0);
      }
    });
  });
}

function compressImage(filePath, options = {}) {
  return new Promise((resolve, reject) => {
    const payload = {
      src: filePath,
      quality: options.quality || 60,
      success(res) {
        resolve(res.tempFilePath);
      },
      fail: reject
    };
    if (options.width) payload.compressedWidth = options.width;
    wx.compressImage(payload);
  });
}

function mimeOf(filePath) {
  if (/\.png$/i.test(filePath)) return 'image/png';
  if (/\.webp$/i.test(filePath)) return 'image/webp';
  if (/\.gif$/i.test(filePath)) return 'image/gif';
  return 'image/jpeg';
}

async function toDataUrl(filePath) {
  const mime = mimeOf(filePath);
  if (mime === 'image/gif') throw new Error('不支持 GIF，换一张 JPG / PNG 吧');

  let path = filePath;
  let size = await fileSize(path);
  let data = await readBase64(path);

  if (size > MAX_IMAGE_BYTES || data.length * 0.75 > MAX_IMAGE_BYTES) {
    try {
      path = await compressImage(path, { quality: 55 });
      size = await fileSize(path);
      data = await readBase64(path);
    } catch (error) {
      /* 压缩失败就按原图判断 */
    }
  }

  if (size > MAX_IMAGE_BYTES || data.length * 0.75 > MAX_IMAGE_BYTES) {
    throw new Error('这张图超过 9MB 了，换一张或先裁剪一下吧');
  }

  return {
    dataUrl: `data:${mimeOf(path)};base64,${data}`,
    bytes: Math.floor(data.length * 0.75),
    path
  };
}

async function toAvatarDataUrl(filePath) {
  let path = filePath;
  try {
    path = await compressImage(filePath, { quality: 82, width: 512 });
  } catch (error) {
    /* 某些 PNG 不支持压缩，保留原图 */
  }
  const result = await toDataUrl(path);
  return result.dataUrl;
}

module.exports = {
  MAX_IMAGE_BYTES,
  chooseMedia,
  toDataUrl,
  toAvatarDataUrl,
  compressImage
};
