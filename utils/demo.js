const date = require('./date');
const api = require('./api');

const START_DATE = '2024-05-20';
const USER = { id: 'demo-u', username: 'demo', nickname: '小满', avatar: '🐰', avatarUrl: '' };
const PARTNER = { id: 'demo-p', username: 'demo2', nickname: '阿柚', avatar: '🐻', avatarUrl: '' };
const SPACE = { id: 'demo-s', name: '示例小宇宙', startDate: START_DATE, inviteCode: 'DEMO24' };

const RAW_DATES = [
  { id: 'demo-d1', title: '我们的纪念日', date: '2024-05-20', emoji: '💗', repeat: true, countMode: 'countdown', includeStartDay: true },
  { id: 'demo-d2', title: '示例生日', date: '2000-06-02', emoji: '🎂', repeat: true, countMode: 'countdown', includeStartDay: false },
  { id: 'demo-d3', title: '一起跨年', date: '2026-12-31', emoji: '🎉', repeat: true, countMode: 'countdown', includeStartDay: false },
  { id: 'demo-d4', title: '第一次一起看海', date: '2025-08-12', emoji: '🌊', repeat: false, countMode: 'elapsed', includeStartDay: true, photoUrl: '/images/demo-photo-1.png' }
];

const PHOTOS = [
  { id: 'demo-p1', url: '/images/demo-photo-1.png', takenOn: '2025-08-12', caption: '第一次一起看海', albumId: 'demo-al', source: 'photo' },
  { id: 'demo-p2', url: '/images/demo-photo-2.png', takenOn: '2026-01-01', caption: '一起跨年的夜晚', albumId: 'demo-al', source: 'photo' },
  { id: 'demo-p3', url: '/images/demo-photo-3.png', takenOn: '2026-02-14', caption: '第一个情人节', albumId: 'demo-al', source: 'photo' }
];

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

const NOTES = [
  { id: 'demo-n1', nickname: '小满', avatar: '🐰', avatarUrl: '', mood: '🥰', content: '这是一条演示留言，登录后这里就是你们自己的心语。', createdAt: hoursAgo(2) },
  { id: 'demo-n2', nickname: '阿柚', avatar: '🐻', avatarUrl: '', mood: '😊', content: '演示空间里的另一条留言，只能看，不会保存。', createdAt: hoursAgo(26) }
];

const TODOS = [
  { id: 'demo-t1', content: '一起去看一次海', done: true },
  { id: 'demo-t2', content: '拍一组情侣写真', done: false },
  { id: 'demo-t3', content: '一起跨年看日出', done: false }
];

function shortDot(iso) {
  if (!iso) return '';
  return `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}`;
}

function decorate(item, index) {
  const nextDate = date.nextOccurrence(item.date, item.repeat);
  const days = date.daysFromToday(nextDate);
  const diff = date.daysFromToday(date.parseDate(item.date));
  const elapsedDays = Math.max(0, -diff) + (item.includeStartDay ? 1 : 0);
  const isCountdownMode = item.countMode !== 'elapsed';
  const pastOneTime = isCountdownMode && !item.repeat && days < 0;
  const elapsedFuture = !isCountdownMode && diff > 0;
  const group = pastOneTime || (!isCountdownMode && !elapsedFuture) ? 'elapsed' : 'countdown';

  let bigValue = 0;
  let bigUnit = '';
  let order = 0;
  let displayDate;

  if (group === 'countdown') {
    const target = isCountdownMode ? days : diff;
    bigValue = target === 0 ? '今天' : target;
    bigUnit = target === 0 ? '' : '天后';
    order = target;
    displayDate = isCountdownMode && item.repeat ? nextDate : date.parseDate(item.date);
  } else if (pastOneTime) {
    bigValue = Math.abs(days) === 0 ? '今天' : Math.abs(days);
    bigUnit = Math.abs(days) === 0 ? '' : '天前';
    displayDate = date.parseDate(item.date);
  } else {
    bigValue = elapsedDays === 0 ? '今天' : elapsedDays;
    bigUnit = elapsedDays === 0 ? '' : '天前';
    displayDate = date.parseDate(item.date);
  }

  const footnote = date.elapsedSince(item.date);

  return Object.assign({}, item, {
    days,
    diff,
    elapsedDays,
    group,
    tone: index % 6,
    hasPhoto: !!item.photoUrl,
    photo: item.photoUrl || '',
    bigValue,
    bigUnit,
    numCompact: String(bigValue).length > 3,
    numToday: bigValue === '今天',
    order,
    dateLabel: `${date.fmtDot(displayDate)} · ${date.weekdayCN(displayDate)}`,
    repeatText: item.repeat ? '每年' : '仅一次',
    footnote: footnote && footnote !== '不到一天' ? footnote : ''
  });
}

function sortedDates() {
  return RAW_DATES.map(decorate).sort((a, b) => {
    if (a.group !== b.group) return a.group === 'countdown' ? -1 : 1;
    if (a.group === 'countdown') return a.order - b.order;
    return a.diff - b.diff;
  });
}

