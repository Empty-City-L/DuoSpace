'use strict';

/* ============================================================
   小宇宙 · 情侣空间  —— 前端
   ============================================================ */

const MOODS = ['🥰', '😊', '🥺', '😴', '😤', '🤒', '🎉', '🌧️'];
const AVATARS = ['🐰', '🐻', '🐱', '🐶', '🦊', '🐼', '🐨', '🦄', '🌷', '🍓', '🌙', '⭐'];
const DATE_EMOJIS = ['💗', '🎂', '🌸', '🎄', '🎉', '✈️', '🏠', '💍', '🎓', '🍰'];
const NAV = [
  { id: 'home', label: '首页', icon: '🏡' },
  { id: 'album', label: '相册', icon: '📷' },
  { id: 'notes', label: '留言', icon: '💌' },
  { id: 'todos', label: '清单', icon: '🌷' },
  { id: 'dates', label: '纪念日', icon: '📅' },
  { id: 'settings', label: '设置', icon: '⚙️' }
];

const state = {
  user: null,
  space: null,
  partner: null,
  storage: null,
  security: { twoFactorEnabled: false },
  authConfig: null,
  route: 'home',
  _savedLogin: { username: '', password: '' },
  _joinCode: '',
  _twoFactor: null,
  _albumFilter: 'all',
  _albums: null,
  welcomePage: null
};

const app = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastEl = document.getElementById('toast');

/* 支持部署在子路径下（例如 http://example.com/love/） */
const APP_BASE = (() => {
  const path = location.pathname;
  return path.endsWith('/') ? path : path.slice(0, path.lastIndexOf('/') + 1);
})();

function appUrl(pathname) {
  return APP_BASE + String(pathname).replace(/^\/+/, '');
}

/* ---------------------------------------------------------- 工具 */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

async function api(path, options = {}) {
  const { method = 'GET', body } = options;
  const res = await fetch(appUrl(path), {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const error = new Error(data.error || '网络好像开小差了');
    error.status = res.status;
    throw error;
  }
  return data;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function todayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function parseDate(value) {
  const [y, m, d] = String(value).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function fmtDot(value) {
  if (!value) return '';
  const d = value instanceof Date ? value : parseDate(value);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

function fmtCN(value) {
  const d = value instanceof Date ? value : parseDate(value);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

function fmtDay(value) {
  const d = value instanceof Date ? value : parseDate(value);
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

function fmtStorage(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(value < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function storageMeter(storage) {
  if (!storage) return '';
  const percent = Math.max(0, Math.min(100, Number(storage.percent) || 0));
  return `<div class="storage-meter" id="storage-meter">
    <div class="storage-meter-head">
      <span>存储空间</span>
      <b>${fmtStorage(storage.usedBytes)} <i>/ ${fmtStorage(storage.quotaBytes)}</i></b>
    </div>
    <div class="storage-track"><span style="width:${percent}%"></span></div>
    <p class="invite-hint">相册、纪念日照片和头像共用这个额度，额度由站长在后台调整。</p>
  </div>`;
}

function weekdayCN(value) {
  const d = value instanceof Date ? value : parseDate(value);
  return '周' + '日一二三四五六'[d.getDay()];
}

function daysTogether() {
  if (!state.space) return 0;
  return Math.floor((startOfToday() - parseDate(state.space.startDate)) / 86400000);
}

function daysFromToday(date) {
  return Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - startOfToday()) / 86400000);
}

function nextOccurrence(dateStr, repeat) {
  const base = parseDate(dateStr);
  if (!repeat) return base;
  const today = startOfToday();
  // 闰日（2/29）在平年落到 2/28，和 App 的 safeDate 保持一致
  const occurrence = (year) => {
    const lastDay = new Date(year, base.getMonth() + 1, 0).getDate();
    return new Date(year, base.getMonth(), Math.min(base.getDate(), lastDay));
  };
  let next = occurrence(today.getFullYear());
  if (next < today) next = occurrence(today.getFullYear() + 1);
  // 纪念日本身还在未来：不要算到它之前的那一次
  if (next < base) next = occurrence(base.getFullYear());
  return next;
}

/** 从某个日期到今天过去了多久，形如「3 年 5 个月」；今天及未来返回空字符串 */
function elapsedSince(dateStr) {
  const start = parseDate(dateStr);
  const today = startOfToday();
  if (start >= today) return '';

  let years = today.getFullYear() - start.getFullYear();
  let months = today.getMonth() - start.getMonth();
  let days = today.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts = [];
  if (years > 0) parts.push(`${years} 年`);
  if (months > 0) parts.push(`${months} 个月`);
  if (years === 0 && days > 0) parts.push(`${days} 天`);
  return parts.join(' ') || '不到一天';
}

const BEIJING_OFFSET = 8 * 60 * 60 * 1000;

function beijingDate(value) {
  return new Date(new Date(value).getTime() + BEIJING_OFFSET);
}

function relTime(iso) {
  const then = new Date(iso);
  const diff = (Date.now() - then.getTime()) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
  const b = beijingDate(then);
  if (diff < 172800) return `昨天 ${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}`;
  return `${b.getUTCMonth() + 1}月${b.getUTCDate()}日 ${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}`;
}

function avatarHtml(emoji, cls = '', title = '', url = '') {
  if (url) {
    return `<span class="avatar ${cls}" title="${esc(title)}"><img src="${esc(appUrl(url))}" alt="${esc(title || '头像')}" loading="lazy" /></span>`;
  }
  if (!emoji) return `<span class="avatar empty ${cls}" title="${esc(title)}">?</span>`;
  return `<span class="avatar ${cls}" title="${esc(title)}">${esc(emoji)}</span>`;
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------------------------------------------------- 花朵 */

function makePetals() {
  const host = document.getElementById('petals');
  if (!host) return;
  host.innerHTML = '';
  const glyphs = ['🌸', '💗', '✨', '🤍', '🌷'];
  for (let i = 0; i < 9; i += 1) {
    const el = document.createElement('span');
    el.className = 'petal';
    el.textContent = glyphs[i % glyphs.length];
    el.style.left = `${Math.random() * 100}%`;
    el.style.fontSize = `${10 + Math.random() * 12}px`;
    el.style.animationDuration = `${14 + Math.random() * 18}s`;
    el.style.animationDelay = `${-Math.random() * 26}s`;
    el.style.setProperty('--drift', `${(Math.random() - 0.5) * 160}px`);
    el.style.setProperty('--spin', `${180 + Math.random() * 300}deg`);
    el.style.opacity = '0';
    host.appendChild(el);
  }
}

/* ---------------------------------------------------------- 登录 / 注册 */

function authError(message) {
  const box = $('#auth-error');
  if (!box) return;
  box.textContent = message;
  box.classList.add('show');
}

function clearAuthError() {
  const box = $('#auth-error');
  if (box) box.classList.remove('show');
}

function renderAuth(mode = 'login') {
  if (mode === 'twofactor' && !state._twoFactor) mode = 'login';
  state.user = null;
  state.space = null;
  state.partner = null;

  const config = state.authConfig || { hasUsers: true, registrationMode: 'code', requiresSiteCode: false };
  const registrationClosed = config.registrationMode === 'closed';
  const createCodeField = config.requiresSiteCode
    ? `<label class="field"><span>站点创建码</span>
          <input class="input" name="siteCode" maxlength="20" placeholder="向站长要 8 位创建码" autocomplete="off"
                 style="letter-spacing:.16em;text-transform:uppercase" /></label>
        <p class="auth-hint">创建新空间需要站长提供的创建码；如果只是加入 TA，请用「加入 TA」。</p>`
    : '';

  const forms = {
    create: `
      <form class="auth-form" id="auth-form" autocomplete="on">
        <label class="field"><span>你的昵称</span>
          <input class="input" name="nickname" maxlength="16" placeholder="TA 怎么叫你" required /></label>
        <div class="auth-row">
          <label class="field"><span>用户名</span>
            <input class="input" name="username" maxlength="24" placeholder="登录用" required /></label>
          <label class="field"><span>密码</span>
            <div class="password-field">
              <input class="input" type="password" name="password" minlength="6" placeholder="至少 6 位" required />
              <button type="button" class="pw-toggle" data-act="toggle-password" aria-label="显示密码">👁</button>
            </div></label>
        </div>
        <label class="field"><span>空间名字</span>
          <input class="input" name="spaceName" maxlength="30" placeholder="例如：小满与阿柚的秘密基地" /></label>
        <label class="field"><span>我们在一起的日子</span>
          <input class="input" type="date" name="startDate" value="${todayStr()}" max="${todayStr()}" required /></label>
        ${createCodeField}
        <label class="remember-row"><span class="switch"><input type="checkbox" name="remember" checked /><span class="switch-knob" aria-hidden="true"></span></span> 记住账号密码</label>
        <button class="btn btn-primary btn-block" type="submit">创建我们的小宇宙 💗</button>
        <p class="auth-hint">创建后会生成 6 位邀请码，发给 TA 就能住进来。</p>
      </form>`,
    join: `
      <form class="auth-form" id="auth-form" autocomplete="on">
        <label class="field"><span>邀请码</span>
          <input class="input" name="inviteCode" maxlength="6" placeholder="6 位字母数字" required
                 value="${esc(state._joinCode || '')}"
                 style="letter-spacing:.3em;text-transform:uppercase" /></label>
        <label class="field"><span>你的昵称</span>
          <input class="input" name="nickname" maxlength="16" placeholder="TA 怎么叫你" required /></label>
        <div class="auth-row">
          <label class="field"><span>用户名</span>
            <input class="input" name="username" maxlength="24" placeholder="登录用" required /></label>
          <label class="field"><span>密码</span>
            <div class="password-field">
              <input class="input" type="password" name="password" minlength="6" placeholder="至少 6 位" required />
              <button type="button" class="pw-toggle" data-act="toggle-password" aria-label="显示密码">👁</button>
            </div></label>
        </div>
        <label class="remember-row"><span class="switch"><input type="checkbox" name="remember" checked /><span class="switch-knob" aria-hidden="true"></span></span> 记住账号密码</label>
        <button class="btn btn-primary btn-block" type="submit">住进 TA 的小宇宙 ✨</button>
        <p class="auth-hint">邀请码在 TA 的「设置」页里，找不到就让 TA 发给你。</p>
      </form>`,
    login: `
      <form class="auth-form" id="auth-form" autocomplete="on">
        <label class="field"><span>用户名</span>
          <input class="input" name="username" maxlength="24" placeholder="你的用户名" autocomplete="username"
                 value="${esc(state._savedLogin.username || '')}" required /></label>
        <label class="field"><span>密码</span>
          <div class="password-field">
            <input class="input" type="password" name="password" placeholder="你的密码" autocomplete="current-password"
                   value="${esc(state._savedLogin.password || '')}" required />
            <button type="button" class="pw-toggle" data-act="toggle-password" aria-label="显示密码">👁</button>
          </div></label>
        <label class="remember-row"><span class="switch"><input type="checkbox" name="remember" checked /><span class="switch-knob" aria-hidden="true"></span></span> 记住账号密码</label>
        ${state._savedLogin.username ? `<p class="saved-login-hint">已记住 <b>${esc(state._savedLogin.username)}</b> 的账号密码 · <a data-act="forget-login">换个账号</a></p>` : ''}
        <button class="btn btn-primary btn-block" type="submit">回到我们的小宇宙</button>
        <p class="auth-hint">换设备时也在这里登录，回忆都还在。</p>
      </form>`,
    twofactor: state._twoFactor ? `
      <form class="auth-form" id="auth-form" autocomplete="one-time-code">
        <label class="field"><span>动态验证码</span>
          <input class="input auth-code-input" name="code" inputmode="numeric" maxlength="7"
                 placeholder="000 000" autocomplete="one-time-code" required /></label>
        <p class="auth-hint">打开验证器 App，输入给 <b>${esc(state._twoFactor.username)}</b> 的 6 位动态码，每 30 秒更新。</p>
        <button class="btn btn-primary btn-block" type="submit">确认并进入 💗</button>
      </form>` : ''
  };

  app.innerHTML = `
    <div class="auth">
      <div class="auth-stage">
        <span class="auth-badge">💗 our little universe</span>
        <h1 class="auth-title">只属于<br />我们两个人的<br /><em>小宇宙</em></h1>
        <p class="auth-lede">
          在一起的第几天、看过的每一场日落、没说出口的小情绪，
          和最想一起完成的 100 件小事 —— 都收在这里。
        </p>
        <div class="auth-features">
          <span class="chip">📅 纪念日倒数</span>
          <span class="chip">📷 恋爱相册</span>
          <span class="chip">💌 每日心情</span>
          <span class="chip">🌷 愿望清单</span>
        </div>
        <p class="auth-quote">“ 想和你一起，把普通的日子过得闪闪发光。 ”</p>
      </div>

      <div class="auth-panel card">
        ${mode === 'twofactor'
          ? `<div class="auth-panel-head auth-twofactor-head">
               <span class="auth-twofactor-icon">🔐</span>
               <h2 class="auth-panel-title">再确认一下</h2>
               <p class="auth-panel-sub">两步验证已开启，输入验证器里的动态码</p>
             </div>
             <div class="auth-error" id="auth-error"></div>
             ${forms.twofactor}
             <p class="auth-back-line"><a data-act="cancel-2fa">← 返回登录</a></p>`
          : mode === 'login'
            ? `<div class="auth-panel-head">
                 <h2 class="auth-panel-title">欢迎回来</h2>
                 <p class="auth-panel-sub">登录后继续你们的小宇宙</p>
               </div>
               <div class="auth-error" id="auth-error"></div>
               ${forms.login}
               <div class="auth-alt">
                 <span>还没有空间？</span>
                 ${registrationClosed
                   ? `<a data-auth-tab="join">用邀请码加入</a>`
                   : `<a data-auth-tab="create">创建我们的空间</a>
                      <span class="dot">·</span>
                      <a data-auth-tab="join">用邀请码加入</a>`}
               </div>`
            : registrationClosed && mode === 'create'
              ? `<div class="auth-tabs">
                   <button class="auth-tab active" data-auth-tab="create">创建空间</button>
                   <button class="auth-tab" data-auth-tab="join">加入 TA</button>
                 </div>
                 <div class="auth-closed">
                   <span class="auth-closed-icon">🔒</span>
                   <h3>站点暂未开放创建新空间</h3>
                   <p>如果你有 TA 的 6 位邀请码，可以用「加入 TA」住进已有小宇宙。</p>
                   <div class="auth-closed-actions">
                     <button class="btn btn-primary btn-sm" data-auth-tab="join">用邀请码加入</button>
                   </div>
                 </div>
                 <p class="auth-back-line"><a data-auth-tab="login">← 返回登录</a></p>`
              : `<div class="auth-tabs">
                   <button class="auth-tab ${mode === 'create' ? 'active' : ''}" data-auth-tab="create">创建空间</button>
                   <button class="auth-tab ${mode === 'join' ? 'active' : ''}" data-auth-tab="join">加入 TA</button>
                 </div>
                 <div class="auth-error" id="auth-error"></div>
                 ${forms[mode]}
                 <p class="auth-back-line"><a data-auth-tab="login">← 返回登录</a></p>`}
        <p class="auth-foot">只属于你们的私密空间 · 只有你们两个人能打开</p>
      </div>
    </div>
  `;

  $$('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.authTab;
      if (next === mode) return;
      if (next !== 'join') state._joinCode = '';
      state._twoFactor = null;
      renderAuth(next);
    });
  });

  const cancelTwoFactor = $('[data-act="cancel-2fa"]', app);
  if (cancelTwoFactor) {
    cancelTwoFactor.addEventListener('click', () => {
      state._twoFactor = null;
      renderAuth('login');
    });
  }

  if (mode === 'twofactor') {
    setTimeout(() => {
      const input = $('input[name="code"]', app);
      if (input) input.focus({ preventScroll: true });
    }, 80);
  }

  $$('[data-act="toggle-password"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const field = btn.closest('.password-field');
      const input = field && field.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? '🙈' : '👁';
      btn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    });
  });

  // 液态玻璃：让高光跟着鼠标走（触屏不启用）
  const panel = $('.auth-panel', app);
  if (panel && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let frame = 0;
    panel.addEventListener('pointermove', (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = panel.getBoundingClientRect();
        panel.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        panel.style.setProperty('--my', `${event.clientY - rect.top}px`);
      });
    });
    panel.addEventListener('pointerleave', () => {
      panel.style.setProperty('--mx', '70%');
      panel.style.setProperty('--my', '-8%');
    });
  }

  const form = $('#auth-form');
  if (!form) return;
  const submitLabels = {
    login: '回到我们的小宇宙',
    join: '住进 TA 的小宇宙 ✨',
    create: '创建我们的小宇宙 💗',
    twofactor: '确认并进入 💗'
  };
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAuthError();
    const submit = $('button[type="submit"]', form);
    submit.disabled = true;
    submit.textContent = '稍等一下…';
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      if (mode === 'twofactor') {
        const pending = state._twoFactor;
        if (!pending) {
          renderAuth('login');
          return;
        }
        const result = await api('/api/auth/login-2fa', {
          method: 'POST',
          body: {
            challenge: pending.challenge,
            code: data.code,
            remember: pending.remember
          }
        });
        await completeAuth(result, pending, '欢迎回来 💗');
        return;
      }

      const payload = mode === 'login'
        ? { username: data.username, password: data.password }
        : mode === 'join'
          ? {
              username: data.username,
              password: data.password,
              nickname: data.nickname,
              inviteCode: data.inviteCode
            }
          : {
              username: data.username,
              password: data.password,
              nickname: data.nickname,
              spaceName: data.spaceName,
              startDate: data.startDate,
              siteCode: data.siteCode || ''
            };
      payload.remember = data.remember === 'on';
      const result = await api(mode === 'login' ? '/api/auth/login' : '/api/auth/register', {
        method: 'POST',
        body: payload
      });
      if (result.needs2fa) {
        state._twoFactor = {
          challenge: result.challenge,
          username: data.username,
          password: data.password,
          remember: payload.remember
        };
        renderAuth('twofactor');
        return;
      }
      const message = mode === 'login'
        ? '欢迎回来 💗'
        : mode === 'join'
          ? '住进来啦，欢迎你 💗'
          : '你们的小宇宙建好啦 🎉';
      await completeAuth(
        result,
        { username: data.username, password: data.password, remember: payload.remember },
        message
      );
    } catch (error) {
      authError(error.message);
      submit.disabled = false;
      submit.textContent = submitLabels[mode] || '再试一次';
      if (mode === 'twofactor') {
        const input = $('input[name="code"]', form);
        if (input) {
          input.value = '';
          input.focus();
        }
      }
    }
  });
}

