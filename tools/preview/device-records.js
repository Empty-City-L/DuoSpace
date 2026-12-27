'use strict';

/* 设备访问记录 · 本地 UI 预览（纯 Mock，无后端） */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const USERS = {
  luo: { name: '小罗', emoji: '💗', badge: 'pink' },
  yuan: { name: '媛媛', emoji: '🐻', badge: 'amber' }
};

const DEVICES = [
  {
    id: 'win',
    model: 'Windows 11 台式机',
    type: '桌面',
    icon: '🖥️',
    os: 'Windows 11',
    browser: 'Edge 152',
    ip: '23.95.84.106',
    user: 'luo',
    last: '2 分钟前',
    first: '今天 09:28',
    visits: 128,
    ops: 86,
    online: true,
    current: true,
    activity: [4, 8, 6, 12, 9, 15, 7]
  },
  {
    id: 'iphone',
    model: 'iPhone 16 Pro',
    type: '手机',
    icon: '📱',
    os: 'iOS 18.6',
    browser: 'Safari',
    ip: '175.2.178.17',
    user: 'yuan',
    last: '18 分钟前',
    first: '今天 11:04',
    visits: 64,
    ops: 41,
    online: false,
    current: false,
    activity: [0, 2, 5, 3, 8, 4, 6]
  },
  {
    id: 'xiaomi',
    model: 'Xiaomi 14',
    type: '手机',
    icon: '📱',
    os: 'Android 15',
    browser: '小米浏览器 20.29',
    ip: '218.26.159.129',
    user: 'yuan',
    last: '2 小时前',
    first: '今天 11:06',
    visits: 22,
    ops: 15,
    online: false,
    current: false,
    activity: [3, 1, 0, 4, 2, 0, 0]
  },
  {
    id: 'mac',
    model: 'MacBook Air M2',
    type: '桌面',
    icon: '💻',
    os: 'macOS 15.3',
    browser: 'Chrome 152',
    ip: '61.156.89.53',
    user: 'luo',
    last: '昨天',
    first: '10 月 18 日',
    visits: 9,
    ops: 6,
    online: false,
    current: false,
    activity: [0, 0, 1, 2, 0, 1, 0]
  },
  {
    id: 'ipad',
    model: 'iPad Air',
    type: '平板',
    icon: '📲',
    os: 'iPadOS 18.5',
    browser: 'Safari',
    ip: '175.2.178.17',
    user: 'yuan',
    last: '3 天前',
    first: '10 月 18 日',
    visits: 4,
    ops: 2,
    online: false,
    current: false,
    activity: [0, 0, 0, 1, 0, 0, 0]
  }
];

