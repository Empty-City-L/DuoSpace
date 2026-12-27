function pad(value) {
  return String(value).padStart(2, '0');
}

function parseDate(value) {
  const parts = String(value || '').split('-').map(Number);
  return new Date(parts[0] || 1970, (parts[1] || 1) - 1, parts[2] || 1);
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function todayISO() {
  const now = startOfToday();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function fmtDot(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : parseDate(value);
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

function fmtCN(value) {
  const date = value instanceof Date ? value : parseDate(value);
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function fmtDay(value) {
  const date = value instanceof Date ? value : parseDate(value);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function weekdayCN(value) {
  const date = value instanceof Date ? value : parseDate(value);
  return '周' + '日一二三四五六'[date.getDay()];
}

function daysFromToday(value) {
  const date = value instanceof Date ? value : parseDate(value);
  return Math.round(
    (new Date(date.getFullYear(), date.getMonth(), date.getDate()) - startOfToday()) / 86400000
  );
}

function daysTogether(startDate) {
  if (!startDate) return 0;
  return Math.floor((startOfToday() - parseDate(startDate)) / 86400000);
}

// 周年规则与网页 / App 一致：下一次发生日不早于纪念日本身；2 月 29 日在平年按 2 月 28 日
function nextOccurrence(dateStr, repeat) {
  const base = parseDate(dateStr);
  if (!repeat) return base;
  const today = startOfToday();
  const occurrence = (year) => {
    const lastDay = new Date(year, base.getMonth() + 1, 0).getDate();
    return new Date(year, base.getMonth(), Math.min(base.getDate(), lastDay));
  };
  let next = occurrence(today.getFullYear());
  if (next < today) next = occurrence(today.getFullYear() + 1);
  if (next < base) next = occurrence(base.getFullYear());
  return next;
}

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
  const base = value instanceof Date ? value : new Date(value);
  return new Date(base.getTime() + BEIJING_OFFSET);
}

function relTime(value) {
  if (!value) return '';
  const then = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(then.getTime())) return '';
  const diff = (Date.now() - then.getTime()) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
  const beijing = beijingDate(then);
  if (diff < 172800) return `昨天 ${pad(beijing.getUTCHours())}:${pad(beijing.getUTCMinutes())}`;
  return `${beijing.getUTCMonth() + 1}月${beijing.getUTCDate()}日 ${pad(beijing.getUTCHours())}:${pad(
    beijing.getUTCMinutes()
  )}`;
}

function beijingDateTime(value) {
  if (!value) return '';
  const beijing = beijingDate(value);
  return `${beijing.getUTCFullYear()} 年 ${beijing.getUTCMonth() + 1} 月 ${beijing.getUTCDate()} 日 ${pad(
    beijing.getUTCHours()
  )}:${pad(beijing.getUTCMinutes())}`;
}

function beijingShort(value) {
  if (!value) return '';
  const beijing = beijingDate(value);
  return `${beijing.getUTCMonth() + 1}月${beijing.getUTCDate()}日 ${pad(
    beijing.getUTCHours()
  )}:${pad(beijing.getUTCMinutes())}`;
}

module.exports = {
  pad,
  parseDate,
  startOfToday,
  todayISO,
  fmtDot,
  fmtCN,
  fmtDay,
  weekdayCN,
  daysFromToday,
  daysTogether,
  nextOccurrence,
  elapsedSince,
  beijingDate,
  relTime,
  beijingDateTime,
  beijingShort
};
