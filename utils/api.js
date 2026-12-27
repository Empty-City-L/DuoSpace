const config = require('../config');
const store = require('./store');

let sessionListener = null;
let refreshing = null;

function setSessionListener(listener) {
  sessionListener = listener;
}

function emit(session) {
  if (sessionListener) sessionListener(session);
}

function getBaseUrl() {
  try {
    return wx.getStorageSync('cs_api_base') || config.baseUrl;
  } catch (error) {
    return config.baseUrl;
  }
}

function assetUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return getBaseUrl() + (String(url).startsWith('/') ? url : '/' + url);
}

function headerValue(headers, name) {
  if (!headers) return '';
  const key = String(name).toLowerCase();
  const found = Object.keys(headers).find((item) => item.toLowerCase() === key);
  return found ? headers[found] : '';
}

function statusMessage(status) {
  if (status === 400) return '请求内容不太对';
  if (status === 401) return '登录状态过期了';
  if (status === 403) return '还没有空间或权限不足';
  if (status === 404) return '内容不存在';
  if (status === 409) return '内容冲突了';
  if (status === 413) return '图片或内容太大了';
  if (status === 429) return '操作太频繁了，稍等一下';
  if (status >= 500) return '服务器开小差了';
  return '网络好像开小差了';
}

function rawRequest(path, options = {}) {
  const method = options.method || 'GET';
  const header = Object.assign(
    {
      'Content-Type': 'application/json',
      'X-Client': 'MiniProgram/' + config.version
    },
    options.headers || {}
  );
  if (options.token) header.Authorization = 'Bearer ' + options.token;

  return new Promise((resolve, reject) => {
    wx.request({
      url: getBaseUrl() + path,
      method,
      data: options.data,
      header,
      timeout: options.timeout || 25000,
      success(res) {
        let body = res.data;
        if (typeof body === 'string') {
          try {
            body = JSON.parse(body);
          } catch (error) {
            body = {};
          }
        }
        if (!body || typeof body !== 'object') body = {};
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(body);
          return;
        }
        const error = new Error(body.error || statusMessage(res.statusCode));
        error.status = res.statusCode;
        error.retryAfter = Number(headerValue(res.header, 'retry-after')) || 0;
        reject(error);
      },
      fail(res) {
        const message = /timeout/i.test((res && res.errMsg) || '')
          ? '网络有点慢，稍后再试'
          : '网络好像开小差了，检查一下连接吧';
        const error = new Error(message);
        error.status = 0;
        reject(error);
      }
    });
  });
}

function redirectToLogin() {
  const pages = getCurrentPages();
  const current = pages[pages.length - 1];
  if (current && current.route === 'pages/login/login') return;
  wx.reLaunch({ url: '/pages/login/login' });
}

function refreshSession(rememberToken) {
  if (refreshing) return refreshing;
  refreshing = rawRequest('/api/auth/remember', {
    method: 'POST',
    data: { token: rememberToken }
  })
    .then((payload) => {
      if (!payload.sessionToken) throw new Error('登录已过期');
      const session = store.merge(payload);
      emit(session);
      return session;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request(path, options = {}) {
  const auth = options.auth !== false;
  const patch = options.method === 'PATCH';
  const method = patch ? 'POST' : options.method || 'GET';
  const headers = Object.assign({}, options.headers || {});
  if (patch) headers['X-HTTP-Method-Override'] = 'PATCH';

  const session = store.getSession();
  const token = auth && session ? session.sessionToken : '';

  try {
    return await rawRequest(path, {
      method,
      data: options.data,
      token,
      headers,
      timeout: options.timeout
    });
  } catch (error) {
    if (error.status === 401 && auth) {
      const rememberToken = session && session.rememberToken;
      if (options.retry !== false && rememberToken) {
        try {
          await refreshSession(rememberToken);
          return await request(path, Object.assign({}, options, { retry: false }));
        } catch (refreshError) {
          /* 续期失败就回登录页 */
        }
      }
      store.clear();
      emit(null);
      redirectToLogin();
    }
    throw error;
  }
}

function remember(rememberToken) {
  return refreshSession(rememberToken);
}

function get(path, data) {
  return request(path, { method: 'GET', data });
}

function post(path, data) {
  return request(path, { method: 'POST', data });
}

function patch(path, data) {
  return request(path, { method: 'PATCH', data });
}

function del(path, data) {
  return request(path, { method: 'DELETE', data });
}

module.exports = {
  request,
  get,
  post,
  patch,
  del,
  remember,
  setSessionListener,
  redirectToLogin,
  assetUrl,
  getBaseUrl
};
