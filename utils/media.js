const api = require('./api');

const cache = {};

function uniqueUploads(urls) {
  const seen = {};
  const list = [];
  (urls || []).forEach((raw) => {
    const value = String(raw || '');
    if (!value.startsWith('/uploads/') || seen[value]) return;
    seen[value] = true;
    list.push(value);
  });
  return list;
}

function fresh(entry) {
  return entry && !entry.failed && entry.expires > Date.now() + 2 * 60 * 1000;
}

// 一次把页面要用的图片换成 6 小时有效的签名地址，避免把会话 token 放进图片 URL
async function signAll(urls) {
  const list = uniqueUploads(urls);
  const need = list.filter((url) => !fresh(cache[url]));

  for (let start = 0; start < need.length; start += 250) {
    const batch = need.slice(start, start + 250);
    try {
      const res = await api.post('/api/media/sign', { urls: batch });
      const map = (res && res.urls) || {};
      batch.forEach((url) => {
        const signed = map[url];
        if (!signed) {
          cache[url] = { url, expires: Date.now() + 60000, failed: true };
          return;
        }
        const matched = /[?&]expires=(\d+)/.exec(signed);
        cache[url] = {
          url: signed,
          expires: matched ? Number(matched[1]) : Date.now() + 60 * 60 * 1000,
          failed: false
        };
      });
    } catch (error) {
      /* 签名失败就先按原地址加载，下一次进入页面会重试 */
    }
  }

  const result = {};
  list.forEach((url) => {
    const entry = cache[url];
    result[url] = entry && !entry.failed ? api.getBaseUrl() + entry.url : api.assetUrl(url);
  });
  return result;
}

module.exports = { signAll };