const OPERATIONS = {
  win: [
    { group: '今天', time: '19:28', kind: 'note', icon: '💌', tone: 'pink', title: '发送了一条留言', detail: '「明天一起去看晚霞吧」', path: 'POST /api/notes', status: 201 },
    { group: '今天', time: '19:24', kind: 'file', icon: '🖼️', tone: 'pink', title: '上传了一张照片', detail: 'IMG_2041.jpg · 2.4 MB', path: 'POST /api/photos', status: 201 },
    { group: '今天', time: '19:20', kind: 'login', icon: '🔐', tone: 'blue', title: '账号登录成功', detail: '小罗 · 勾选了记住账号密码', path: 'POST /api/auth/login', status: 200 },
    { group: '今天', time: '19:18', kind: 'visit', icon: '📅', tone: 'gray', title: '打开了纪念日页面', detail: '/#/dates', path: 'GET /', status: 200 },
    { group: '今天', time: '18:52', kind: 'content', icon: '📝', tone: 'amber', title: '修改了纪念日', detail: '「第一次见面」改为每年重复', path: 'PATCH /api/dates/2', status: 200 },
    { group: '今天', time: '18:30', kind: 'admin', icon: '🛠️', tone: 'purple', title: '登录了后台', detail: '后台密码验证通过', path: 'POST /api/admin/login', status: 200 },
    { group: '今天', time: '18:12', kind: 'visit', icon: '🏠', tone: 'gray', title: '打开了首页', detail: '/#/home', path: 'GET /', status: 200 },
    { group: '今天', time: '17:58', kind: 'file', icon: '🖼️', tone: 'pink', title: '上传了一张照片', detail: 'IMG_2038.jpg · 1.8 MB', path: 'POST /api/photos', status: 201 },
    { group: '今天', time: '09:28', kind: 'login', icon: '🔐', tone: 'blue', title: '账号登录成功', detail: 'Windows 11 · Edge 152', path: 'POST /api/auth/login', status: 200 }
  ],
  iphone: [
    { group: '今天', time: '19:12', kind: 'note', icon: '💌', tone: 'pink', title: '发送了一条留言', detail: '「今天也想你啦」', path: 'POST /api/notes', status: 201 },
    { group: '今天', time: '19:10', kind: 'visit', icon: '💬', tone: 'gray', title: '打开了留言页面', detail: '/#/notes', path: 'GET /', status: 200 },
    { group: '今天', time: '19:08', kind: 'login', icon: '🔐', tone: 'blue', title: '账号登录成功', detail: '媛媛 · iPhone 16 Pro', path: 'POST /api/auth/login', status: 200 },
    { group: '今天', time: '18:44', kind: 'content', icon: '📝', tone: 'amber', title: '新建了纪念日', detail: '「一起看海」· 2026.10.05', path: 'POST /api/dates', status: 201 },
    { group: '今天', time: '18:40', kind: 'file', icon: '🖼️', tone: 'pink', title: '上传了一张照片', detail: 'IMG_8821.jpg · 3.1 MB', path: 'POST /api/photos', status: 201 },
    { group: '今天', time: '17:20', kind: 'visit', icon: '💌', tone: 'gray', title: '打开了专属邀请页', detail: '/for/XXXXXX', path: 'GET /api/welcome', status: 200 },
    { group: '今天', time: '11:04', kind: 'login', icon: '🔐', tone: 'blue', title: '首次从这台设备登录', detail: '媛媛 · 记住账号密码', path: 'POST /api/auth/login', status: 200 }
  ],
  xiaomi: [
    { group: '今天', time: '17:22', kind: 'login', icon: '🔐', tone: 'blue', title: '登录失败', detail: '密码不正确 · 218.26.159.129', path: 'POST /api/auth/login', status: 401 },
    { group: '今天', time: '17:20', kind: 'login', icon: '🔐', tone: 'blue', title: '账号登录成功', detail: '媛媛 · 小米浏览器', path: 'POST /api/auth/login', status: 200 },
    { group: '今天', time: '17:18', kind: 'visit', icon: '💬', tone: 'gray', title: '打开了留言页面', detail: '/#/notes', path: 'GET /', status: 200 },
    { group: '今天', time: '17:12', kind: 'content', icon: '✍️', tone: 'amber', title: '保存了留言草稿', detail: '「周末要不要去爬山」', path: 'POST /api/draft', status: 200 },
    { group: '今天', time: '16:58', kind: 'file', icon: '🖼️', tone: 'pink', title: '上传了一张照片', detail: 'MIIT_2026.jpg · 1.2 MB', path: 'POST /api/photos', status: 201 }
  ],
  mac: [
    { group: '昨天', time: '22:41', kind: 'login', icon: '🔐', tone: 'blue', title: '账号登录成功', detail: '小罗 · MacBook Air M2', path: 'POST /api/auth/login', status: 200 },
    { group: '昨天', time: '22:40', kind: 'visit', icon: '🏠', tone: 'gray', title: '打开了首页', detail: '/#/home', path: 'GET /', status: 200 },
    { group: '昨天', time: '22:35', kind: 'content', icon: '⚙️', tone: 'amber', title: '修改了空间名', detail: '小罗and媛媛', path: 'PATCH /api/space', status: 200 },
    { group: '昨天', time: '22:10', kind: 'visit', icon: '📷', tone: 'gray', title: '打开了相册', detail: '/#/album', path: 'GET /', status: 200 }
  ],
  ipad: [
    { group: '10 月 18 日', time: '21:10', kind: 'visit', icon: '💌', tone: 'gray', title: '打开了专属邀请页', detail: '/for/XXXXXX', path: 'GET /api/welcome', status: 200 },
    { group: '10 月 18 日', time: '21:08', kind: 'visit', icon: '🏠', tone: 'gray', title: '打开了首页', detail: '/#/home', path: 'GET /', status: 200 },
    { group: '10 月 18 日', time: '21:06', kind: 'login', icon: '🔐', tone: 'blue', title: '账号登录成功', detail: '媛媛 · iPad Air', path: 'POST /api/auth/login', status: 200 }
  ]
};