async function completeAuth(result, credentials, message) {
  if (credentials.remember) {
    await saveSavedLogin(credentials.username, credentials.password);
    state._savedLogin = { username: credentials.username, password: credentials.password };
  } else {
    await clearSavedLogin();
    state._savedLogin = { username: '', password: '' };
  }
  saveRememberToken(result.rememberToken);
  applySession(result);
  state._joinCode = '';
  state._twoFactor = null;
  location.hash = '#/home';
  renderShell();
  toast(message);
}

function applySession(result) {
  state.user = result.user;
  state.space = result.space;
  state.partner = result.partner;
  state.storage = result.storage || state.storage;
  state.security = result.security || state.security;
  reportDeviceHint();
}

async function reportDeviceHint() {
  try {
    const uaData = navigator.userAgentData;
    if (!uaData || typeof uaData.getHighEntropyValues !== 'function') return;
    const hints = await uaData.getHighEntropyValues(['model', 'platformVersion', 'architecture', 'bitness']);
    await api('/api/device-hint', {
      method: 'POST',
      body: {
        model: hints.model || '',
        platform: hints.platform || uaData.platform || '',
        platformVersion: hints.platformVersion || '',
        architecture: hints.architecture || '',
        bitness: hints.bitness || ''
      }
    });
  } catch {
    /* 浏览器不支持 Client Hints 就算了 */
  }
}

function saveRememberToken(token) {
  try {
    if (token) localStorage.setItem('cs_remember_token', token);
    else localStorage.removeItem('cs_remember_token');
  } catch {
    /* 隐私模式下不可用 */
  }
}

function getRememberToken() {
  try {
    return localStorage.getItem('cs_remember_token') || '';
  } catch {
    return '';
  }
}

/* ---------------------------------------------------------- 记住账号密码 */

const SAVED_USER_KEY = 'cs_last_username';
const SAVED_LOGIN_KEY = 'cs_saved_login_v1';

function openKeyDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('no indexeddb'));
      return;
    }
    const request = indexedDB.open('couple-space-keys', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('keys')) db.createObjectStore('keys');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idbGet(key) {
  return openKeyDb().then((db) => new Promise((resolve, reject) => {
    const request = db.transaction('keys', 'readonly').objectStore('keys').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}

function idbPut(key, value) {
  return openKeyDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction('keys', 'readwrite');
    tx.objectStore('keys').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

function idbDelete(key) {
  return openKeyDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction('keys', 'readwrite');
    tx.objectStore('keys').delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

async function deviceKey(create) {
  let key = await idbGet('device').catch(() => null);
  if (!key && create) {
    key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await idbPut('device', key);
  }
  return key;
}

async function saveSavedLogin(username, password) {
  try {
    localStorage.setItem(SAVED_USER_KEY, username);
  } catch {
    /* ignore */
  }
  try {
    if (!crypto.subtle) return;
    const key = await deviceKey(true);
    if (!key) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(password))
    );
    const payload = {
      iv: btoa(String.fromCharCode(...iv)),
      data: btoa(String.fromCharCode(...cipher))
    };
    localStorage.setItem(SAVED_LOGIN_KEY, JSON.stringify(payload));
  } catch {
    /* 加密不可用时只记用户名 */
  }
}

async function loadSavedLogin() {
  let username = '';
  try {
    username = localStorage.getItem(SAVED_USER_KEY) || '';
  } catch {
    /* ignore */
  }
  try {
    const raw = localStorage.getItem(SAVED_LOGIN_KEY);
    if (!raw || !crypto.subtle) return { username, password: '' };
    const payload = JSON.parse(raw);
    const key = await deviceKey(false);
    if (!key) return { username, password: '' };
    const iv = Uint8Array.from(atob(payload.iv), (c) => c.charCodeAt(0));
    const cipher = Uint8Array.from(atob(payload.data), (c) => c.charCodeAt(0));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    return { username, password: new TextDecoder().decode(plain) };
  } catch {
    return { username, password: '' };
  }
}

async function clearSavedLogin() {
  try {
    localStorage.removeItem(SAVED_LOGIN_KEY);
    localStorage.removeItem(SAVED_USER_KEY);
  } catch {
    /* ignore */
  }
  try {
    await idbDelete('device');
  } catch {
    /* ignore */
  }
}

/* ---------------------------------------------------------- 外壳 */

function renderShell() {
  if (!state.user || !state.space) {
    renderAuth();
    return;
  }

  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          <span class="brand-logo">💗</span>
          <div class="brand-text">
            <h1>${esc(state.space.name)}</h1>
            <p>TOGETHER SINCE ${fmtDot(state.space.startDate)}</p>
          </div>
        </div>
        <nav class="nav">
          ${NAV.map((item) => `<a class="nav-link" href="#/${item.id}" data-route="${item.id}">${item.label}</a>`).join('')}
        </nav>
        <div class="pair">
          <div class="avatar-pair">
            ${avatarHtml(state.user.avatar, '', state.user.nickname, state.user.avatarUrl)}
            ${state.partner ? avatarHtml(state.partner.avatar, '', state.partner.nickname, state.partner.avatarUrl) : avatarHtml('', '', '等待 TA')}
          </div>
          <a class="icon-btn" href="#/settings" title="设置">⚙️</a>
        </div>
      </header>

      <main class="main"><div class="view" id="view"></div></main>
    </div>

    <nav class="bottom-nav">
      ${NAV.map((item) => `
        <a class="bottom-link" href="#/${item.id}" data-route="${item.id}">
          <i>${item.icon}</i><span>${item.label}</span>
        </a>`).join('')}
    </nav>
  `;

  state.route = currentRoute();
  renderView();
}

function currentRoute() {
  const hash = location.hash.replace(/^#\/?/, '').split('?')[0];
  return NAV.some((item) => item.id === hash) ? hash : 'home';
}

function renderNav() {
  $$('[data-route]').forEach((el) => {
    el.classList.toggle('active', el.dataset.route === state.route);
  });
}

let viewSerial = 0;

async function renderView() {
  renderNav();
  const oldView = $('#view');
  if (!oldView) return;
  const serial = ++viewSerial;
  // 换成一个新的 view 节点，旧页面的异步请求回来后只会写进已卸载的节点，
  // 不会把用户已经切过去的新页面覆盖掉。
  const view = document.createElement('div');
  view.id = 'view';
  view.className = 'view';
  oldView.replaceWith(view);
  window.scrollTo({ top: 0 });
  view.innerHTML = `<div class="loading"><span class="boot-heart">💗</span><p>加载中…</p></div>`;

  try {
    if (state.route === 'home') await viewHome(view);
    else if (state.route === 'album') await viewAlbum(view);
    else if (state.route === 'notes') await viewNotes(view);
    else if (state.route === 'todos') await viewTodos(view);
    else if (state.route === 'dates') await viewDates(view);
    else if (state.route === 'settings') viewSettings(view);
  } catch (error) {
    if (serial !== viewSerial) return;
    if (error.status === 401) {
      renderAuth();
      return;
    }
    view.innerHTML = `<div class="empty-state"><span class="big">🥀</span><b>加载失败</b><p>${esc(error.message)}</p>
      <button class="btn btn-ghost btn-sm" data-act="reload">再试一次</button></div>`;
  }
}

/* ---------------------------------------------------------- 首页 */

function upcomingDates(dates) {
  return dates
    .map((item) => {
      const next = nextOccurrence(item.date, item.repeat);
      return { ...item, next, days: daysFromToday(next) };
    })
    .sort((a, b) => a.days - b.days);
}

async function viewHome(view) {
  const { space, partner, stats, photos, notes, dates, todos } = await api('/api/home');

  state._homePhotos = photos;
  state.space = space;
  state.partner = partner;

  const days = daysTogether();
  const dayNo = days >= 0 ? days + 1 : 0;
  const homeDates = dates.filter((item) => item.showOnHome !== false);
  const upcoming = upcomingDates(homeDates.filter((item) => item.countMode !== 'elapsed'))
    .filter((item) => item.days >= 0);
  const next = upcoming[0];
  const elapsed = homeDates
    .filter((item) => item.countMode === 'elapsed')
    .map((item) => {
      const diff = daysFromToday(parseDate(item.date));
      const base = Math.max(0, -diff) + (item.includeStartDay ? 1 : 0);
      return { ...item, elapsedDays: base, future: diff > 0 };
    })
    .filter((item) => !item.future)
    .sort((a, b) => a.elapsedDays - b.elapsedDays);
  const todoPct = stats.todos ? Math.round((stats.todosDone / stats.todos) * 100) : 0;

  let sideHtml = '';
  if (next) {
    const rest = upcoming.slice(1, 3);
    sideHtml = `
      <div class="next-card">
        <div class="next-top">
          <span class="tag">下一个纪念日</span>
          <span>${esc(next.emoji)}</span>
        </div>
        <div class="next-title">${esc(next.title)}</div>
        <div class="next-main">
          <span class="n">${next.days === 0 ? '今天' : next.days}</span>
          ${next.days === 0 ? '<span class="u">🎉</span>' : '<span class="u">天后</span>'}
        </div>
        <div class="next-date">${fmtDot(next.next)} · ${weekdayCN(next.next)}</div>
      </div>
      ${rest.length ? `<div class="mini-list">${rest.map((item) => `
        <div class="mini-item"><span>${esc(item.emoji)}</span><span>${esc(item.title)}</span>
          <span class="m">${item.days === 0 ? '今天' : `${item.days} 天后`}</span></div>`).join('')}</div>` : ''}
    `;
  } else {
    sideHtml = `
      <div class="next-card">
        <div class="next-top"><span class="tag">${dates.length ? '最近没有节日' : '还没有纪念日'}</span></div>
        <div class="next-title" style="margin-top:8px">${dates.length ? '下一次心动还在路上' : '把重要的日子记下来吧'}</div>
        <p class="next-date" style="margin-top:6px;line-height:1.7">生日、第一次见面、在一起的周年…<br />每一次倒计时，都是一次心动。</p>
        <button class="btn btn-primary btn-sm" style="margin-top:14px" data-act="add-date">${dates.length ? '再添加一个日子' : '添加第一个纪念日'}</button>
      </div>
    `;
  }

  if (elapsed.length) {
    sideHtml += `
      <span class="side-title" style="padding-left:4px">已经走过的日子</span>
      <div class="mini-list">
        ${elapsed.slice(0, 2).map((item) => `
          <div class="mini-item"><span>${esc(item.emoji)}</span><span>${esc(item.title)}</span>
            <span class="m">${item.elapsedDays === 0 ? '今天' : `已经 ${item.elapsedDays} 天`}</span></div>`).join('')}
      </div>
    `;
  }

  view.innerHTML = `
    <section class="hero card">
      <div class="hero-copy">
        <span class="eyebrow">Together since ${fmtDot(space.startDate)}</span>
        <div class="days">
          <span class="num" id="day-num">${days >= 0 ? days : '—'}</span>
          <span class="unit">天</span>
        </div>
        <p class="hero-meta">今天是我们的第 <b>${dayNo || '—'}</b> 天 · 已经一起走过 <b>${Math.max(days, 0)}</b> 个日夜</p>
        <div class="hero-people">
          <div class="avatar-pair">
            ${avatarHtml(state.user.avatar, 'avatar-lg', state.user.nickname, state.user.avatarUrl)}
            ${partner ? avatarHtml(partner.avatar, 'avatar-lg', partner.nickname, partner.avatarUrl) : avatarHtml('', 'avatar-lg', '等待 TA')}
          </div>
          <div class="people-names">
            ${esc(state.user.nickname)} <span style="color:var(--rose)">♡</span> ${partner ? esc(partner.nickname) : '等 TA 来'}
            <small>${partner ? '两个人的小宇宙 · 正在运行' : '把邀请码发给 TA，一起住进来'}</small>
          </div>
        </div>
      </div>
      <aside class="hero-side">
        <span class="side-title">接下来的日子</span>
        ${sideHtml}
      </aside>
    </section>

    <section class="stats">
      ${statCard('📷', stats.photos, '张照片')}
      ${statCard('💌', stats.notes, '条留言')}
      ${statCard('🌷', `${stats.todosDone}/${stats.todos}`, '件事完成')}
      ${statCard('📅', stats.dates, '个纪念日')}
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title"><span class="dot"></span>最近的回忆</h2>
          <p class="section-sub">照片会替我们记住那些瞬间</p>
        </div>
        <a class="link-more" href="#/album">全部相册 →</a>
      </div>
      ${photos.length
        ? `<div class="photo-strip">${photos.map((photo, index) => photoTile(photo, index, 'home')).join('')}</div>`
        : `<div class="empty-state card"><span class="big">🌷</span><b>相册还是空的</b><p>上传第一张合照，让这里热闹起来。</p>
             <a class="btn btn-primary btn-sm" href="#/album">去添加照片</a></div>`}
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title"><span class="dot"></span>最近的心事</h2>
          <p class="section-sub">每天一点小小的分享</p>
        </div>
        <a class="link-more" href="#/notes">去留言 →</a>
      </div>
      ${notes.length
        ? `<div class="note-list">${notes.map(noteBubble).join('')}</div>`
        : `<div class="empty-state card"><span class="big">💌</span><b>还没有留言</b><p>今天的心情，说给 TA 听。</p>
             <a class="btn btn-primary btn-sm" href="#/notes">写第一条</a></div>`}
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title"><span class="dot"></span>要一起做的事</h2>
          <p class="section-sub">${stats.todos ? `已经完成 ${stats.todosDone} 件，还差 ${stats.todos - stats.todosDone} 件` : '列一张只属于我们的愿望清单'}</p>
        </div>
        <a class="link-more" href="#/todos">查看清单 →</a>
      </div>
      <div class="todo-panel card">
        <div class="todo-top">
          <div class="ring" style="--pct:${todoPct}"><span>${todoPct}%</span></div>
          <div class="todo-top-text">
            <h3>${stats.todos ? '一起完成的第 ' + stats.todosDone + ' 件事' : '还没有想做的事'}</h3>
            <p>${stats.todos ? `还有 ${stats.todos - stats.todosDone} 件小事在等着我们` : '想一起看的电影、想去的城市、想吃的店…'}</p>
          </div>
        </div>
        ${todos.length
          ? `<div class="todo-list">${todos.slice(0, 4).map(todoItem).join('')}</div>`
          : `<div class="todo-add">
               <input class="input" id="home-todo-input" maxlength="120" placeholder="例如：一起去看一次海" />
               <button class="btn btn-primary" data-act="home-add-todo">加入</button>
             </div>`}
      </div>
    </section>

    <p class="page-foot">${esc(state.user.nickname)} &amp; ${partner ? esc(partner.nickname) : '…'} · 数据只属于我们</p>
  `;

  if (!todos.length) {
    const input = $('#home-todo-input');
    const submit = async () => {
      const content = input.value.trim();
      if (!content) return;
      try {
        await api('/api/todos', { method: 'POST', body: { content } });
        toast('记下啦 🌷');
        renderView();
      } catch (error) {
        toast(error.message);
      }
    };
    $('[data-act="home-add-todo"]').addEventListener('click', submit);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') submit();
    });
  }
}

function statCard(icon, value, label) {
  return `<div class="stat"><span class="stat-icon">${icon}</span>
    <div><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div></div>`;
}

function photoTile(photo, index, scope) {
  return `<figure class="photo" data-act="open-photo" data-index="${index}" data-scope="${scope}">
    <img src="${esc(appUrl(photo.url))}" alt="${esc(photo.caption || '我们的照片')}" loading="lazy" decoding="async" />
    ${photo.source === 'date' ? '<span class="photo-source">纪念日</span>' : ''}
    <span class="when">${fmtDot(photo.takenOn)}</span>
    ${photo.caption ? `<figcaption class="cap">${esc(photo.caption)}</figcaption>` : ''}
  </figure>`;
}

function noteBubble(note, deletable = false) {
  const mine = note.userId === state.user.id;
  const voice = note.audioUrl
    ? `<audio class="note-audio" controls preload="none" src="${esc(note.audioUrl)}"></audio>`
    : '';
  return `<div class="note ${mine ? 'mine' : ''}">
    ${avatarHtml(note.avatar, 'avatar-sm', note.nickname, note.avatarUrl)}
    <div class="note-body">
      <div class="note-head">
        <span class="note-name">${esc(note.nickname)}</span>
        <span class="note-time">${relTime(note.createdAt)}</span>
      </div>
      <div class="note-text">${voice}<span class="mo">${esc(note.mood)}</span>${esc(note.content)}</div>
    </div>
    ${deletable ? `<button class="note-del" data-note-id="${note.id}" aria-label="删除留言">✕</button>` : ''}
  </div>`;
}

function todoItem(todo) {
  const who = todo.doneBy === state.user.id ? '我' : (state.partner && todo.doneBy === state.partner.id ? state.partner.nickname : '');
  return `<div class="todo-item ${todo.done ? 'done' : ''}">
    <button class="check" data-act="toggle-todo" data-id="${todo.id}" aria-label="完成">✓</button>
    <div class="todo-text">${esc(todo.content)}</div>
    ${todo.done && who ? `<span class="todo-by">${esc(who)} 完成了</span>` : ''}
    <button class="del" data-act="del-todo" data-id="${todo.id}" aria-label="删除">✕</button>
  </div>`;
}

/* ---------------------------------------------------------- 相册 */

async function viewAlbum(view) {
  const { photos, albums } = await api('/api/photos');
  state._albums = albums;
  const albumIds = new Set(albums.map((album) => String(album.id)));
  if (state._albumFilter !== 'all' && !albumIds.has(String(state._albumFilter))) {
    state._albumFilter = 'all';
  }
  const filter = state._albumFilter;
  const selectedAlbum = filter === 'all'
    ? null
    : albums.find((album) => String(album.id) === String(filter)) || null;
  const filtered = filter === 'all'
    ? photos
    : photos.filter((photo) => String(photo.albumId) === String(filter));

  const groups = new Map();
  filtered.forEach((photo, index) => {
    const key = String(photo.takenOn).slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ photo, index });
  });

  view.innerHTML = `
    <div class="album-bar">
      <div>
        <h2 class="section-title" style="font-size:26px"><span class="dot"></span>我们的相册</h2>
        <p class="section-sub">${filter === 'all'
          ? (photos.length ? `全部 ${photos.length} 张回忆，分成 ${albums.length} 个相册` : '还没有照片，去留下第一个瞬间吧')
          : `${esc(selectedAlbum ? selectedAlbum.name : '')} · ${filtered.length} 张照片`}</p>
      </div>
      <button class="btn btn-primary" data-act="upload">＋ 上传照片</button>
    </div>

    <div class="album-chips">
      <button class="album-chip ${filter === 'all' ? 'active' : ''}" data-act="pick-album" data-album="all">
        全部 <em>${photos.length}</em>
      </button>
      ${albums.map((album) => `
        <button class="album-chip ${String(filter) === String(album.id) ? 'active' : ''}"
                data-act="pick-album" data-album="${album.id}">
          ${album.kind === 'dates' ? '💗' : album.kind === 'daily' ? '🏡' : '🗂️'}
          ${esc(album.name)} <em>${album.count}</em>
        </button>`).join('')}
    </div>

    ${filtered.length
      ? Array.from(groups.entries()).map(([month, list]) => {
          const [y, m] = month.split('-');
          return `<section class="month-row">
            <div class="month-label">
              <b>${y}</b>
              <span>${Number(m)} 月</span>
              <small>${list.length} 张回忆</small>
            </div>
            <div class="photo-grid">${list.map(({ photo, index }) => photoTile(photo, index, 'album')).join('')}</div>
          </section>`;
        }).join('')
      : filter === 'all'
        ? `<div class="empty-state card album-empty"><span class="big">📷</span>
            <b>相册还是空的</b>
            <p>一起看过的日落、吃过的路边摊、<br />随手拍下的丑照，都值得被收藏。</p>
            <button class="btn btn-primary" data-act="upload" style="margin-top:8px">上传第一张照片</button>
          </div>`
        : `<div class="empty-state card album-empty"><span class="big">${selectedAlbum && selectedAlbum.kind === 'dates' ? '💗' : '🗂️'}</span>
            <b>「${esc(selectedAlbum ? selectedAlbum.name : '')}」还没有照片</b>
            <p>${selectedAlbum && selectedAlbum.kind === 'dates'
              ? '在纪念日里给重要的日子配一张照片，<br />就会自动出现在这个相册。'
              : '把同一次旅行、同一个主题的照片<br />一起放进这个相册吧。'}</p>
            ${selectedAlbum && selectedAlbum.kind === 'dates'
              ? `<a class="btn btn-primary" href="#/dates" style="margin-top:8px">去添加纪念日</a>`
              : `<button class="btn btn-primary" data-act="upload" style="margin-top:8px">上传到这个相册</button>`}
          </div>`}
  `;

  state._photos = filtered;
}

/* ---------------------------------------------------------- 留言 */

async function viewNotes(view) {
  const [notesRes, draftRes] = await Promise.all([
    api('/api/notes'),
    api('/api/draft').catch(() => ({ draft: null }))
  ]);
  const { notes } = notesRes;
  const serverDraft = draftRes ? draftRes.draft : null;

  view.innerHTML = `
    <div class="section-head" style="margin-top:0">
      <div>
        <h2 class="section-title" style="font-size:26px"><span class="dot"></span>今天想说的话</h2>
        <p class="section-sub">好的坏的都可以，反正是说给 TA 听</p>
      </div>
    </div>

    <div class="composer card">
      <div class="mood-row" id="mood-row">
        ${MOODS.map((mood, index) => `<button class="mood-chip ${index === 0 ? 'active' : ''}" data-act="pick-mood" data-mood="${mood}" type="button">${mood}</button>`).join('')}
      </div>
      <textarea class="textarea" id="note-input" maxlength="500" placeholder="此刻的心情，想对 TA 说点什么…"></textarea>
      <div class="composer-actions">
        <span class="composer-hint" id="draft-status">Ctrl / ⌘ + Enter 也能发送</span>
        <div class="composer-buttons">
          <button class="btn btn-ghost btn-sm" data-act="save-draft">存草稿</button>
          <button class="btn btn-primary" data-act="send-note">说给 TA 听</button>
        </div>
      </div>
    </div>

    <div class="note-list" id="note-list" style="margin-top:18px">
      ${notes.length ? notes.map((note) => noteBubble(note, true)).join('') : `
        <div class="empty-state card"><span class="big">💌</span><b>这里还很安静</b>
        <p>写下第一句话，让 TA 打开时看到你的心事。</p></div>`}
    </div>
  `;

  state._mood = MOODS[0];
  const input = $('#note-input');
  const list = $('#note-list');
  const draftStatus = $('#draft-status');
  const draftKey = `cs_note_draft_${state.space.id}_${state.user.id}`;
  const defaultHint = 'Ctrl / ⌘ + Enter 也能发送';
  let syncSeq = 0;

  const draftTime = (ts) => {
    const d = new Date(Number(ts) || Date.now());
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const setStatus = (text) => {
    draftStatus.textContent = text || defaultHint;
    draftStatus.classList.toggle('saved', Boolean(text));
  };

  const readLocal = () => {
    try {
      return JSON.parse(localStorage.getItem(draftKey) || 'null');
    } catch {
      return null;
    }
  };

  const writeLocal = (draft) => {
    try {
      if (draft && draft.content) localStorage.setItem(draftKey, JSON.stringify(draft));
      else localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
  };

  const paintMood = (mood) => {
    if (!MOODS.includes(mood)) return;
    state._mood = mood;
    $$('.mood-chip', $('#mood-row')).forEach((el) => el.classList.toggle('active', el.dataset.mood === mood));
  };

  const saveDraft = async (silent = true) => {
    const content = input.value;
    const mood = state._mood;

    if (!content.trim()) {
      writeLocal(null);
      setStatus('');
      ++syncSeq;
      api('/api/draft', { method: 'DELETE' }).catch(() => {});
      if (!silent) toast('草稿已清空');
      return;
    }

    const updatedAt = Date.now();
    writeLocal({ content, mood, updatedAt });
    setStatus(`草稿已保存 ${draftTime(updatedAt)}`);

    const seq = ++syncSeq;
    try {
      const { draft } = await api('/api/draft', { method: 'POST', body: { content, mood } });
      if (seq === syncSeq && draft) {
        writeLocal(draft);
        setStatus(`草稿已同步 ${draftTime(draft.updatedAt)}`);
      }
      if (!silent) toast('草稿已保存，其他设备也能看到');
    } catch {
      if (seq === syncSeq) setStatus('已保存在本机（未同步）');
      if (!silent) toast('已保存在本机，网络恢复后会再同步');
    }
  };

  const clearDraft = () => {
    writeLocal(null);
    setStatus('');
    ++syncSeq;
    api('/api/draft', { method: 'DELETE' }).catch(() => {});
  };

  // 本地和服务端各有一份时，取更新时间较新的
  const localDraft = readLocal();
  let chosen = null;
  if (localDraft && serverDraft) {
    chosen = Number(serverDraft.updatedAt || 0) > Number(localDraft.updatedAt || 0) ? serverDraft : localDraft;
  } else {
    chosen = serverDraft || localDraft;
  }

  if (chosen && chosen.content) {
    input.value = chosen.content;
    paintMood(chosen.mood);
    writeLocal(chosen);
    setStatus(`${chosen === serverDraft ? '已同步草稿' : '已恢复草稿'} ${draftTime(chosen.updatedAt)}`);

    // 本地更新，推给服务器，让其它设备也能拿到
    if (
      chosen === localDraft &&
      (!serverDraft || Number(localDraft.updatedAt || 0) > Number(serverDraft.updatedAt || 0))
    ) {
      saveDraft(true);
    }
  } else if (serverDraft && chosen === serverDraft && !chosen.content) {
    // 别的设备已经发送或清空了草稿
    writeLocal(null);
    setStatus('');
  }

  let draftTimer = null;
  input.addEventListener('input', () => {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => saveDraft(true), 600);
  });

  const send = async () => {
    const content = input.value.trim();
    if (!content) {
      toast('写点什么再发送吧');
      input.focus();
      return;
    }
    try {
      const { note } = await api('/api/notes', { method: 'POST', body: { content, mood: state._mood } });
      const empty = $('.empty-state', list);
      if (empty) empty.remove();
      list.insertAdjacentHTML('afterbegin', noteBubble(note, true));
      input.value = '';
      clearDraft();
      toast('已经送到 TA 心里了 💌');
    } catch (error) {
      toast(error.message);
    }
  };

  $('[data-act="send-note"]').addEventListener('click', send);
  $('[data-act="save-draft"]').addEventListener('click', () => saveDraft(false));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      send();
    }
  });

  $('#mood-row').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-mood]');
    if (!btn) return;
    state._mood = btn.dataset.mood;
    $$('.mood-chip', $('#mood-row')).forEach((el) => el.classList.toggle('active', el === btn));
    if (input.value.trim()) saveDraft(true);
  });
}

/* ---------------------------------------------------------- 清单 */

async function viewTodos(view) {
  const { todos } = await api('/api/todos');
  const done = todos.filter((item) => item.done).length;
  const pct = todos.length ? Math.round((done / todos.length) * 100) : 0;

  view.innerHTML = `
    <div class="page-narrow">
      <div class="section-head" style="margin-top:0">
        <div>
          <h2 class="section-title" style="font-size:26px"><span class="dot"></span>恋爱清单</h2>
          <p class="section-sub">想和你一起做的每一件小事</p>
        </div>
      </div>

      <div class="todo-panel card">
        <div class="todo-top">
          <div class="ring" style="--pct:${pct}"><span>${pct}%</span></div>
          <div class="todo-top-text">
            <h3>${todos.length ? `完成 ${done} / ${todos.length} 件` : '还没有开始写'}</h3>
            <p>${todos.length === 0 ? '从一件小事开始，比如「一起做顿饭」' : done === todos.length ? '全部都完成啦，你们也太厉害了吧 🎉' : '慢慢来，我们有一辈子的时间'}</p>
          </div>
        </div>

        <div class="todo-add">
          <input class="input" id="todo-input" maxlength="120" placeholder="想一起做点什么？" />
          <button class="btn btn-primary" data-act="add-todo">加入清单</button>
        </div>

        <div class="todo-list">
          ${todos.length ? todos.map(todoItem).join('') : `
            <div class="empty-state"><span class="big">🌷</span><b>清单空空的</b>
            <p>写下第一件想一起做的事吧。</p></div>`}
        </div>
      </div>
    </div>
  `;

  const input = $('#todo-input');
  const add = async () => {
    const content = input.value.trim();
    if (!content) return;
    try {
      await api('/api/todos', { method: 'POST', body: { content } });
      input.value = '';
      toast('记下了，等我们一起完成 🌷');
      renderView();
    } catch (error) {
      toast(error.message);
    }
  };
  $('[data-act="add-todo"]').addEventListener('click', add);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') add();
  });
}

/* ---------------------------------------------------------- 纪念日 */

async function viewDates(view) {
  const { dates } = await api('/api/dates');
  const list = upcomingDates(dates).sort((a, b) => {
    const aPast = a.days < 0;
    const bPast = b.days < 0;
    if (aPast !== bPast) return aPast ? 1 : -1;
    return aPast ? b.days - a.days : a.days - b.days;
  });
  state._dates = list;

  view.innerHTML = `
    <div class="section-head" style="margin-top:0">
      <div>
        <h2 class="section-title" style="font-size:26px"><span class="dot"></span>我们的纪念日</h2>
        <p class="section-sub">重要的日子，一天都不要忘</p>
      </div>
      <button class="btn btn-primary" data-act="add-date">＋ 添加日子</button>
    </div>

    ${list.length
      ? `<div class="date-grid">${list.map(dateCard).join('')}</div>`
      : `<div class="empty-state card"><span class="big">📅</span><b>还没有纪念日</b>
          <p>把生日、第一次见面的日子、在一起的那天<br />都放进来，让每一天都有期待。</p>
          <button class="btn btn-primary" data-act="add-date" style="margin-top:8px">添加第一个纪念日</button>
        </div>`}
  `;
}

function dateCard(item) {
  const days = item.days;
  const rawElapsed = -daysFromToday(parseDate(item.date));
  const elapsedDays = rawElapsed + (item.includeStartDay ? 1 : 0);
  const showElapsed = item.countMode === 'elapsed' && rawElapsed >= 0;
  const number = showElapsed ? elapsedDays : days === 0 ? '今天' : Math.abs(days);
  const unit = showElapsed ? '天前' : days === 0 ? '🎉' : days > 0 ? '天后' : '天前';
  const elapsed = elapsedSince(item.date);
  const photo = item.photoUrl ? appUrl(item.photoUrl) : '';

  return `<article class="date-card ${photo ? 'has-photo' : ''}" data-emoji="${esc(item.emoji)}">
    <button class="del" data-act="del-date" data-id="${item.id}" aria-label="删除">✕</button>
    ${photo
      ? `<div class="date-cover" data-act="open-date-photo" role="button" tabindex="0"
              data-url="${esc(item.photoUrl)}" data-title="${esc(item.title)}" data-date="${esc(item.date)}"
              title="点开查看大图">
           <img src="${esc(photo)}" alt="${esc(item.title)}" loading="lazy" decoding="async" />
           <span class="date-cover-hint" data-act="date-photo" data-id="${item.id}">换照片</span>
         </div>`
      : `<button type="button" class="date-cover date-cover-empty" data-act="date-photo" data-id="${item.id}" title="给这个日子配一张照片">
           <span class="date-cover-empty-icon" aria-hidden="true">📷</span>
           <span class="date-cover-empty-text">配一张照片</span>
         </button>`}
    <div class="date-body" data-act="edit-date" data-id="${item.id}" role="button" tabindex="0" title="点击修改这个日子">
      <div class="date-head">
        <span class="date-emoji">${esc(item.emoji)}</span>
      </div>
      <h3 class="date-title">${esc(item.title)}</h3>
      <div class="date-value ${days === 0 ? 'today' : ''}"><b>${number}</b><span>${unit}</span></div>
      <div class="date-sub">
        <span class="date-tag">${item.repeat ? '每年' : '仅此一次'}</span>
        ${item.showOnHome === false ? '<span class="date-tag off">首页隐藏</span>' : ''}
        <span>${fmtDot(item.next)} · ${weekdayCN(item.next)}</span>
      </div>
      ${elapsed ? `<div class="date-elapsed">已经 ${elapsed}</div>` : ''}
    </div>
  </article>`;
}

/* ---------------------------------------------------------- 设置 */

function viewSettings(view) {
  const partner = state.partner;
  const twoFactorAvailable = Boolean(state.security && state.security.twoFactorEnabled);
  const twoFactorActive = twoFactorAvailable && state.user.twoFactorEnabled;
  view.innerHTML = `
    <div class="section-head" style="margin-top:0">
      <div>
        <h2 class="section-title" style="font-size:26px"><span class="dot"></span>我们的小宇宙</h2>
        <p class="section-sub">把这里调成你们喜欢的样子</p>
      </div>
    </div>

    <div class="settings-grid">
      <div class="settings-col">
        <section class="panel card settings-profile">
          <h3 class="panel-title">我的样子</h3>
          <p class="panel-sub">传一张你们的合照，或者挑一个 emoji</p>

          <div class="avatar-edit">
            <span class="avatar avatar-xl" id="avatar-preview">${state.user.avatarUrl ? `<img src="${esc(appUrl(state.user.avatarUrl))}" alt="头像" />` : esc(state.user.avatar)}</span>
            <div class="avatar-edit-side">
              <div class="avatar-edit-buttons">
                <button class="btn btn-primary btn-sm" data-act="upload-avatar">上传照片</button>
                <button class="btn btn-ghost btn-sm" data-act="reset-avatar">用 emoji</button>
              </div>
              <p class="invite-hint">JPG / PNG / WebP，会帮你裁成方形</p>
            </div>
            <input type="file" id="avatar-file" accept="image/*" hidden />
          </div>

          <div class="avatar-picker" id="avatar-picker">
            ${AVATARS.map((emoji) => `<button class="avatar-option ${emoji === state.user.avatar && !state.user.avatarUrl ? 'active' : ''}" data-avatar="${emoji}">${emoji}</button>`).join('')}
          </div>
          <label class="field"><span>昵称</span>
            <input class="input" id="nickname-input" maxlength="16" value="${esc(state.user.nickname)}" /></label>
          <div class="settings-foot">
            <span class="invite-hint">照片只保存在你们自己的空间里。</span>
            <button class="btn btn-primary btn-sm" data-act="save-profile">保存</button>
          </div>
        </section>

        <section class="panel card settings-invite">
          <h3 class="panel-title">邀请 TA</h3>
          <p class="panel-sub">${partner ? '你们已经住在一起啦，这里只有彼此。' : '把下面这串邀请码发给 TA，让 TA 住进来。'}</p>
          <div class="invite-box">
            <div style="flex:1">
              <div class="invite-code">${esc(state.space.inviteCode)}</div>
              <p class="invite-hint">${partner ? '邀请码已使用 · 只有你们两个人能看到这里' : '六位邀请码 · 一次有效'}</p>
            </div>
            <button class="btn btn-ghost btn-sm" data-act="copy-invite">复制</button>
          </div>
          <div style="margin-top:16px">
            <div class="pair-row">
              ${avatarHtml(state.user.avatar, '', state.user.nickname, state.user.avatarUrl)}
              <div class="who"><b>${esc(state.user.nickname)}</b><small>@${esc(state.user.username)} · 我</small></div>
              <span class="date-tag">房主</span>
            </div>
            <div class="pair-row">
              ${partner ? avatarHtml(partner.avatar, '', partner.nickname, partner.avatarUrl) : avatarHtml('', '', '等待 TA')}
              <div class="who"><b>${partner ? esc(partner.nickname) : '还空着一个位置'}</b>
                <small>${partner ? `@${esc(partner.username)} · 我的另一半` : '等 TA 用邀请码加入'}</small></div>
            </div>
          </div>
        </section>

      </div>

      <div class="settings-col">
        <section class="panel card settings-space">
          <h3 class="panel-title">空间设置</h3>
          <p class="panel-sub">名字和开始的那一天，随时都可以改</p>
          <label class="field"><span>空间名字</span>
            <input class="input" id="space-name-input" maxlength="30" value="${esc(state.space.name)}" /></label>
          <label class="field"><span>在一起的日子</span>
            <input class="input" type="date" id="start-date-input" max="${todayStr()}" value="${esc(state.space.startDate)}" /></label>
          ${storageMeter(state.storage)}
          <div class="settings-foot">
            <span class="invite-hint">已经一起走过 ${Math.max(daysTogether(), 0)} 天</span>
            <button class="btn btn-primary btn-sm" data-act="save-space">保存</button>
          </div>
        </section>

        <section class="panel card settings-letters">
          <h3 class="panel-title">信封</h3>
          <p class="panel-sub">写一封信，生成专属链接；对方点开就是拆信封，9 种样式可选。</p>
          <div class="welcome-mini">
            <div class="welcome-mini-icon">💌</div>
            <div class="welcome-mini-text">
              <b>写一封给 TA</b>
              <small>写完自动复制链接，可直接发微信</small>
            </div>
          </div>
          <div class="settings-foot">
            <span class="invite-hint">链接谁拿到都能看，发错了记得在信件列表里收回。</span>
            <a class="btn btn-primary btn-sm" href="/letters" target="_blank" rel="noopener">去写信</a>
          </div>
        </section>

        <section class="panel card settings-welcome">
          <h3 class="panel-title">专属邀请页</h3>
          <p class="panel-sub">给 TA 一个单独的入口：打开是一封信，里面带着邀请码，点一下就能进来。</p>
          <div class="welcome-mini">
            <div class="welcome-mini-icon">💌</div>
            <div class="welcome-mini-text">
              <b id="welcome-page-title">写给 ${partner ? esc(partner.nickname) : 'TA'}</b>
              <small id="welcome-page-url">正在生成专属链接…</small>
            </div>
          </div>
          <div class="settings-foot welcome-foot">
            <span class="invite-hint">称呼、标题和信的内容都可以自己写。</span>
            <div class="settings-actions">
              <button class="btn btn-ghost btn-sm" data-act="copy-welcome-page">复制链接</button>
              <button class="btn btn-primary btn-sm" data-act="edit-welcome-page">编辑内容</button>
            </div>
          </div>
        </section>

        <section class="panel card settings-account">
          <h3 class="panel-title">账号与安全</h3>
          <p class="panel-sub">${twoFactorAvailable ? '改密码会让其它设备下线；两步验证给登录再加一道锁。' : '改密码会让其它设备下线；两步验证由站长统一控制，当前未开放。'}</p>
          <div class="account-list">
            <div class="account-item">
              <div class="account-item-text">
                <b>登录密码</b>
                <small>定期换一个只有你们知道的密码</small>
              </div>
              <button class="btn btn-ghost btn-sm" data-act="change-password">修改</button>
            </div>
            <div class="account-item">
              <div class="account-item-text">
                <b>两步验证
                  <span class="security-badge ${twoFactorActive ? 'on' : ''}">${twoFactorAvailable ? (twoFactorActive ? '已开启' : '未开启') : '未开放'}</span>
                </b>
                <small>${twoFactorAvailable
                  ? (twoFactorActive ? '登录时还需要输入验证器里的动态码' : '用验证器 App 增加一道动态码保护')
                  : '站长暂未开启，当前只用密码登录'}</small>
              </div>
              ${twoFactorAvailable ? `<button class="btn btn-ghost btn-sm" data-act="${twoFactorActive ? 'disable-2fa' : 'setup-2fa'}">${twoFactorActive ? '关闭' : '开启'}</button>` : ''}
            </div>
          </div>
          <div class="settings-foot">
            <button class="btn btn-ghost btn-sm" data-act="logout">退出登录</button>
            <span class="invite-hint">当前账号：@${esc(state.user.username)}</span>
          </div>
        </section>
      </div>
    </div>

    </div>
  `;

  let pickedAvatar = state.user.avatar;
  // null = 没改，'' = 移除照片，data URL = 新照片
  let pendingAvatarImage = null;

  const preview = $('#avatar-preview');
  const avatarFile = $('#avatar-file');

  const paintPreview = () => {
    const src = pendingAvatarImage === null
      ? (state.user.avatarUrl ? appUrl(state.user.avatarUrl) : '')
      : pendingAvatarImage;
    preview.innerHTML = src ? `<img src="${esc(src)}" alt="头像预览" />` : esc(pickedAvatar);
  };

  $('[data-act="upload-avatar"]').addEventListener('click', () => avatarFile.click());

  avatarFile.addEventListener('change', async () => {
    const file = avatarFile.files[0];
    if (!file) return;
    try {
      pendingAvatarImage = await compressAvatar(file);
      paintPreview();
      toast('照片准备好啦，记得点保存 ✨');
    } catch (error) {
      toast(error.message);
    }
    avatarFile.value = '';
  });

  $('[data-act="reset-avatar"]').addEventListener('click', () => {
    pendingAvatarImage = '';
    paintPreview();
  });

  $('#avatar-picker').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-avatar]');
    if (!btn) return;
    pickedAvatar = btn.dataset.avatar;
    pendingAvatarImage = '';
    $$('.avatar-option', $('#avatar-picker')).forEach((el) => el.classList.toggle('active', el === btn));
    paintPreview();
  });

  $('[data-act="save-profile"]').addEventListener('click', async () => {
    const nickname = $('#nickname-input').value.trim();
    if (!nickname) return toast('昵称不能为空');
    try {
      const payload = { nickname, avatar: pickedAvatar };
      if (pendingAvatarImage !== null) payload.avatarImage = pendingAvatarImage;
      const { user, storage } = await api('/api/profile', { method: 'PATCH', body: payload });
      state.user = user;
      if (storage) state.storage = storage;
      pendingAvatarImage = null;
      toast('保存好啦 ✨');
      renderShell();
      location.hash = '#/settings';
    } catch (error) {
      toast(error.message);
    }
  });

  $('[data-act="save-space"]').addEventListener('click', async () => {
    const name = $('#space-name-input').value.trim();
    const startDate = $('#start-date-input').value;
    try {
      const { space } = await api('/api/space', { method: 'PATCH', body: { name, startDate } });
      state.space = space;
      toast('空间已更新 💗');
      renderShell();
      location.hash = '#/settings';
    } catch (error) {
      toast(error.message);
    }
  });

  [
    ['change-password', openPasswordDialog],
    ['setup-2fa', openTwoFactorSetup],
    ['disable-2fa', openTwoFactorDisable]
  ].forEach(([action, handler]) => {
    const button = $(`[data-act="${action}"]`);
    if (button) button.addEventListener('click', handler);
  });

  api('/api/me')
    .then(({ storage, security }) => {
      if (security) state.security = security;
      if (!storage) return;
      state.storage = storage;
      const meter = $('#storage-meter');
      if (meter) meter.outerHTML = storageMeter(storage);
    })
    .catch(() => {});

  $('[data-act="copy-invite"]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(state.space.inviteCode);
      toast('邀请码已复制，发给 TA 吧 💌');
    } catch {
      toast(`邀请码：${state.space.inviteCode}`);
    }
  });

  const welcomeUrlEl = $('#welcome-page-url');
  api('/api/welcome-page')
    .then((data) => {
      state.welcomePage = data;
      const titleEl = $('#welcome-page-title');
      if (titleEl) titleEl.textContent = `写给 ${data.page.to}`;
      if (welcomeUrlEl) welcomeUrlEl.textContent = data.url;
    })
    .catch(() => {
      if (welcomeUrlEl) welcomeUrlEl.textContent = '生成失败，点「编辑内容」重试';
    });

  $('[data-act="copy-welcome-page"]').addEventListener('click', async () => {
    try {
      const data = state.welcomePage || (await api('/api/welcome-page'));
      state.welcomePage = data;
      await navigator.clipboard.writeText(data.url);
      toast('专属链接已复制，发给 TA 吧 💌');
    } catch (error) {
      toast(error.message);
    }
  });

  $('[data-act="edit-welcome-page"]').addEventListener('click', async () => {
    try {
      const data = state.welcomePage || (await api('/api/welcome-page'));
      state.welcomePage = data;
      openWelcomeEditor(data);
    } catch (error) {
      toast(error.message);
    }
  });
}

/* ---------------------------------------------------------- 弹层 */

function openModal(html) {
  modalRoot.innerHTML = `<div class="modal-backdrop" data-act="modal-backdrop">${html}</div>`;
  document.body.style.overflow = 'hidden';
  setTimeout(() => {
    const field = modalRoot.querySelector('input:not([type="file"]):not([type="checkbox"]), textarea');
    if (field) field.focus({ preventScroll: true });
  }, 80);
}

function closeModal() {
  if (state._cleanup) {
    state._cleanup();
    state._cleanup = null;
  }
  modalRoot.innerHTML = '';
  document.body.style.overflow = '';
}

function openPasswordDialog() {
  openModal(`
    <form class="modal security-modal" id="password-form">
      <div class="modal-head">
        <h3 class="modal-title">修改登录密码</h3>
        <button type="button" class="icon-btn" data-act="close-modal" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <label class="field"><span>当前密码</span>
          <input class="input" type="password" name="currentPassword" autocomplete="current-password" required /></label>
        <label class="field"><span>新密码</span>
          <input class="input" type="password" name="newPassword" minlength="8" autocomplete="new-password" placeholder="至少 8 位" required /></label>
        <label class="field"><span>再输一次新密码</span>
          <input class="input" type="password" name="confirmPassword" minlength="8" autocomplete="new-password" required /></label>
        <p class="field-hint">保存后，其它设备上的登录会立即失效，需要用新密码重新登录。</p>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-act="close-modal">取消</button>
          <button type="submit" class="btn btn-primary">保存新密码</button>
        </div>
      </div>
    </form>
  `);

  const form = $('#password-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    if (data.newPassword !== data.confirmPassword) return toast('两次输入的新密码不一样');
    if (data.newPassword.length < 8) return toast('新密码至少 8 位');
    const submit = $('button[type="submit"]', form);
    submit.disabled = true;
    submit.textContent = '保存中…';
    try {
      const hasSavedLogin = Boolean(state._savedLogin.username);
      const result = await api('/api/account/password', {
        method: 'POST',
        body: {
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
          keepRemember: hasSavedLogin || Boolean(getRememberToken())
        }
      });
      saveRememberToken(result.rememberToken || '');
      if (hasSavedLogin) {
        await saveSavedLogin(state.user.username, data.newPassword);
        state._savedLogin = { username: state.user.username, password: data.newPassword };
      }
      closeModal();
      toast('密码已更新，其它设备已退出登录');
    } catch (error) {
      toast(error.message);
      submit.disabled = false;
      submit.textContent = '保存新密码';
    }
  });
}

function openTwoFactorSetup() {
  if (!(state.security && state.security.twoFactorEnabled)) {
    return toast('站长暂未开启两步验证');
  }
  if (state.user.twoFactorEnabled) return openTwoFactorDisable();
  openModal(`
    <form class="modal security-modal" id="twofa-start-form">
      <div class="modal-head">
        <h3 class="modal-title">开启两步验证</h3>
        <button type="button" class="icon-btn" data-act="close-modal" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <p class="security-intro">开启后，登录时除了密码，还需要输入验证器 App 里每 30 秒刷新的 6 位动态码。</p>
        <label class="field"><span>先确认一下当前密码</span>
          <input class="input" type="password" name="password" autocomplete="current-password" required /></label>
        <p class="field-hint">下一步会显示一串只属于这个账号的验证密钥，不要发给别人。</p>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-act="close-modal">取消</button>
          <button type="submit" class="btn btn-primary">下一步</button>
        </div>
      </div>
    </form>
  `);

  const form = $('#twofa-start-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const submit = $('button[type="submit"]', form);
    submit.disabled = true;
    submit.textContent = '生成中…';
    try {
      const result = await api('/api/account/2fa/setup', {
        method: 'POST',
        body: { password: data.password }
      });
      openTwoFactorSecret(result);
    } catch (error) {
      toast(error.message);
      submit.disabled = false;
      submit.textContent = '下一步';
    }
  });
}

function openTwoFactorSecret(data) {
  openModal(`
    <form class="modal security-modal" id="twofa-enable-form">
      <div class="modal-head">
        <h3 class="modal-title">绑定验证器</h3>
        <button type="button" class="icon-btn" data-act="close-modal" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <div class="totp-step"><b>1</b><span>在验证器 App 里添加账号</span></div>
        <p class="field-hint">Google Authenticator、1Password、Microsoft Authenticator 都可以，手动输入下面这串密钥。</p>
        <div class="totp-secret-row">
          <code id="totp-secret">${esc(data.secretPretty)}</code>
          <button type="button" class="btn btn-ghost btn-sm" data-act="copy-totp">复制</button>
        </div>
        <a class="totp-link" href="${esc(data.otpauth)}">在手机验证器里打开</a>
        <div class="totp-step"><b>2</b><span>输入验证器显示的 6 位动态码</span></div>
        <label class="field"><span>动态验证码</span>
          <input class="input auth-code-input" type="text" name="code" inputmode="numeric" maxlength="7"
                 placeholder="000 000" autocomplete="one-time-code" required /></label>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-act="close-modal">取消</button>
          <button type="submit" class="btn btn-primary">开启两步验证</button>
        </div>
      </div>
    </form>
  `);

  $('[data-act="copy-totp"]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(data.secret);
      toast('验证密钥已复制');
    } catch {
      toast(`验证密钥：${data.secret}`);
    }
  });

  const form = $('#twofa-enable-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const code = String(new FormData(form).get('code') || '');
    const submit = $('button[type="submit"]', form);
    submit.disabled = true;
    submit.textContent = '验证中…';
    try {
      await api('/api/account/2fa/enable', { method: 'POST', body: { code } });
      state.user.twoFactorEnabled = true;
      closeModal();
      renderShell();
      toast('两步验证已开启，下次登录会多一步确认');
    } catch (error) {
      toast(error.message);
      submit.disabled = false;
      submit.textContent = '开启两步验证';
    }
  });
}

function openTwoFactorDisable() {
  if (!(state.security && state.security.twoFactorEnabled)) {
    return toast('站长暂未开启两步验证');
  }
  openModal(`
    <form class="modal security-modal" id="twofa-disable-form">
      <div class="modal-head">
        <h3 class="modal-title">关闭两步验证</h3>
        <button type="button" class="icon-btn" data-act="close-modal" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <p class="security-intro">关闭后，登录只需要密码。确认是本人操作再继续。</p>
        <label class="field"><span>当前密码</span>
          <input class="input" type="password" name="password" autocomplete="current-password" required /></label>
        <label class="field"><span>验证器动态码</span>
          <input class="input auth-code-input" type="text" name="code" inputmode="numeric" maxlength="7"
                 placeholder="000 000" autocomplete="one-time-code" required /></label>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-act="close-modal">取消</button>
          <button type="submit" class="btn btn-danger">关闭两步验证</button>
        </div>
      </div>
    </form>
  `);

  const form = $('#twofa-disable-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const submit = $('button[type="submit"]', form);
    submit.disabled = true;
    submit.textContent = '关闭中…';
    try {
      await api('/api/account/2fa/disable', {
        method: 'POST',
        body: { password: data.password, code: data.code }
      });
      state.user.twoFactorEnabled = false;
      closeModal();
      renderShell();
      toast('两步验证已关闭');
    } catch (error) {
      toast(error.message);
      submit.disabled = false;
      submit.textContent = '关闭两步验证';
    }
  });
}

function openWelcomeEditor(data) {
  const page = data.page;
  openModal(`
    <form class="modal welcome-modal" id="welcome-page-form">
      <div class="modal-head">
        <h3 class="modal-title">写给 TA 的专属页</h3>
        <button type="button" class="icon-btn" data-act="close-modal" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-row">
          <label class="field"><span>TA 的称呼</span>
            <input class="input" name="to" maxlength="24" value="${esc(page.to)}" required /></label>
          <label class="field"><span>你的落款</span>
            <input class="input" name="from" maxlength="24" value="${esc(page.from)}" required /></label>
        </div>
        <label class="field"><span>标题</span>
          <input class="input" name="title" maxlength="40" value="${esc(page.title)}" required /></label>
        <label class="field"><span>信的内容</span>
          <textarea class="input textarea" name="message" maxlength="600" rows="6" required>${esc(page.message)}</textarea></label>
        <label class="field"><span>专属链接</span>
          <div class="copy-field">
            <input class="input" id="welcome-modal-url" readonly value="${esc(data.url)}" />
            <button type="button" class="btn btn-ghost btn-sm" data-act="copy-welcome-modal">复制</button>
          </div>
        </label>
        <p class="field-hint">链接里包含邀请码，只发给 TA；不要发到公开的地方。</p>
        <div class="modal-foot">
          <a class="btn btn-ghost btn-sm" href="${esc(data.url)}" target="_blank" rel="noopener">预览</a>
          <button type="button" class="btn btn-ghost" data-act="close-modal">取消</button>
          <button type="submit" class="btn btn-primary">保存</button>
        </div>
      </div>
    </form>
  `);

  const form = $('#welcome-page-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = $('button[type="submit"]', form);
    submit.disabled = true;
    submit.textContent = '保存中…';
    try {
      const body = Object.fromEntries(new FormData(form).entries());
      const result = await api('/api/welcome-page', { method: 'POST', body });
      state.welcomePage = result;
      const titleEl = $('#welcome-page-title');
      if (titleEl) titleEl.textContent = `写给 ${result.page.to}`;
      const urlEl = $('#welcome-page-url');
      if (urlEl) urlEl.textContent = result.url;
      closeModal();
      toast('专属页已经更新，发给 TA 吧 💌');
    } catch (error) {
      toast(error.message);
      submit.disabled = false;
      submit.textContent = '保存';
    }
  });

  $('[data-act="copy-welcome-modal"]').addEventListener('click', async () => {
    const url = $('#welcome-modal-url').value;
    try {
      await navigator.clipboard.writeText(url);
      toast('链接已复制');
    } catch {
      toast(url);
    }
  });
}

function confirmDialog(text, okText = '删除') {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.style.zIndex = '150';
    wrap.innerHTML = `
      <div class="modal" style="width:min(370px,100%);border-radius:24px">
        <div class="modal-body" style="padding:26px 24px 20px">
          <p style="font-size:14.5px;line-height:1.75;color:var(--ink-soft)">${text}</p>
          <div class="modal-foot" style="margin-top:8px">
            <button class="btn btn-ghost btn-sm" data-c="0">再想想</button>
            <button class="btn btn-primary btn-sm" data-c="1">${okText}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-c]');
      if (btn) {
        wrap.remove();
        resolve(btn.dataset.c === '1');
      } else if (event.target === wrap) {
        wrap.remove();
        resolve(false);
      }
    });
  });
}