function splitColumns(list) {
  const left = [];
  const right = [];
  let leftHeight = 0;
  let rightHeight = 0;
  list.forEach((item) => {
    const height = (item.hasPhoto ? 510 : 300) + (item.footnote ? 44 : 0);
    if (leftHeight <= rightHeight) {
      left.push(item);
      leftHeight += height;
    } else {
      right.push(item);
      rightHeight += height;
    }
  });
  return { left, right };
}

function home() {
  const days = date.daysTogether(START_DATE);
  const dayNo = days >= 0 ? days + 1 : 0;
  const upcoming = RAW_DATES
    .filter((item) => item.countMode !== 'elapsed')
    .map((item) => {
      const nextDate = date.nextOccurrence(item.date, item.repeat);
      return Object.assign({}, item, { nextDate, days: date.daysFromToday(nextDate) });
    })
    .filter((item) => item.days >= 0)
    .sort((a, b) => a.days - b.days);

  const top = upcoming[0];
  const next = top
    ? {
        id: top.id,
        title: top.title,
        emoji: top.emoji,
        days: top.days,
        dateText: `${date.fmtDot(top.nextDate)} · ${date.weekdayCN(top.nextDate)}`
      }
    : null;

  const elapsed = RAW_DATES
    .filter((item) => item.countMode === 'elapsed')
    .map((item) => {
      const diff = date.daysFromToday(date.parseDate(item.date));
      const elapsedDays = Math.max(0, -diff) + (item.includeStartDay ? 1 : 0);
      return { id: item.id, title: item.title, emoji: item.emoji, label: `已经 ${elapsedDays} 天` };
    });

  const stats = { photos: PHOTOS.length, notes: NOTES.length, todos: TODOS.length, todosDone: TODOS.filter((t) => t.done).length, dates: RAW_DATES.length };

  return {
    user: USER,
    partner: PARTNER,
    space: SPACE,
    days,
    dayNo,
    since: date.fmtDot(START_DATE),
    stats,
    photos: PHOTOS.map((item) => Object.assign({}, item, { shortDate: shortDot(item.takenOn) })),
    notes: NOTES.map((item) => Object.assign({}, item, { time: date.relTime(item.createdAt) })),
    todos: TODOS.filter((item) => !item.done).slice(0, 5),
    next,
    sideDates: upcoming.slice(1, 3).map((item) => ({ id: item.id, title: item.title, emoji: item.emoji, label: `${item.days} 天后` })),
    elapsed,
    hasDates: RAW_DATES.length > 0,
    todoPct: stats.todos ? Math.round((stats.todosDone / stats.todos) * 100) : 0,
    footText: `${USER.nickname} 和 ${PARTNER.nickname} · 演示数据，不会保存`
  };
}

function dates() {
  const grid = sortedDates();
  const { left, right } = splitColumns(grid);
  return {
    grid,
    gridLeft: left,
    gridRight: right,
    total: grid.length,
    daysTogether: date.daysTogether(START_DATE)
  };
}

function album() {
  const albums = [{ id: 'demo-al', key: 'demo-al', name: '日常', kind: 'daily', count: PHOTOS.length }];
  const photos = PHOTOS.map((item) =>
    Object.assign({}, item, {
      dateId: null,
      albumKey: 'demo-al',
      shortDate: shortDot(item.takenOn),
      path: item.url,
      url: item.url
    })
  );
  return {
    photos,
    albums,
    albumOptions: albums,
    albumIndex: 0,
    albumName: '日常',
    takenOn: date.todayISO(),
    storageText: '24 KB / 512 MB'
  };
}

function notes() {
  const list = NOTES.map((item) => Object.assign({}, item, { time: date.relTime(item.createdAt) }));
  const todos = TODOS.slice().sort((a, b) => (a.done !== b.done ? (a.done ? 1 : -1) : 0));
  const done = todos.filter((item) => item.done).length;
  return {
    notes: list,
    todos,
    totalTodos: todos.length,
    doneTodos: done,
    todoPct: todos.length ? Math.round((done / todos.length) * 100) : 0
  };
}

function me() {
  return {
    user: USER,
    partner: PARTNER,
    space: SPACE,
    days: date.daysTogether(START_DATE),
    since: date.fmtDot(START_DATE),
    inviteCode: SPACE.inviteCode,
    inviteLink: `${api.getBaseUrl()}/for/${SPACE.inviteCode}`,
    storageText: '24 KB / 512 MB',
    storagePct: 1,
    userAvatar: '',
    partnerAvatar: '',
    twoFactorEnabled: false,
    'profileForm.nickname': USER.nickname,
    'profileForm.avatar': USER.avatar,
    'spaceForm.name': SPACE.name,
    'spaceForm.startDate': SPACE.startDate
  };
}

module.exports = { home, dates, album, notes, me };