const state = {
  option: 'a',
  a: { selected: 'win', user: 'all', q: '', filter: 'all' },
  b: { user: 'all', q: '' },
  c: { user: 'all', q: '' }
};

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const userOf = (id) => USERS[id] || { name: id, emoji: '👤', badge: 'gray' };
const deviceOf = (id) => DEVICES.find((device) => device.id === id);

function userChip(userId) {
  const user = userOf(userId);
  return `<span class="badge ${user.badge} user">${user.emoji} ${esc(user.name)}</span>`;
}

function statusBadge(status) {
  const cls = status >= 500 ? 'red' : status >= 400 ? 'red' : status >= 300 ? 'amber' : status >= 200 ? 'green' : 'gray';
  return `<span class="badge ${cls}">${status}</span>`;
}

function matchesUser(device, user) {
  return user === 'all' || device.user === user;
}

function matchesQuery(device, query) {
  if (!query) return true;
  const haystack = `${device.model} ${device.type} ${device.ip} ${device.os} ${device.browser} ${userOf(device.user).name}`.toLowerCase();
  return haystack.includes(query.toLowerCase());
}

function filterDevices(user, query) {
  return DEVICES.filter((device) => matchesUser(device, user) && matchesQuery(device, query));
}

function matchesOp(op, filter) {
  return filter === 'all' || op.kind === filter;
}

function opRows(ops) {
  const groups = new Map();
  ops.forEach((op) => {
    if (!groups.has(op.group)) groups.set(op.group, []);
    groups.get(op.group).push(op);
  });
  return Array.from(groups.entries()).map(([day, list]) => `
    <div class="dv-day">${esc(day)}</div>
    ${list.map((op) => `
      <div class="dv-op">
        <span class="dv-op-icon tone-${esc(op.tone)}">${op.icon}</span>
        <div class="dv-op-main">
          <div class="dv-op-line"><b>${esc(op.title)}</b><time>${esc(op.time)}</time></div>
          <p>${esc(op.detail)}</p>
          <div class="dv-op-meta">
            <span class="dv-op-path">${esc(op.path)}</span>
            ${statusBadge(op.status)}
          </div>
        </div>
      </div>`).join('')}
  `).join('');
}

function opFilters(active) {
  const options = [
    ['all', '全部'],
    ['login', '登录'],
    ['content', '内容'],
    ['file', '文件'],
    ['admin', '后台']
  ];
  return options.map(([key, label]) => `
    <button type="button" class="${key === active ? 'active' : ''}" data-op-filter="${key}">${label}</button>
  `).join('');
}

function detailHead(device) {
  return `
    <div class="dv-detail-head">
      <span class="dv-hero-icon">${device.icon}</span>
      <div class="dv-detail-title">
        <div class="dv-title-line">
          <h3>${esc(device.model)}</h3>
          ${device.current ? '<span class="badge pink">当前设备</span>' : ''}
          ${device.online ? '<span class="badge green">在线</span>' : ''}
        </div>
        <p class="dv-sub">${esc(device.type)} · ${esc(device.os)} · ${esc(device.browser)}</p>
        <div class="dv-chips">
          <span class="dv-ip">${esc(device.ip)}</span>
          ${userChip(device.user)}
          <span class="muted">首次访问 ${esc(device.first)}</span>
        </div>
      </div>
    </div>
  `;
}

function detailMetrics(device) {
  return `
    <div class="dv-metrics">
      <div class="dv-metric"><b>${device.visits}</b><span>访问次数</span></div>
      <div class="dv-metric"><b>${device.ops}</b><span>操作记录</span></div>
      <div class="dv-metric"><b>${esc(device.last)}</b><span>最近活跃</span></div>
    </div>
  `;
}

function detailPanel(device, options = {}) {
  const { filter = 'all', withFilter = false } = options;
  const ops = (OPERATIONS[device.id] || []).filter((op) => matchesOp(op, filter));
  return `
    ${detailHead(device)}
    ${detailMetrics(device)}
    <div class="dv-timeline-head">
      <h4>操作记录 <span class="muted">最近 ${ops.length} 条</span></h4>
      ${withFilter ? `<div class="dv-filter" data-op-filters>${opFilters(filter)}</div>` : ''}
    </div>
    <div class="dv-timeline">
      ${ops.length ? opRows(ops) : '<div class="dv-empty">这个筛选下还没有记录</div>'}
    </div>
  `;
}