function openLightbox(photos, index, options = {}) {
  let current = index;
  const render = () => {
    const photo = photos[current];
    modalRoot.innerHTML = `
      <div class="lightbox" data-act="modal-backdrop">
        <button class="lightbox-close" data-act="close-modal" aria-label="关闭">✕</button>
        <div class="stage"><img src="${esc(appUrl(photo.url))}" alt="${esc(photo.caption || '照片')}" /></div>
        <div class="lightbox-bar">
          <div class="cap">${esc(photo.caption || '没有写说明的一张照片')}
            <small>${fmtCN(photo.takenOn)}${photo.source === 'date' ? ' · 来自纪念日' : ''}${photos.length > 1 ? ` · ${current + 1} / ${photos.length}` : ''}</small></div>
          ${options.deletable === false || photo.source === 'date' ? '' : `<button class="btn btn-ghost btn-sm" data-act="del-photo" data-id="${photo.id}">删除</button>`}
        </div>
      </div>`;
    document.body.style.overflow = 'hidden';
  };
  render();

  const onKey = (event) => {
    if (event.key === 'Escape') {
      closeModal();
    } else if (event.key === 'ArrowRight' && photos.length > 1) {
      current = (current + 1) % photos.length;
      render();
    } else if (event.key === 'ArrowLeft' && photos.length > 1) {
      current = (current - 1 + photos.length) % photos.length;
      render();
    }
  };
  document.addEventListener('keydown', onKey);
  state._cleanup = () => document.removeEventListener('keydown', onKey);
}

