const KEY = 'cs_session_v1';
const NAME_KEY = 'cs_last_username';

function getSession() {
  try {
    return wx.getStorageSync(KEY) || null;
  } catch (error) {
    return null;
  }
}

function write(session) {
  try {
    if (session) wx.setStorageSync(KEY, session);
    else wx.removeStorageSync(KEY);
  } catch (error) {
    /* 存储满了也不影响当前会话 */
  }
}

function merge(payload = {}) {
  const prev = getSession() || {};
  const next = {
    sessionToken: payload.sessionToken !== undefined ? payload.sessionToken : prev.sessionToken || '',
    rememberToken: payload.rememberToken !== undefined ? payload.rememberToken : prev.rememberToken || '',
    user: payload.user !== undefined ? payload.user : prev.user || null,
    space: payload.space !== undefined ? payload.space : prev.space || null,
    partner: payload.partner !== undefined ? payload.partner : prev.partner || null,
    storage: payload.storage !== undefined ? payload.storage : prev.storage || null,
    security: payload.security !== undefined ? payload.security : prev.security || null,
    savedAt: Date.now()
  };
  write(next);
  return next;
}

function update(changes = {}) {
  const prev = getSession() || {};
  const next = Object.assign({}, prev, changes, { savedAt: Date.now() });
  write(next);
  return next;
}

function clear() {
  write(null);
}

function getLastUsername() {
  try {
    return wx.getStorageSync(NAME_KEY) || '';
  } catch (error) {
    return '';
  }
}

function setLastUsername(username) {
  try {
    if (username) wx.setStorageSync(NAME_KEY, username);
    else wx.removeStorageSync(NAME_KEY);
  } catch (error) {
    /* ignore */
  }
}

module.exports = {
  getSession,
  merge,
  update,
  clear,
  getLastUsername,
  setLastUsername
};