/* ---------------------------------------------------------- A · 双栏 */

function railItem(device, active) {
  return `
    <button type="button" class="dv-rail-item ${active ? 'active' : ''}" data-device="${device.id}">
      <span class="dv-rail-icon">${device.icon}</span>
      <span class="dv-rail-main">
        <b>${esc(device.model)}</b>
        <small>${esc(device.type)} · ${esc(device.os)} · ${esc(device.browser)}</small>
        <span class="dv-ip">${esc(device.ip)}</span>
      </span>
      <span class="dv-rail-side">
        <span class="dv-dot ${device.online ? 'on' : ''}"></span>
        <span>${esc(device.last)}</span>
        <span>${userOf(device.user).emoji} ${esc(userOf(device.user).name)}</span>
      </span>
    </button>
  `;
}

function renderA() {
  const visible = filterDevices(state.a.user, state.a.q);
  if (!visible.some((device) => device.id === state.a.selected)) {
    state.a.selected = visible[0] ? visible[0].id : null;
  }
  $('#dv-count').textContent = String(visible.length);
  $('#dv-list').innerHTML = visible.length
    ? visible.map((device) => railItem(device, device.id === state.a.selected)).join('')
    : '<div class="dv-empty">没有匹配的设备</div>';

  const device = deviceOf(state.a.selected);
  $('#dv-detail').innerHTML = device
    ? detailPanel(device, { filter: state.a.filter, withFilter: true })
    : '<div class="dv-empty">换一个筛选条件试试</div>';
}

/* ---------------------------------------------------------- B · 卡片 + 抽屉 */

function card(device) {
  const bars = device.activity
    .map((value) => `<i style="height:${Math.max(2, Math.min(20, Math.round(value * 1.3)))}px"></i>`)
    .join('');
  return `
    <button type="button" class="dv-card" data-device="${device.id}">
      <span class="dv-card-top">
        <span class="dv-card-icon">${device.icon}</span>
        <span class="badge gray">${esc(device.type)}</span>
        <span class="dv-card-status">
          <span class="dv-dot ${device.online ? 'on' : ''}"></span>${device.online ? '在线' : esc(device.last)}
        </span>
      </span>
      <span class="dv-card-name">${esc(device.model)}</span>
      <span class="dv-card-sub">${esc(device.os)} · ${esc(device.browser)}</span>
      <span class="dv-ip">${esc(device.ip)}</span>
      <span class="dv-card-foot">
        <span>${userOf(device.user).emoji} ${esc(userOf(device.user).name)}</span>
        <span>${device.visits} 次访问</span>
      </span>
      <span class="dv-bars" aria-hidden="true">${bars}</span>
      <span class="dv-card-link">查看操作记录 →</span>
    </button>
  `;
}

function renderB() {
  const visible = filterDevices(state.b.user, state.b.q);
  $('#dv-cards').innerHTML = visible.length
    ? visible.map(card).join('')
    : '<div class="dv-empty" style="grid-column:1/-1">没有匹配的设备</div>';
}

function openDrawer(deviceId) {
  const device = deviceOf(deviceId);
  if (!device) return;
  $('#dv-drawer-content').innerHTML = detailPanel(device);
  $('#dv-drawer-layer').hidden = false;
  document.body.style.overflow = 'hidden';
  $('.dv-close', $('#dv-drawer-layer')).focus();
}

/* ---------------------------------------------------------- C · 表格 + 弹窗 */

function tableRows() {
  const visible = filterDevices(state.c.user, state.c.q);
  $('#dv-table-count').textContent = `${visible.length} 台设备`;
  if (!visible.length) {
    return '<tr class="empty-row"><td colspan="7">没有匹配的设备</td></tr>';
  }
  return visible.map((device) => `
    <tr data-device="${device.id}" tabindex="0">
      <td>
        <div class="dv-table-device">
          <span class="dv-table-icon">${device.icon}</span>
          <span class="dv-table-model">
            <b>${esc(device.model)}</b>
            <small>${esc(device.os)} · ${esc(device.browser)}</small>
          </span>
        </div>
      </td>
      <td><span class="badge gray">${esc(device.type)}</span></td>
      <td><span class="dv-ip">${esc(device.ip)}</span></td>
      <td>${userChip(device.user)}</td>
      <td class="num">${esc(device.last)}</td>
      <td class="num">${device.visits}</td>
      <td><button type="button" class="btn btn-ghost btn-sm" data-device="${device.id}">查看操作</button></td>
    </tr>
  `).join('');
}

