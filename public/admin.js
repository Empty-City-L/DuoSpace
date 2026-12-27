'use strict';

/* 小宇宙 · 后台 */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = {
  tab: 'access',
  page: 1,
  q: '',
  total: 0,
  size: 50,
  timer: null,
  devices: [],
  deviceSummary: null,
  deviceUser: 'all',
  deviceQuery: ''
};

const KIND = { photo: '相册', avatar: '头像', date: '纪念日' };
const ACTIONS = {
  login: '登录',
  app_open: '打开 App',
  register: '注册',
  logout: '退出',
  remember: '自动登录',
  login_2fa: '两步验证登录',
  password_change: '修改密码',
  '2fa_enable': '开启两步验证',
  '2fa_disable': '关闭两步验证',
  admin_login: '后台登录',
  admin_setup: '设置后台密码',
  reset_password: '重置密码',
  rotate_invite: '更换邀请码',
  device_rename: '命名设备',
  letter_create: '写信',
  welcome_save: '保存专属页',
  site_update: '站点设置',
  quota_update: '调整配额',
  admin_delete_user: '删除用户',
  admin_restore_user: '恢复用户',
  purge_deleted_user: '到期清理用户'
};
const TABS = {
  access: { label: '访问日志', search: true, clear: true, empty: '还没有访问记录' },
  uploads: { label: '上传日志', search: true, clear: true, empty: '还没有上传记录' },
  auth: { label: '登录记录', search: true, clear: true, empty: '还没有登录记录' },
  devices: { label: '设备访问', search: true, clear: false, empty: '还没有设备记录' },
  letters: { label: '信封', search: false, clear: false, empty: '还没有人写信' },
  users: { label: '用户管理', search: false, clear: false, empty: '还没有用户' }
};

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// 日志入库用 UTC；后台统一按北京时间展示，不跟随浏览器所在时区。
const BEIJING_OFFSET = 8 * 60 * 60 * 1000;

function beijingDate(value) {
  return new Date(new Date(value).getTime() + BEIJING_OFFSET);
}

function fmtTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return esc(iso);
  const b = beijingDate(d);
  return `${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())} ${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}:${pad(b.getUTCSeconds())}`;
}

function fmtBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(2)} MB`;
}

function fmtUptime(seconds) {
  const s = Number(seconds) || 0;
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  if (hours > 0) return `${hours} 小时 ${minutes} 分`;
  return `${minutes} 分钟`;
}

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('show'), 2200);
}

function statusBadge(status) {
  const group = Math.floor(Number(status) / 100);
  const cls = group === 2 ? 'green' : group === 3 ? 'blue' : group === 4 ? 'amber' : group === 5 ? 'red' : 'gray';
  return `<span class="badge ${cls}">${esc(status)}</span>`;
}

function relTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return esc(iso);
  const diff = Date.now() - date.getTime();
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  const nowBj = beijingDate(new Date());
  const thenBj = beijingDate(date);
  const today = Date.UTC(nowBj.getUTCFullYear(), nowBj.getUTCMonth(), nowBj.getUTCDate());
  const day = Date.UTC(thenBj.getUTCFullYear(), thenBj.getUTCMonth(), thenBj.getUTCDate());
  const days = Math.round((today - day) / 86400000);
  if (days === 0) return `今天 ${pad(thenBj.getUTCHours())}:${pad(thenBj.getUTCMinutes())}`;
  if (days === 1) return `昨天 ${pad(thenBj.getUTCHours())}:${pad(thenBj.getUTCMinutes())}`;
  if (days < 7) return `${days} 天前`;
  return `${thenBj.getUTCMonth() + 1} 月 ${thenBj.getUTCDate()} 日`;
}

function dayLabel(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const nowBj = beijingDate(new Date());
  const thenBj = beijingDate(date);
  const today = Date.UTC(nowBj.getUTCFullYear(), nowBj.getUTCMonth(), nowBj.getUTCDate());
  const day = Date.UTC(thenBj.getUTCFullYear(), thenBj.getUTCMonth(), thenBj.getUTCDate());
  const days = Math.round((today - day) / 86400000);
  if (days === 0) return '今天';
  if (days === 1) return '昨天';
  return `${thenBj.getUTCMonth() + 1} 月 ${thenBj.getUTCDate()} 日`;
}

function timeHM(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const b = beijingDate(date);
  return `${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())}`;
}

function deviceIcon(type) {
  if (type === '手机') return '📱';
  if (type === '平板') return '📲';
  if (type === '桌面') return '🖥️';
  return '👤';
}

function deviceUserChip(user) {
  if (!user) return '<span class="badge gray">未登录</span>';
  const avatar = user.avatarUrl
    ? `<span class="ad-avatar"><img src="${esc(user.avatarUrl)}" alt="" loading="lazy" /></span>`
    : `<span class="ad-avatar">${esc(user.avatar)}</span>`;
  return `<span class="ad-user">${avatar}<span>${esc(user.nickname)}</span></span>`;
}

/* ---------------------------------------------------------- 门 */

function showGate(mode) {
  $('#dash').hidden = true;
  $('#gate').hidden = false;
  $('#logout').hidden = true;
  $('#gate-setup').hidden = mode !== 'setup';
  $('#gate-login').hidden = mode !== 'login';
  $('#gate-forbidden').hidden = mode !== 'forbidden';
}

function showDash() {
  $('#gate').hidden = true;
  $('#dash').hidden = false;
  $('#logout').hidden = false;
}

/* ---------------------------------------------------------- API */

async function getJson(url) {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (res.status === 401) {
    showGate('login');
    throw new Error('unauthorized');
  }
  if (!res.ok) throw new Error('加载失败');
  return res.json();
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '操作失败');
  return data;
}

async function deleteJson(url) {
  const res = await fetch(url, { method: 'DELETE', credentials: 'same-origin' });
  if (res.status === 401) {
    showGate('login');
    throw new Error('unauthorized');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '操作失败');
  return data;
}

/* ---------------------------------------------------------- 统计 */

async function loadOverview() {
  const data = await getJson('/api/admin/overview');
  const s = data.stats;
  const items = [
    ['用户', s.users],
    ['待恢复', s.deletedUsers || 0],
    ['空间', s.spaces],
    ['照片', s.photos],
    ['留言', s.notes],
    ['纪念日', s.dates],
    ['上传文件', s.uploads],
    ['上传占用', fmtBytes(s.uploadBytes)],
    ['数据库', fmtBytes(s.dbBytes)]
  ];
  $('#stats').innerHTML = items.map(([label, value]) => `
    <div class="admin-stat"><b>${esc(value)}</b><span>${label}</span></div>`).join('');
  $('#admin-foot').textContent =
    `管理员 · Node ${s.node} · 内存 ${s.memory} MB · 已运行 ${fmtUptime(s.uptime)}`;
}

/* ---------------------------------------------------------- 日志 */

async function loadLogs() {
  const data = await getJson(
    `/api/admin/logs?type=${state.tab}&page=${state.page}&q=${encodeURIComponent(state.q)}`
  );
  state.total = data.total;
  state.size = data.size;

  if (state.tab === 'access') {
    $('#log-head').innerHTML = '<tr><th>时间（北京时间）</th><th>IP</th><th>方式</th><th>路径</th><th>状态</th><th>耗时</th><th>用户</th><th>UA</th></tr>';
    $('#log-body').innerHTML = data.rows.map((r) => `
      <tr>
        <td>${fmtTime(r.at)}</td>
        <td>${esc(r.ip)}</td>
        <td><span class="badge gray">${esc(r.method)}</span></td>
        <td class="path" title="${esc(r.path)}">${esc(r.path)}</td>
        <td>${statusBadge(r.status)}</td>
        <td class="num">${esc(r.ms)} ms</td>
        <td class="num">${r.user_id || '—'}</td>
        <td class="ua" title="${esc(r.ua)}">${esc(r.ua)}</td>
      </tr>`).join('');
  } else if (state.tab === 'uploads') {
    $('#log-head').innerHTML = '<tr><th>时间（北京时间）</th><th>类型</th><th>大小</th><th>用户</th><th>文件</th></tr>';
    $('#log-body').innerHTML = data.rows.map((r) => `
      <tr>
        <td>${fmtTime(r.at)}</td>
        <td><span class="badge pink">${KIND[r.kind] || esc(r.kind)}</span></td>
        <td class="num">${fmtBytes(r.bytes)}</td>
        <td class="num">${r.user_id || '—'}</td>
        <td class="path"><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a></td>
      </tr>`).join('');
  } else {
    $('#log-head').innerHTML = '<tr><th>时间（北京时间）</th><th>动作</th><th>用户名</th><th>IP</th><th>结果</th></tr>';
    $('#log-body').innerHTML = data.rows.map((r) => `
      <tr>
        <td>${fmtTime(r.at)}</td>
        <td><span class="badge ${r.action === 'logout' ? 'gray' : 'pink'}">${ACTIONS[r.action] || esc(r.action)}</span></td>
        <td>${esc(r.username)}</td>
        <td>${esc(r.ip)}</td>
        <td>${r.success ? '<span class="badge green">成功</span>' : '<span class="badge red">失败</span>'}</td>
      </tr>`).join('');
  }

  if (!data.rows.length) {
    const cols = $('#log-head').querySelectorAll('th').length;
    $('#log-body').innerHTML = `<tr class="empty-row"><td colspan="${cols}">${TABS[state.tab].empty}</td></tr>`;
  }

  const pages = Math.max(1, Math.ceil(data.total / data.size));
  $('#log-count').textContent = `${data.total} 条`;
  $('#page-info').textContent = `第 ${data.page} / ${pages} 页 · 共 ${data.total} 条`;
  $('#prev-page').disabled = data.page <= 1;
  $('#next-page').disabled = data.page >= pages;
  $('#pager').hidden = data.total <= data.size;
}

/* ---------------------------------------------------------- 用户 */

function applySiteSettings(site) {
  if (!site) return;
  state.site = site;
  $('#site-mode').value = site.mode;
  $('#site-code').value = site.siteCode || '';
  $('#site-2fa').checked = Boolean(site.twoFactorEnabled);
  const badge = $('#site-mode-badge');
  const labels = { code: '需要创建码', closed: '已关闭创建', open: '完全开放' };
  badge.textContent = labels[site.mode] || site.mode;
  badge.className = `badge ${site.mode === 'closed' ? 'red' : site.mode === 'open' ? 'green' : 'gray'}`;
  $('#site-rotate').disabled = !!site.envLocked;
  $('#site-note').textContent = site.envLocked
    ? '创建码由环境变量 SITE_CREATE_CODE 指定，后台不能轮换。'
    : '创建码只用于新建空间；用邀请码加入已有空间不受影响。';
}

async function loadUsers() {
  const data = await getJson('/api/admin/users');
  applySiteSettings(data.site);
  const twoFactorAvailable = Boolean(data.site && data.site.twoFactorEnabled);

  const memberLine = (m) => {
    const badges = [];
    if (m.deletedAt) {
      badges.push(`<span class="badge red">已删除 · ${m.recoverDays} 天后清理</span>`);
    } else if (twoFactorAvailable && m.twoFactorEnabled) {
      badges.push('<span class="badge green">2FA</span>');
    }
    if (m.isAdmin) badges.push('<span class="badge amber">管理员</span>');
    const action = m.deletedAt
      ? `<button class="admin-member-action" data-restore-user="${m.id}" data-name="${esc(m.nickname)}">恢复</button>`
      : `<button class="admin-member-action danger" data-delete-user="${m.id}" data-name="${esc(m.nickname)}">删除</button>`;
    return `${esc(m.nickname)} <span class="muted">@${esc(m.username)}</span>${badges.length ? ' ' + badges.join(' ') : ''} ${action}`;
  };

  const memberActions = (m) => {
    if (m.deletedAt) return '<span class="muted">—</span>';
    return `<div class="admin-user-actions">
      <button class="btn btn-ghost btn-sm" data-reset="${m.id}" data-name="${esc(m.nickname)}">重置 ${esc(m.nickname)} 密码</button>
    </div>`;
  };

  $('#log-head').innerHTML = '<tr><th>空间</th><th>成员</th><th>内容</th><th>存储</th><th>邀请码</th><th>操作</th></tr>';
  $('#log-body').innerHTML = data.spaces.map((space) => `
    <tr>
      <td><b>${esc(space.name)}</b><br /><span class="muted">${fmtTime(space.createdAt)}</span></td>
      <td>${space.members.map(memberLine).join('<br />')}</td>
      <td class="admin-content-cell">📷 ${space.stats.photos} · 💌 ${space.stats.notes} · 📅 ${space.stats.dates}</td>
      <td>
        <div class="admin-storage">
          <div class="admin-storage-line"><b>${fmtBytes(space.storage.usedBytes)}</b><span> / ${fmtBytes(space.storage.quotaBytes)}</span></div>
          <div class="admin-storage-bar"><i style="width:${space.storage.percent}%"></i></div>
          <div class="admin-quota-row">
            <input class="input admin-quota-input" type="number" min="1" max="10240" step="1"
                   value="${space.storage.quotaMb}" data-quota-input="${space.id}"
                   aria-label="${esc(space.name)} 存储配额" />
            <span>MB</span>
            <button class="btn btn-ghost btn-sm" data-quota-save="${space.id}">保存</button>
          </div>
        </div>
      </td>
      <td><code>${esc(space.inviteCode)}</code><br />
        <button class="btn btn-ghost btn-sm" data-rotate="${space.id}" data-code="${esc(space.inviteCode)}">换邀请码</button></td>
      <td>${space.members.map(memberActions).join('')}</td>
    </tr>`).join('');

  const count = data.spaces.reduce((n, s) => n + s.members.length, 0);
  const deleted = Number(data.deletedUsers) || 0;
  const active = Number(data.activeUsers);
  $('#log-count').textContent = `${data.spaces.length} 个空间 · ${Number.isFinite(active) ? active : count - deleted} 人${deleted ? ` · ${deleted} 人待恢复` : ''}`;
  $('#pager').hidden = true;
  $('#admin-note').textContent = '删除用户后对方立即无法登录，3 天内可在后台恢复；到期自动永久删除账号及其相册、留言、清单和纪念日，原空间届时才能加入新成员。重置密码会同时关闭两步验证；换邀请码后旧邀请码和专属链接立即失效。';
}

/* ---------------------------------------------------------- 设备访问 */

function renderDeviceStats() {
  const summary = state.deviceSummary || {};
  $('#device-total').textContent = summary.devices ?? 0;
  $('#device-online').textContent = summary.online ?? 0;
  $('#device-requests').textContent = summary.requests24h ?? 0;
  $('#device-logins').textContent = summary.logins24h ?? 0;
}

function renderDeviceFilters() {
  const wrap = $('#device-user-filter');
  const users = new Map();
  let guest = false;
  for (const device of state.devices) {
    if (device.user) users.set(device.user.id, device.user);
    else guest = true;
  }
  if (state.deviceUser === 'guest' && !guest) state.deviceUser = 'all';
  if (state.deviceUser !== 'all' && state.deviceUser !== 'guest' && !users.has(Number(state.deviceUser))) {
    state.deviceUser = 'all';
  }

  const items = [
    `<button type="button" data-device-user="all" class="${state.deviceUser === 'all' ? 'active' : ''}">全部设备</button>`
  ];
  for (const user of users.values()) {
    const avatar = user.avatarUrl
      ? `<img src="${esc(user.avatarUrl)}" alt="" />`
      : esc(user.avatar);
    items.push(
      `<button type="button" data-device-user="${user.id}" class="${state.deviceUser === String(user.id) ? 'active' : ''}">${avatar} ${esc(user.nickname)}</button>`
    );
  }
  if (guest) {
    items.push(
      `<button type="button" data-device-user="guest" class="${state.deviceUser === 'guest' ? 'active' : ''}">未登录</button>`
    );
  }
  wrap.innerHTML = items.join('');
}

function filteredDevices() {
  const query = state.deviceQuery.trim().toLowerCase();
  return state.devices.filter((device) => {
    if (state.deviceUser === 'guest' && device.user) return false;
    if (state.deviceUser !== 'all' && state.deviceUser !== 'guest') {
      if (!device.user || device.user.id !== Number(state.deviceUser)) return false;
    }
    if (!query) return true;
    const location = device.location ? `${device.location.label} ${device.location.isp}` : '';
    const haystack = `${device.alias || ''} ${device.model} ${device.type} ${device.ip} ${device.os} ${device.browser} ${location} ${
      device.user ? device.user.nickname : ''
    }`.toLowerCase();
    return haystack.includes(query);
  });
}

function renderDevices() {
  const list = filteredDevices();
  $('#log-head').innerHTML = '<tr><th>设备型号</th><th class="ad-col-type">类型</th><th class="ad-col-ip">IP / 归属地</th><th class="ad-col-user">使用人</th><th>最近访问</th><th class="ad-col-requests">访问次数</th><th></th></tr>';
  $('#log-body').innerHTML = list.length
    ? list.map((device) => `
      <tr data-device-key="${esc(device.key)}" tabindex="0">
        <td>
          <div class="ad-table-device">
            <span class="ad-table-icon">${deviceIcon(device.type)}</span>
            <span class="ad-table-model">
              <b>${esc(device.alias || device.model)}</b>
              <small>${esc(device.os)} · ${esc(device.browser)}</small>
            </span>
          </div>
          <div class="ad-mobile-meta">
            <span class="badge gray">${esc(device.type)}</span>
            <span class="ad-ip">${esc(device.ip)}</span>
            ${device.location ? `<span class="ad-mobile-loc">${esc(device.location.label)}</span>` : ''}
            ${device.user ? `<span>${esc(device.user.nickname)}</span>` : '<span>未登录</span>'}
          </div>
        </td>
        <td class="ad-col-type"><span class="badge gray">${esc(device.type)}</span></td>
        <td class="ad-col-ip">
          <div class="ad-ip-cell">
            <span class="ad-ip">${esc(device.ip)}</span>
            <span class="ad-ip-loc" title="${esc(device.location ? device.location.isp : '')}">${device.location ? esc(device.location.label) : '归属地未知'}</span>
          </div>
        </td>
        <td class="ad-col-user">${deviceUserChip(device.user)}</td>
        <td class="num" title="${esc(fmtTime(device.lastAt))}">${relTime(device.lastAt)}${device.online ? '<span class="ad-online-dot" title="最近 1 分钟内有请求"></span>' : ''}</td>
        <td class="num ad-col-requests">${device.requests}</td>
        <td><button type="button" class="btn btn-ghost btn-sm" data-device-key="${esc(device.key)}">查看操作</button></td>
      </tr>`).join('')
    : `<tr class="empty-row"><td colspan="7">${state.devices.length ? '没有匹配的设备' : '还没有设备记录'}</td></tr>`;
  $('#log-count').textContent = list.length === state.devices.length
    ? `${list.length} 台设备`
    : `${list.length} / ${state.devices.length} 台设备`;
  $('#pager').hidden = true;
  $('#admin-note').textContent = '型号来自浏览器提示 / 设备库；鸿蒙会尽量识别型号，iPhone / Windows 硬件型号无法获取，可在详情里「命名」。归属地来自国内城市级 IP 库 / 境外 ip-api 并缓存，已隐藏脚本 / 爬虫请求。';
}

async function loadDevices() {
  $('#log-head').innerHTML = '<tr><th>设备型号</th><th class="ad-col-type">类型</th><th class="ad-col-ip">IP / 归属地</th><th class="ad-col-user">使用人</th><th>最近访问</th><th class="ad-col-requests">访问次数</th><th></th></tr>';
  $('#log-body').innerHTML = '<tr class="empty-row"><td colspan="7">正在读取设备记录…</td></tr>';
  $('#log-count').textContent = '…';
  const data = await getJson('/api/admin/devices');
  state.devices = data.devices || [];
  state.deviceSummary = data.summary || {};
  renderDeviceFilters();
  renderDeviceStats();
  renderDevices();
}

function deviceTimeline(ops) {
  if (!ops.length) {
    return '<div class="ad-loading">这个设备暂时没有可展示的操作记录。</div>';
  }
  const groups = new Map();
  for (const op of ops) {
    const label = dayLabel(op.at);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(op);
  }
  return `<div class="ad-timeline">${Array.from(groups.entries()).map(([label, list]) => `
    <div class="ad-day">${esc(label)}</div>
    ${list.map((op) => `
      <div class="ad-op">
        <span class="ad-op-icon tone-${esc(op.tone)}">${op.icon}</span>
        <div class="ad-op-main">
          <div class="ad-op-line"><b>${esc(op.title)}</b><time>${timeHM(op.at)}</time></div>
          <p>${esc(op.detail)}</p>
          <div class="ad-op-meta">
            <span class="ad-op-path">${esc(op.method)} ${esc(op.path)}</span>
            ${statusBadge(op.status)}
          </div>
        </div>
      </div>`).join('')}
  `).join('')}</div>`;
}

function deviceModalHtml(data) {
  const device = data.device;
  const ops = data.ops || [];
  const title = device.alias || device.model;
  return `
    <div class="ad-detail-head">
      <span class="ad-hero-icon">${deviceIcon(device.type)}</span>
      <div class="ad-detail-title">
        <div class="ad-title-line">
          <h3>${esc(title)}</h3>
          ${device.online ? '<span class="badge green">在线</span>' : ''}
          <button type="button" class="ad-name-btn" data-rename-device="${esc(device.key)}" title="给这台设备起个名字">命名</button>
        </div>
        <p class="ad-sub">${device.alias ? `自动识别：${esc(device.model)} · ` : ''}${esc(device.type)} · ${esc(device.os)} · ${esc(device.browser)}</p>
        ${!device.alias && (device.model === 'iPhone' || device.model === 'iPad' || device.model === 'HarmonyOS 设备' || device.model === '未知设备') ? '<p class="ad-name-hint">浏览器拿不到具体机型，点「命名」补上即可。</p>' : ''}
        <div class="ad-chips">
          <span class="ad-ip">${esc(device.ip)}</span>
          ${device.location ? `<span class="ad-loc" title="${esc(device.location.isp)}">${esc(device.location.label)}</span>` : '<span class="ad-loc">归属地未知</span>'}
          ${deviceUserChip(device.user)}
          <span class="muted">首次访问 ${relTime(device.firstAt)}</span>
        </div>
      </div>
    </div>

    <div class="ad-metrics">
      <div class="ad-metric"><b>${device.requests}</b><span>访问次数</span></div>
      <div class="ad-metric"><b>${ops.length}</b><span>有效操作</span></div>
      <div class="ad-metric"><b>${relTime(device.lastAt)}</b><span>最近活跃</span></div>
    </div>

    <div class="ad-timeline-head">
      <h4>操作记录 <span class="muted">最近 ${ops.length} 条</span></h4>
    </div>
    ${deviceTimeline(ops)}
    <p class="ad-modal-note">记录来自访问日志，不包含留言内容；后台操作和脚本 / 爬虫请求不在列表里。</p>
  `;
}

let deviceModalKey = '';
let currentDevice = null;

async function openDeviceModal(key) {
  if (!key) return;
  const layer = $('#device-modal');
  const content = $('#device-modal-content');
  deviceModalKey = key;
  currentDevice = null;
  content.innerHTML = '<div class="ad-loading">正在读取操作记录…</div>';
  layer.hidden = false;
  document.body.style.overflow = 'hidden';
  $('.ad-close').focus();
  try {
    const data = await getJson(`/api/admin/devices/${key}`);
    if (!deviceModalKey) return;
    currentDevice = data.device;
    content.innerHTML = deviceModalHtml(data);
  } catch (error) {
    if (!deviceModalKey) return;
    if (error.message === 'unauthorized') {
      closeDeviceModal();
      return;
    }
    content.innerHTML = `<div class="ad-loading">加载失败：${esc(error.message)}</div>`;
  }
}

const STYLE_LABELS = { paper: '粉色情书', minimal: '奶油笺', night: '夜空烫金', rose: '玫瑰情书', cream2: '奶油陶土', starry: '星夜密语', peach: '蜜桃甜心', strawberry: '草莓牛奶', bunny: '小兔信使' };

async function openLetterModal(id) {
  const layer = $('#device-modal');
  const content = $('#device-modal-content');
  deviceModalKey = 'letter-' + id;
  currentDevice = null;
  content.innerHTML = '<div class="ad-loading">正在读取阅读记录…</div>';
  layer.hidden = false;
  document.body.style.overflow = 'hidden';
  try {
    const data = await getJson('/api/admin/letters/' + id);
    content.innerHTML = letterModalHtml(data);
  } catch (error) {
    if (error.message === 'unauthorized') {
      closeDeviceModal();
      return;
    }
    content.innerHTML = '<div class="ad-loading">加载失败：' + esc(error.message) + '</div>';
  }
}

function letterModalHtml(data) {
  const letter = data.letter || {};
  const opens = data.opens || [];
  const rows = opens.length
    ? opens.map((item) => '<tr>' +
        '<td>' + fmtTime(item.at) + '</td>' +
        '<td>' + esc(item.model || item.type || '未知设备') + '</td>' +
        '<td>' + esc(item.os || '—') + '</td>' +
        '<td>' + esc(item.browser || '—') + '</td>' +
        '<td><span class="ad-ip">' + esc(item.ip || '—') + '</span></td>' +
        '</tr>').join('')
    : '<tr class="empty-row"><td colspan="5">还没有人打开过</td></tr>';
  return '' +
    '<div class="ad-detail-head">' +
      '<span class="ad-hero-icon">✉️</span>' +
      '<div class="ad-detail-title">' +
        '<div class="ad-title-line"><h3>' + esc(letter.title || '（无标题）') + '</h3>' +
        (letter.openedAt ? '<span class="badge green">已读 ' + (letter.openedCount || 0) + ' 次</span>' : '<span class="badge">未读</span>') +
        '</div>' +
        '<p class="ad-sub">' + esc(STYLE_LABELS[letter.style] || letter.style || '') +
          ' · 收件人 ' + esc(letter.toName || '—') +
          ' · 写信人 ' + esc(letter.sender || '—') + '</p>' +
        '<div class="ad-chips">' +
          '<span class="ad-loc">' + esc(letter.spaceName || '') + '</span>' +
          '<span class="muted">创建于 ' + fmtTime(letter.createdAt) + '</span>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="ad-metrics">' +
      '<div class="ad-metric"><b>' + (opens.length) + '</b><span>打开记录</span></div>' +
      '<div class="ad-metric"><b>' + (letter.openedCount || 0) + '</b><span>累计次数</span></div>' +
      '<div class="ad-metric"><b>' + (letter.openedAt ? fmtTime(letter.openedAt) : '—') + '</b><span>首次打开</span></div>' +
    '</div>' +
    '<div class="ad-timeline-head"><b>阅读记录</b><span class="muted">最近 200 次 · 时间为北京时间</span></div>' +
    '<div class="ad-table-scroll">' +
      '<table class="ad-table"><thead><tr><th>时间</th><th>设备</th><th>系统</th><th>客户端</th><th>IP</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
    '</div>' +
    '<div class="ad-link-row"><span>链接</span><a href="' + esc(letter.url || '#') + '" target="_blank" rel="noopener">' + esc(letter.url || '') + '</a></div>';
}

function closeDeviceModal() {
  deviceModalKey = '';
  currentDevice = null;
  $('#device-modal').hidden = true;
  document.body.style.overflow = '';
}

/* ---------------------------------------------------------- 信封 */

async function loadLetters() {
  const data = await getJson('/api/admin/letters');
  const rows = data.letters || [];
  $('#log-head').innerHTML =
    '<tr><th>时间（北京时间）</th><th>标题</th><th>样式</th><th>收件人</th><th>写信人</th><th>状态</th><th>链接</th></tr>';
  const STYLE_NAMES = { paper: '粉色情书', minimal: '奶油笺', night: '夜空烫金', rose: '玫瑰情书', cream2: '奶油陶土', starry: '星夜密语', peach: '蜜桃甜心', strawberry: '草莓牛奶', bunny: '小兔信使' };
  $('#log-body').innerHTML = rows.map((r) => `
    <tr data-letter-id="${r.id}" class="ad-clickable" title="查看阅读记录">
      <td>${fmtTime(r.createdAt)}</td>
      <td>${esc(r.title)}</td>
      <td><span class="badge pink">${esc(STYLE_NAMES[r.style] || r.style)}</span></td>
      <td>${esc(r.toName || '—')}</td>
      <td>${esc(r.sender)}</td>
      <td>${r.openedAt ? '<span class="badge green">已读 ' + r.openedCount + ' 次</span>' : '<span class="badge gray">未读</span>'}</td>
      <td class="path"><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a></td>
    </tr>`).join('');
  if (!rows.length) {
    $('#log-body').innerHTML = '<tr class="empty-row"><td colspan="7">还没有人写信</td></tr>';
  }
  $('#log-count').textContent = `${rows.length} 封`;
}

/* ---------------------------------------------------------- 渲染 */

function updateChrome() {
  const tab = TABS[state.tab];
  const isDevices = state.tab === 'devices';
  const isLetters = state.tab === 'letters';
  $('#search-wrap').hidden = !tab.search;
  $('#search-input').placeholder = isDevices ? '搜索 IP / 归属地 / 型号 / 用户' : '搜索 IP / 路径 / 用户名 / UA';
  $('#clear-logs').hidden = !tab.clear || isDevices;
  $('#pager').hidden = true;
  $('#admin-note').hidden = isLetters;
  $('#pager').hidden = true;
  const tableWrap = $('.admin-table-wrap');
  tableWrap.classList.toggle('ad-devices-mode', isDevices);
  $('#site-panel').hidden = state.tab !== 'users';
  $('#stats').hidden = isDevices;
  $('#device-stats').hidden = !isDevices;
  $('#device-toolbar').hidden = !isDevices;
  $('#admin-note').textContent = isDevices
    ? '型号来自浏览器提示 / 设备库；鸿蒙会尽量识别型号，iPhone / Windows 硬件型号无法获取，可在详情里「命名」。归属地来自国内城市级 IP 库 / 境外 ip-api 并缓存，已隐藏脚本 / 爬虫请求。'
    : state.tab === 'users'
      ? '重置密码会同时关闭对方的两步验证；换邀请码后旧邀请码和专属链接立即失效；存储配额按相册、纪念日和头像的实际文件计算。'
      : '只记录页面和 API 请求；日志只保存在本机数据库。';
}

async function loadCurrent() {
  updateChrome();
  try {
    if (state.tab === 'devices') await loadDevices();
    else if (state.tab === 'letters') await loadLetters();
    else if (state.tab === 'users') await loadUsers();
    else await loadLogs();
  } catch (error) {
    if (error.message !== 'unauthorized') toast(error.message);
  }
}

async function refreshAll(silent = false) {
  try {
    await loadOverview();
    await loadCurrent();
    if (!silent) toast('已刷新');
  } catch (error) {
    if (error.message !== 'unauthorized' && !silent) toast(error.message);
  }
}

/* ---------------------------------------------------------- 事件 */

$('#tabs').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-tab]');
  if (!btn || btn.dataset.tab === state.tab) return;
  state.tab = btn.dataset.tab;
  state.page = 1;
  state.q = '';
  state.deviceQuery = '';
  $('#search-input').value = '';
  $$('.admin-tab').forEach((el) => el.classList.toggle('active', el === btn));
  loadCurrent();
});

$('#refresh').addEventListener('click', () => refreshAll(false));

$('#prev-page').addEventListener('click', () => {
  if (state.page <= 1) return;
  state.page -= 1;
  loadLogs();
});

$('#next-page').addEventListener('click', () => {
  state.page += 1;
  loadLogs();
});

let searchTimer = null;
$('#search-input').addEventListener('input', (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = event.target.value.trim();
    state.page = 1;
    if (state.tab === 'devices') {
      state.deviceQuery = state.q;
      renderDevices();
    } else {
      loadLogs();
    }
  }, 400);
});

$('#clear-logs').addEventListener('click', async () => {
  const tab = TABS[state.tab];
  if (!window.confirm(`确定清空全部${tab.label}？此操作不可恢复。`)) return;
  try {
    await postJson('/api/admin/clear', { type: state.tab });
    toast(`${tab.label}已清空`);
    state.page = 1;
    await loadCurrent();
  } catch (error) {
    toast(error.message);
  }
});

$('#log-body').addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-reset]');
  if (!btn) return;
  const name = btn.dataset.name;
  const password = window.prompt(`给「${name}」设置新密码（至少 6 位）`);
  if (password === null) return;
  if (password.length < 6) {
    toast('密码至少 6 位');
    return;
  }
  try {
    await postJson('/api/admin/reset-password', { userId: Number(btn.dataset.reset), password });
    toast(`「${name}」的密码已重置`);
  } catch (error) {
    toast(error.message);
  }
});

$('#log-body').addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-rotate]');
  if (!btn) return;
  const oldCode = btn.dataset.code;
  const ok = window.confirm(
    `确定换一个新邀请码吗？\n\n旧邀请码 ${oldCode} 会立即失效，已经发出去的 /for/${oldCode} 链接也会失效（打开会提示“这封信不是给你的”）。\n照片、留言、纪念日都不受影响。`
  );
  if (!ok) return;
  btn.disabled = true;
  try {
    const data = await postJson('/api/admin/rotate-invite', {
      spaceId: Number(btn.dataset.rotate)
    });
    toast(`邀请码已换成 ${data.inviteCode}`);
    await loadUsers();
  } catch (error) {
    btn.disabled = false;
    toast(error.message);
  }
});

$('#log-body').addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-quota-save]');
  if (!btn) return;
  const spaceId = Number(btn.dataset.quotaSave);
  const input = $(`[data-quota-input="${spaceId}"]`);
  const quotaMb = Number(input && input.value);
  if (!Number.isInteger(quotaMb) || quotaMb < 1 || quotaMb > 10240) {
    toast('配额需要在 1–10240 MB 之间');
    return;
  }
  btn.disabled = true;
  try {
    const data = await postJson('/api/admin/quota', { spaceId, quotaMb });
    toast(`存储配额已改为 ${data.storage.quotaMb} MB`);
    await loadUsers();
  } catch (error) {
    btn.disabled = false;
    toast(error.message);
  }
});

$('#log-body').addEventListener('click', async (event) => {
  const del = event.target.closest('[data-delete-user]');
  if (del) {
    const id = Number(del.dataset.deleteUser);
    const name = del.dataset.name;
    const ok = window.confirm(
      `确定删除「${name}」吗？\n\n删除后对方会立即退出登录，无法再登录；3 天内可以在后台恢复。\n到期后账号及其相册、留言、清单、纪念日会被永久删除，原空间届时才能加入新成员。`
    );
    if (!ok) return;
    del.disabled = true;
    try {
      await deleteJson(`/api/admin/users/${id}`);
      toast(`「${name}」已删除，3 天内可恢复`);
      await loadUsers();
      await loadOverview();
    } catch (error) {
      del.disabled = false;
      toast(error.message);
    }
    return;
  }

  const restore = event.target.closest('[data-restore-user]');
  if (!restore) return;
  const id = Number(restore.dataset.restoreUser);
  const name = restore.dataset.name;
  if (!window.confirm(`恢复「${name}」的账号？\n\n恢复后对方可以重新登录，原来的照片、留言、清单和纪念日都还在。`)) return;
  restore.disabled = true;
  try {
    await postJson(`/api/admin/users/${id}/restore`, {});
    toast(`「${name}」已恢复`);
    await loadUsers();
    await loadOverview();
  } catch (error) {
    restore.disabled = false;
    toast(error.message);
  }
});

$('#device-user-filter').addEventListener('click', (event) => {
  const button = event.target.closest('[data-device-user]');
  if (!button) return;
  state.deviceUser = button.dataset.deviceUser;
  $$('#device-user-filter button').forEach((el) => el.classList.toggle('active', el === button));
  renderDevices();
});

$('#log-body').addEventListener('click', (event) => {
  const row = event.target.closest('[data-device-key]');
  if (!row) return;
  openDeviceModal(row.dataset.deviceKey);
});

$('#log-body').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const row = event.target.closest('tr[data-device-key]');
  if (!row) return;
  event.preventDefault();
  openDeviceModal(row.dataset.deviceKey);
});

$('#log-body').addEventListener('click', (event) => {
  const row = event.target.closest('[data-letter-id]');
  if (row) openLetterModal(Number(row.dataset.letterId));
});

$('#device-modal').addEventListener('click', (event) => {
  if (event.target.closest('[data-device-close]')) closeDeviceModal();
});

$('#device-modal-content').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-rename-device]');
  if (!button || !currentDevice) return;
  const key = currentDevice.key;
  const name = window.prompt('给这台设备起个名字（留空恢复自动识别）', currentDevice.alias || currentDevice.model);
  if (name === null) return;
  try {
    await postJson(`/api/admin/devices/${key}/name`, { name: name.trim() });
    toast(name.trim() ? '设备名称已更新' : '已恢复自动识别');
    await loadDevices();
    await openDeviceModal(key);
  } catch (error) {
    toast(error.message);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('#device-modal').hidden) closeDeviceModal();
});

$('#site-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await postJson('/api/admin/site', {
      mode: $('#site-mode').value,
      twoFactorEnabled: $('#site-2fa').checked
    });
    applySiteSettings(data.site);
    toast('站点设置已保存');
    await loadUsers();
  } catch (error) {
    toast(error.message);
  }
});

$('#site-copy').addEventListener('click', async () => {
  const code = $('#site-code').value;
  try {
    await navigator.clipboard.writeText(code);
    toast('站点创建码已复制');
  } catch {
    toast(`站点创建码：${code}`);
  }
});

$('#site-rotate').addEventListener('click', async () => {
  const ok = window.confirm('换一个新的站点创建码？旧创建码会立即失效，已加入的空间不受影响。');
  if (!ok) return;
  const btn = $('#site-rotate');
  btn.disabled = true;
  try {
    const data = await postJson('/api/admin/site', { rotateCode: true });
    applySiteSettings(data.site);
    toast(`创建码已换成 ${data.site.siteCode}`);
  } catch (error) {
    btn.disabled = false;
    toast(error.message);
  }
});

$('#logout').addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' });
  location.reload();
});

$('#auto-refresh').addEventListener('change', (event) => {
  clearInterval(state.timer);
  state.timer = null;
  if (event.target.checked) {
    state.timer = setInterval(() => refreshAll(true), 30000);
    toast('已开启自动刷新');
  }
});

$('#setup-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  const password = String(data.get('password'));
  const confirm = String(data.get('confirm'));
  $('#setup-error').textContent = '';
  if (password !== confirm) {
    $('#setup-error').textContent = '两次输入的密码不一样';
    return;
  }
  try {
    await postJson('/api/admin/setup', { password });
    location.reload();
  } catch (error) {
    $('#setup-error').textContent = error.message;
  }
});

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  $('#login-error').textContent = '';
  try {
    await postJson('/api/admin/login', { password: String(data.get('password')) });
    location.reload();
  } catch (error) {
    $('#login-error').textContent = error.message;
  }
});

/* ---------------------------------------------------------- 启动 */

async function reportDeviceHint() {
  try {
    const uaData = navigator.userAgentData;
    if (!uaData || typeof uaData.getHighEntropyValues !== 'function') return;
    const hints = await uaData.getHighEntropyValues(['model', 'platformVersion', 'architecture', 'bitness']);
    await fetch('/api/device-hint', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: hints.model || '',
        platform: hints.platform || uaData.platform || '',
        platformVersion: hints.platformVersion || '',
        architecture: hints.architecture || '',
        bitness: hints.bitness || ''
      })
    });
  } catch {
    /* 浏览器不支持 Client Hints 就算了 */
  }
}

(async function boot() {
  try {
    const res = await fetch('/api/admin/state', { credentials: 'same-origin' });
    const data = await res.json();
    if (!data.hasPassword) {
      showGate(data.canSetup ? 'setup' : 'forbidden');
      return;
    }
    if (!data.authenticated) {
      showGate('login');
      return;
    }
    showDash();
    reportDeviceHint();
    await refreshAll(true);
  } catch {
    showGate('login');
  }
})();