/* ---------------------------------------------------------- 上传 */

function compressImage(file, max = 1600, quality = 0.86) {
  return new Promise((resolve, reject) => {
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('照片太大了，选小于 15MB 的吧'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取照片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('这张照片没法解析，换一张试试'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readOriginalImage(file, max = 9 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      reject(new Error('原图只支持 JPG / PNG / WebP'));
      return;
    }
    if (file.size > max) {
      reject(new Error(`原图不能超过 ${Math.round(max / 1024 / 1024)}MB，请关闭原图或换一张`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取照片失败'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

/** 头像：居中裁成正方形，压到 512px */
function compressAvatar(file, size = 512, quality = 0.9) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('只能选图片哦'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('照片太大了，选小于 15MB 的吧'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取照片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('这张照片没法解析，换一张试试'));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(
          img,
          (img.width - side) / 2,
          (img.height - side) / 2,
          side,
          side,
          0,
          0,
          size,
          size
        );
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** 打开裁剪/旋转编辑器，返回 dataURL；取消返回 null */
function editImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('只能选图片哦'));
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      reject(new Error('照片太大了，选小于 20MB 的吧'));
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => openImageEditor(img, objectUrl, resolve);
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('这张照片没法解析，换一张试试'));
    };
    img.src = objectUrl;
  });
}

function openImageEditor(img, objectUrl, resolve) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop editor-backdrop';
  wrap.innerHTML = `
    <div class="modal editor-modal" role="dialog" aria-label="调整照片">
      <div class="modal-head">
        <h3 class="modal-title">调整照片</h3>
        <button type="button" class="icon-btn" data-editor-close aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <div class="editor-stage" id="editor-stage"><canvas id="editor-canvas"></canvas></div>
        <div class="editor-controls">
          <button type="button" class="btn btn-ghost btn-sm" data-rotate="-1">↺ 左转</button>
          <button type="button" class="btn btn-ghost btn-sm" data-rotate="1">↻ 右转</button>
          <input class="editor-zoom" type="range" min="1" max="3" step="0.01" value="1" aria-label="缩放" />
        </div>
        <p class="editor-hint">拖动照片调整位置，滑杆缩放。会按 16:9 裁切，卡片上看到的就是这一块。</p>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-editor-cancel>取消</button>
          <button type="button" class="btn btn-primary" data-editor-save>用这张</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(wrap);

  const stage = wrap.querySelector('#editor-stage');
  const canvas = wrap.querySelector('#editor-canvas');
  const zoomInput = wrap.querySelector('.editor-zoom');
  const ctx = canvas.getContext('2d');
  const vw = Math.max(260, stage.clientWidth || 560);
  const vh = Math.round((vw * 9) / 16);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = '100%';
  canvas.style.height = 'auto';
  stage.style.height = `${vh}px`;

  const view = { rotation: 0, zoom: 1, x: 0, y: 0, base: 1 };

  const dims = () => (view.rotation % 2 ? { w: img.height, h: img.width } : { w: img.width, h: img.height });

  const clamp = () => {
    const { w, h } = dims();
    const s = view.base * view.zoom;
    const maxX = Math.max(0, (w * s - vw) / 2);
    const maxY = Math.max(0, (h * s - vh) / 2);
    view.x = Math.min(maxX, Math.max(-maxX, view.x));
    view.y = Math.min(maxY, Math.max(-maxY, view.y));
  };

  const draw = () => {
    const { w, h } = dims();
    view.base = Math.max(vw / w, vh / h);
    clamp();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(vw / 2 + view.x, vh / 2 + view.y);
    ctx.rotate((view.rotation * Math.PI) / 2);
    const s = view.base * view.zoom;
    ctx.scale(s, s);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  };
  draw();

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    originX = view.x;
    originY = view.y;
    canvas.classList.add('dragging');
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    view.x = originX + (event.clientX - startX);
    view.y = originY + (event.clientY - startY);
    draw();
  });
  const stopDrag = (event) => {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('dragging');
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      view.zoom = Math.min(3, Math.max(1, view.zoom - event.deltaY * 0.0015));
      zoomInput.value = String(view.zoom);
      draw();
    },
    { passive: false }
  );

  zoomInput.addEventListener('input', () => {
    view.zoom = Number(zoomInput.value);
    draw();
  });

  wrap.querySelectorAll('[data-rotate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      view.rotation = (view.rotation + Number(btn.dataset.rotate) + 4) % 4;
      view.zoom = 1;
      view.x = 0;
      view.y = 0;
      zoomInput.value = '1';
      draw();
    });
  });

  const finish = (result) => {
    document.removeEventListener('keydown', onKey);
    wrap.remove();
    URL.revokeObjectURL(objectUrl);
    resolve(result);
  };

  const onKey = (event) => {
    if (event.key === 'Escape') finish(null);
  };
  document.addEventListener('keydown', onKey);

  wrap.addEventListener('click', (event) => {
    if (event.target === wrap) finish(null);
  });
  wrap.querySelector('[data-editor-close]').addEventListener('click', () => finish(null));
  wrap.querySelector('[data-editor-cancel]').addEventListener('click', () => finish(null));

  wrap.querySelector('[data-editor-save]').addEventListener('click', () => {
    const W = 1280;
    const H = 720;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const octx = out.getContext('2d');
    const sf = W / vw;
    octx.fillStyle = '#fff';
    octx.fillRect(0, 0, W, H);
    octx.save();
    octx.translate(W / 2 + view.x * sf, H / 2 + view.y * sf);
    octx.rotate((view.rotation * Math.PI) / 2);
    const s = view.base * view.zoom * sf;
    octx.scale(s, s);
    octx.drawImage(img, -img.width / 2, -img.height / 2);
    octx.restore();
    finish(out.toDataURL('image/jpeg', 0.9));
  });
}

async function openUpload() {
  let albums;
  try {
    const data = await api('/api/albums');
    albums = data.albums || [];
    state._albums = albums;
  } catch (error) {
    toast(error.message);
    return;
  }
  const normalAlbums = albums.filter((album) => album.kind !== 'dates');
  const preferred = normalAlbums.find((album) => String(album.id) === String(state._albumFilter))
    || normalAlbums.find((album) => album.kind === 'daily')
    || normalAlbums[0]
    || null;
  const selectedAlbumId = preferred ? String(preferred.id) : '__new';

  openModal(`
    <form class="modal" id="upload-form" style="width:min(520px,100%)">
      <div class="modal-head">
        <h3 class="modal-title">放进新的回忆</h3>
        <button type="button" class="icon-btn" data-act="close-modal" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <label class="drop" id="drop">
          <input type="file" id="photo-file" accept="image/*" hidden />
          <span class="drop-icon">🌸</span>
          <b>点击选择一张照片</b>
          <small>支持 JPG / PNG / WebP，默认压缩；可勾选原图</small>
        </label>
        <div class="drop-preview" id="drop-preview"></div>
        <label class="remember-row upload-original">
          <span class="switch"><input type="checkbox" id="upload-original" /><span class="switch-knob" aria-hidden="true"></span></span>
          上传原图（不压缩，单张 ≤ 9MB）
        </label>
        <p class="invite-hint">开启后保留原始画质；超过 9MB 的原图请关闭此开关。</p>
        <label class="field"><span>放进哪个相册</span>
          <select class="input" name="albumId" id="upload-album">
            ${normalAlbums.map((album) => `
              <option value="${album.id}" ${String(album.id) === selectedAlbumId ? 'selected' : ''}>
                ${album.kind === 'daily' ? '🏡' : '🗂️'} ${esc(album.name)}
              </option>`).join('')}
            <option value="__new" ${selectedAlbumId === '__new' ? 'selected' : ''}>＋ 新建相册…</option>
          </select></label>
        <label class="field" id="new-album-field" ${selectedAlbumId === '__new' ? '' : 'hidden'}>
          <span>新相册名字</span>
          <input class="input" name="newAlbumName" maxlength="20" placeholder="例如：旅行 / 生日 / 夏天" />
        </label>
        <label class="field"><span>这一天的故事</span>
          <input class="input" name="caption" maxlength="120" placeholder="例如：第一次一起看海" /></label>
        <label class="field"><span>日期</span>
          <input class="input" type="date" name="takenOn" value="${todayStr()}" max="${todayStr()}" /></label>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-act="close-modal">取消</button>
          <button type="submit" class="btn btn-primary" id="upload-submit" disabled>收进相册</button>
        </div>
      </div>
    </form>
  `);

  const form = $('#upload-form');
  const fileInput = $('#photo-file');
  const drop = $('#drop');
  const preview = $('#drop-preview');
  const submit = $('#upload-submit');
  const originalInput = $('#upload-original');
  const albumSelect = $('#upload-album');
  const newAlbumField = $('#new-album-field');
  let payload = null;
  let selectedFile = null;
  let useOriginal = false;

  albumSelect.addEventListener('change', () => {
    const creating = albumSelect.value === '__new';
    newAlbumField.hidden = !creating;
    if (creating) {
      const input = $('input[name="newAlbumName"]', newAlbumField);
      if (input) input.focus();
    }
  });

  const buildPayload = async () => {
    if (!selectedFile) return;
    submit.disabled = true;
    drop.querySelector('small').textContent = useOriginal ? '正在读取原图…' : '正在压缩…';
    try {
      payload = useOriginal ? await readOriginalImage(selectedFile) : await compressImage(selectedFile);
      const bytes = Math.round(payload.length * 0.75);
      const sizeText = bytes >= 1024 * 1024
        ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
        : `${Math.round(bytes / 1024)} KB`;
      drop.querySelector('small').textContent = `${useOriginal ? '原图' : '已压缩'} · 约 ${sizeText}`;
      preview.innerHTML = `<img src="${payload}" alt="预览" />`;
      submit.disabled = false;
    } catch (error) {
      toast(error.message);
      payload = null;
      submit.disabled = true;
      drop.querySelector('small').textContent = useOriginal
        ? '原图读取失败，可关闭原图后压缩上传'
        : '处理失败，换一张试试';
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('只能选图片哦');
      return;
    }
    selectedFile = file;
    drop.classList.add('has-file');
    drop.querySelector('b').textContent = file.name.length > 26 ? file.name.slice(0, 26) + '…' : file.name;
    await buildPayload();
  };

  originalInput.addEventListener('change', () => {
    useOriginal = originalInput.checked;
    buildPayload();
  });

  fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));
  drop.addEventListener('dragover', (event) => {
    event.preventDefault();
    drop.classList.add('drag');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('drag');
    handleFile(event.dataTransfer.files[0]);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!payload) return toast('先选一张照片吧');
    submit.disabled = true;
    submit.textContent = '上传中…';
    const formData = new FormData(form);
    const albumValue = String(formData.get('albumId') || '');
    const albumName = String(formData.get('newAlbumName') || '').trim();
    if (albumValue === '__new' && !albumName) {
      toast('给新相册起个名字吧');
      submit.disabled = false;
      submit.textContent = '收进相册';
      return;
    }
    try {
      const body = {
        image: payload,
        caption: formData.get('caption'),
        takenOn: formData.get('takenOn') || todayStr()
      };
      if (albumValue === '__new') body.albumName = albumName;
      else body.albumId = Number(albumValue) || null;
      const result = await api('/api/photos', { method: 'POST', body });
      closeModal();
      toast(`已收进「${result.album ? result.album.name : '相册'}」📷`);
      renderView();
    } catch (error) {
      toast(error.message);
      submit.disabled = false;
      submit.textContent = '收进相册';
    }
  });
}

/* ---------------------------------------------------------- 纪念日弹层 */

function openDateModal(item = null) {
  const isEdit = Boolean(item);
  let emoji = isEdit ? item.emoji : DATE_EMOJIS[0];
  let countMode = isEdit ? item.countMode || 'countdown' : 'countdown';
  let datePhoto = null;
  let removePhoto = false;
  const existingPhoto = isEdit && item.photoUrl ? appUrl(item.photoUrl) : '';

  openModal(`
    <form class="modal" id="date-form">
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? '修改这个日子' : '记下一个重要的日子'}</h3>
        <button type="button" class="icon-btn" data-act="close-modal" aria-label="关闭">✕</button>
      </div>
      <div class="modal-body">
        <label class="field"><span>叫它什么</span>
          <input class="input" name="title" maxlength="40" placeholder="例如：第一次见面 / 小满的生日" required
                 value="${esc(item ? item.title : '')}" /></label>
        <label class="field"><span>日期</span>
          <input class="input" type="date" name="date" value="${item ? item.date : todayStr()}" required /></label>
        <div class="field"><span>配一张照片（可选）</span>
          <label class="drop drop-sm" id="date-drop">
            <input type="file" id="date-file" accept="image/*" hidden />
            <span class="drop-icon">🖼️</span>
            <b>${existingPhoto ? '换一张照片' : '和这一天有关的照片'}</b>
            <small>可裁剪、旋转；也可以开启原图，不传也没关系</small>
          </label>
          <div class="drop-preview" id="date-preview">${existingPhoto ? `<img src="${existingPhoto}" alt="当前照片" />` : ''}</div>
          <button type="button" class="btn btn-ghost btn-sm date-photo-remove" id="date-photo-remove" ${existingPhoto ? '' : 'hidden'}>移除照片</button>
          <label class="remember-row upload-original date-original-row">
            <span class="switch"><input type="checkbox" id="date-original" /><span class="switch-knob" aria-hidden="true"></span></span>
            上传原图（不裁剪、不压缩，单张 ≤ 9MB）
          </label>
          <p class="invite-hint" id="date-photo-hint">开启后会跳过裁剪编辑器，保留原始画质；关闭时会先裁成卡片比例。</p>
        </div>
        <div class="field"><span>主数字显示</span>
          <div class="mode-picker" id="mode-picker">
            <button type="button" class="mode-option ${countMode === 'countdown' ? 'active' : ''}" data-mode="countdown">距离下次</button>
            <button type="button" class="mode-option ${countMode === 'elapsed' ? 'active' : ''}" data-mode="elapsed">已经过去</button>
          </div>
          <p class="field-hint">「已经过去」适合在一起的纪念日：大数字显示从那天到今天的天数。</p>
          <label class="switch-row">
            <input type="checkbox" name="includeStart" ${isEdit && item.includeStartDay ? 'checked' : ''} />
            <span>把起始日算作第 1 天<small>只在「已经过去」时生效：当天显示 1 天，第二天显示 2 天</small></span>
          </label>
        </div>
        <div class="field"><span>选个小图标</span>
          <div class="emoji-picker" id="emoji-picker">
            ${DATE_EMOJIS.map((option) => `<button type="button" class="emoji-option ${option === emoji ? 'active' : ''}" data-emoji="${option}">${option}</button>`).join('')}
          </div>
        </div>
        <label class="switch-row">
          <input type="checkbox" name="repeat" ${!isEdit || item.repeat ? 'checked' : ''} />
          <span>每年都过一次<small>生日、周年纪念这类日子</small></span>
        </label>
        <label class="switch-row">
          <input type="checkbox" name="showOnHome" ${!isEdit || item.showOnHome !== false ? 'checked' : ''} />
          <span>在首页展示这个日子<small>关闭后只在本页显示，不进入首页“接下来的日子”</small></span>
        </label>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-act="close-modal">取消</button>
          <button type="submit" class="btn btn-primary">${isEdit ? '保存修改' : '记下来 💗'}</button>
        </div>
      </div>
    </form>
  `);

  $('#emoji-picker').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-emoji]');
    if (!btn) return;
    emoji = btn.dataset.emoji;
    $$('.emoji-option').forEach((el) => el.classList.toggle('active', el === btn));
  });

  $('#mode-picker').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-mode]');
    if (!btn) return;
    countMode = btn.dataset.mode;
    $$('.mode-option', $('#mode-picker')).forEach((el) => el.classList.toggle('active', el === btn));
  });

  const dateFile = $('#date-file');
  const dateDrop = $('#date-drop');
  const datePreview = $('#date-preview');
  const removeBtn = $('#date-photo-remove');
  const dateOriginalInput = $('#date-original');
  const datePhotoHint = $('#date-photo-hint');
  const dateDefaultHint = '可裁剪、旋转；也可以开启原图，不传也没关系';
  let dateFileSelected = null;
  let dateUseOriginal = false;

  const processDateFile = async () => {
    const file = dateFileSelected;
    if (!file) return;
    dateDrop.querySelector('small').textContent = dateUseOriginal ? '正在读取原图…' : '正在打开编辑器…';
    try {
      const result = dateUseOriginal ? await readOriginalImage(file) : await editImage(file);
      if (!result) {
        dateDrop.querySelector('small').textContent = dateDefaultHint;
        return;
      }
      datePhoto = result;
      removePhoto = false;
      dateDrop.classList.add('has-file');
      dateDrop.querySelector('small').textContent = dateUseOriginal ? '原图已选好（不裁剪）' : '照片准备好啦 ✓';
      datePreview.innerHTML = `<img src="${datePhoto}" alt="照片预览" />`;
      removeBtn.hidden = false;
      datePhotoHint.textContent = dateUseOriginal
        ? '已选择原图：不会裁剪或压缩，卡片会自动裁切显示。'
        : '已选择照片：会按卡片比例裁切。';
    } catch (error) {
      toast(error.message);
      dateDrop.querySelector('small').textContent = dateUseOriginal
        ? '原图读取失败，可关闭原图再选'
        : '处理失败，换一张试试';
    }
  };

  dateFile.addEventListener('change', () => {
    dateFileSelected = dateFile.files[0] || null;
    dateFile.value = '';
    if (dateFileSelected) processDateFile();
  });

  dateOriginalInput.addEventListener('change', () => {
    dateUseOriginal = dateOriginalInput.checked;
    datePhotoHint.textContent = dateUseOriginal
      ? '开启后会跳过裁剪编辑器，保留原始画质；单张 ≤ 9MB。'
      : '关闭时会先裁成卡片比例；开启则保留原图。';
    if (dateFileSelected) processDateFile();
  });

  removeBtn.addEventListener('click', () => {
    datePhoto = null;
    dateFileSelected = null;
    removePhoto = true;
    datePreview.innerHTML = '';
    dateDrop.classList.remove('has-file');
    dateDrop.querySelector('small').textContent = dateDefaultHint;
    removeBtn.hidden = true;
    datePhotoHint.textContent = '开启后会跳过裁剪编辑器，保留原始画质；关闭时会先裁成卡片比例。';
    dateOriginalInput.checked = false;
    dateUseOriginal = false;
  });

  const form = $('#date-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    try {
      const payload = {
        title: data.get('title'),
        date: data.get('date'),
        emoji,
        repeat: data.get('repeat') === 'on',
        countMode,
        showOnHome: data.get('showOnHome') === 'on',
        includeStartDay: data.get('includeStart') === 'on'
      };
      if (datePhoto) payload.image = datePhoto;
      else if (removePhoto) payload.image = '';

      await api(isEdit ? `/api/dates/${item.id}` : '/api/dates', {
        method: isEdit ? 'PATCH' : 'POST',
        body: payload
      });
      closeModal();
      toast(isEdit ? '改好啦 📅' : '又多了一个值得期待的日子 📅');
      renderView();
    } catch (error) {
      toast(error.message);
    }
  });
}

/* ---------------------------------------------------------- 全局事件 */

document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-act]');
  if (!target) return;
  const act = target.dataset.act;

  switch (act) {
    case 'modal-backdrop':
      if (event.target === target) closeModal();
      break;
    case 'close-modal':
      closeModal();
      break;
    case 'reload':
      renderView();
      break;
    case 'upload':
      openUpload();
      break;
    case 'pick-album':
      state._albumFilter = target.dataset.album || 'all';
      renderView();
      break;
    case 'add-date':
      openDateModal();
      break;
    case 'edit-date': {
      const id = Number(target.dataset.id);
      const item = (state._dates || []).find((entry) => entry.id === id);
      if (item) openDateModal(item);
      break;
    }
    case 'open-photo': {
      const list = target.dataset.scope === 'home' ? (state._homePhotos || []) : (state._photos || []);
      openLightbox(list, Number(target.dataset.index));
      break;
    }
    case 'del-photo': {
      const id = Number(target.dataset.id);
      const ok = await confirmDialog('确定要把这张照片删掉吗？删掉就找不回来了。');
      if (!ok) return;
      try {
        await api(`/api/photos/${id}`, { method: 'DELETE' });
        closeModal();
        toast('照片已删除');
        renderView();
      } catch (error) {
        toast(error.message);
      }
      break;
    }
    case 'toggle-todo': {
      const id = Number(target.dataset.id);
      const item = target.closest('.todo-item');
      const isDone = item.classList.contains('done');
      try {
        await api(`/api/todos/${id}`, { method: 'PATCH', body: { done: !isDone } });
        item.classList.toggle('done', !isDone);
        if (state.route === 'todos') renderView();
      } catch (error) {
        toast(error.message);
      }
      break;
    }
    case 'del-todo': {
      const id = Number(target.dataset.id);
      const ok = await confirmDialog('把这件事从清单里删掉？');
      if (!ok) return;
      try {
        await api(`/api/todos/${id}`, { method: 'DELETE' });
        renderView();
      } catch (error) {
        toast(error.message);
      }
      break;
    }
    case 'open-date-photo': {
      openLightbox(
        [{ url: target.dataset.url, caption: target.dataset.title, takenOn: target.dataset.date }],
        0,
        { deletable: false }
      );
      break;
    }
    case 'date-photo': {
      const id = Number(target.dataset.id);
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        try {
          const image = await editImage(file);
          if (!image) return;
          await api(`/api/dates/${id}`, { method: 'PATCH', body: { image } });
          toast('照片换好啦 📷');
          renderView();
        } catch (error) {
          toast(error.message);
        }
      });
      input.click();
      break;
    }
    case 'del-date': {
      const id = Number(target.dataset.id);
      const ok = await confirmDialog('删除这个纪念日？');
      if (!ok) return;
      try {
        await api(`/api/dates/${id}`, { method: 'DELETE' });
        toast('已删除');
        renderView();
      } catch (error) {
        toast(error.message);
      }
      break;
    }
    case 'del-note': {
      const id = Number(target.dataset.id);
      const ok = await confirmDialog('删掉这条留言？');
      if (!ok) return;
      try {
        await api(`/api/notes/${id}`, { method: 'DELETE' });
        renderView();
      } catch (error) {
        toast(error.message);
      }
      break;
    }
    case 'logout': {
      const ok = await confirmDialog('要离开一会儿吗？回忆都会留在这里。', '退出');
      if (!ok) return;
      const rememberToken = getRememberToken();
      await api('/api/auth/logout', { method: 'POST', body: { token: rememberToken } });
      saveRememberToken(null);
      state.user = null;
      state.space = null;
      state.partner = null;
      location.hash = '';
      renderAuth('login');
      break;
    }
    case 'forget-login': {
      await clearSavedLogin();
      state._savedLogin = { username: '', password: '' };
      renderAuth('login');
      toast('已清除记住的账号密码');
      break;
    }
    default:
      break;
  }
});

/* 删除留言按钮：动态挂在气泡上 */
document.addEventListener('click', async (event) => {
  const del = event.target.closest('.note-del[data-note-id]');
  if (!del) return;
  const id = Number(del.dataset.noteId);
  const ok = await confirmDialog('删掉这条留言？');
  if (!ok) return;
  try {
    await api(`/api/notes/${id}`, { method: 'DELETE' });
    del.closest('.note').remove();
    toast('已删除');
  } catch (error) {
    toast(error.message);
  }
});

window.addEventListener('hashchange', () => {
  if (!state.user) return;
  state.route = currentRoute();
  renderView();
});

/* ---------------------------------------------------------- 启动 */

async function boot() {
  makePetals();
  state._savedLogin = await loadSavedLogin();
  state.authConfig = await api('/api/auth/config').catch(() => null);

  let session = null;
  try {
    session = await api('/api/me');
  } catch {
    const token = getRememberToken();
    if (token) {
      try {
        session = await api('/api/auth/remember', { method: 'POST', body: { token } });
        saveRememberToken(session.rememberToken);
      } catch (error) {
        // 只有服务端明确说 token 无效才清掉；断网/502 时保留，等下次再试
        if (error.status === 401) saveRememberToken(null);
      }
    }
  }

  if (session) {
    applySession(session);
    if (!location.hash) location.hash = '#/home';
    state.route = currentRoute();
    renderShell();
  } else {
    const join = location.hash.match(/^#\/join(?:\?code=([A-Za-z0-9]+))?/);
    if (join) {
      state._joinCode = (join[1] || '').toUpperCase();
      renderAuth('join');
      if (window.history.replaceState) window.history.replaceState(null, '', '#/join');
    } else {
      renderAuth('login');
    }
  }

  // 每天更新一次“在一起的天数”
  setInterval(() => {
    if (state.route === 'home' && state.space) {
      const el = document.getElementById('day-num');
      if (el) el.textContent = Math.max(daysTogether(), 0);
    }
  }, 60 * 1000);
}

boot();