function renderC() {
  $('#dv-table-body').innerHTML = tableRows();
}

function openModal(deviceId) {
  const device = deviceOf(deviceId);
  if (!device) return;
  $('#dv-modal-content').innerHTML = detailPanel(device);
  $('#dv-modal-layer').hidden = false;
  document.body.style.overflow = 'hidden';
  $('.dv-close', $('#dv-modal-layer')).focus();
}

/* ---------------------------------------------------------- 通用交互 */

function closeLayers() {
  $('#dv-drawer-layer').hidden = true;
  $('#dv-modal-layer').hidden = true;
  document.body.style.overflow = '';
}

function syncOption() {
  $$('.preview-option').forEach((panel) => {
    panel.hidden = panel.dataset.panel !== state.option;
  });
  $$('.option-switch button').forEach((button) => {
    const active = button.dataset.option === state.option;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

function setOption(option) {
  state.option = option;
  closeLayers();
  syncOption();
  if (option === 'a') renderA();
  if (option === 'b') renderB();
  if (option === 'c') renderC();
}

function renderAll() {
  renderA();
  renderB();
  renderC();
  syncOption();
}

/* 方案 A */
$('#dv-search').addEventListener('input', (event) => {
  state.a.q = event.target.value.trim();
  renderA();
});

$('#dv-user-filter').addEventListener('click', (event) => {
  const button = event.target.closest('[data-user]');
  if (!button) return;
  state.a.user = button.dataset.user;
  $$('#dv-user-filter button').forEach((el) => el.classList.toggle('active', el === button));
  renderA();
});

$('#dv-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-device]');
  if (!button) return;
  state.a.selected = button.dataset.device;
  renderA();
});

$('#dv-detail').addEventListener('click', (event) => {
  const button = event.target.closest('[data-op-filter]');
  if (!button) return;
  state.a.filter = button.dataset.opFilter;
  renderA();
});

/* 方案 B */
$('#dv-card-search').addEventListener('input', (event) => {
  state.b.q = event.target.value.trim();
  renderB();
});

$('#dv-card-filter').addEventListener('click', (event) => {
  const button = event.target.closest('[data-user]');
  if (!button) return;
  state.b.user = button.dataset.user;
  $$('#dv-card-filter button').forEach((el) => el.classList.toggle('active', el === button));
  renderB();
});

$('#dv-cards').addEventListener('click', (event) => {
  const button = event.target.closest('[data-device]');
  if (!button) return;
  openDrawer(button.dataset.device);
});

/* 方案 C */
$('#dv-table-search').addEventListener('input', (event) => {
  state.c.q = event.target.value.trim();
  renderC();
});

$('#dv-table-filter').addEventListener('click', (event) => {
  const button = event.target.closest('[data-user]');
  if (!button) return;
  state.c.user = button.dataset.user;
  $$('#dv-table-filter button').forEach((el) => el.classList.toggle('active', el === button));
  renderC();
});

$('#dv-table-body').addEventListener('click', (event) => {
  const row = event.target.closest('[data-device]');
  if (!row) return;
  openModal(row.dataset.device);
});

$('#dv-table-body').addEventListener('keydown', (event) => {
  const row = event.target.closest('tr[data-device]');
  if (!row) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openModal(row.dataset.device);
  }
});

/* 方案切换 / 关闭 / 重置 */
$$('.option-switch button').forEach((button) => {
  button.addEventListener('click', () => setOption(button.dataset.option));
});

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-dv-close]')) closeLayers();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeLayers();
});

$('#reset-preview').addEventListener('click', () => {
  state.a = { selected: 'win', user: 'all', q: '', filter: 'all' };
  state.b = { user: 'all', q: '' };
  state.c = { user: 'all', q: '' };
  $('#dv-search').value = '';
  $('#dv-card-search').value = '';
  $('#dv-table-search').value = '';
  $$('#dv-user-filter button, #dv-card-filter button').forEach((button) => {
    button.classList.toggle('active', button.dataset.user === 'all');
  });
  $$('#dv-table-filter .admin-tab').forEach((button) => {
    button.classList.toggle('active', button.dataset.user === 'all');
  });
  closeLayers();
  renderAll();
  setOption('a');
});

renderAll();
