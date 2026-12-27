'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { get, all, run, UPLOAD_DIR, DATA_DIR } = require('./db');

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_DAYS = 30;
const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60 * 1000;
const USER_RECOVER_DAYS = 3;
const USER_RECOVER_MS = USER_RECOVER_DAYS * 24 * 60 * 60 * 1000;
const DEFAULT_STORAGE_QUOTA_MB = 512;
const MAX_UPLOAD_BYTES = 9 * 1024 * 1024;
const MAX_VOICE_BYTES = 4 * 1024 * 1024;
const MAX_VOICE_MS = 60 * 1000;
const DAILY_ALBUM_NAME = '日常';
const DATES_ALBUM_NAME = '纪念日';
const MAX_ALBUM_NAME = 20;
const MAX_ALBUMS_PER_SPACE = 50;

/* ------------------------------------------------------------------ utils */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.weba': 'audio/webm',
  '.txt': 'text/plain; charset=utf-8'
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function fail(res, status, message) {
  return send(res, status, { error: message });
}

function readJson(req, limit = 16 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('图片或内容太大了，换小一点的吧'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('请求内容格式有误'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function clean(value, max = 200) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function isDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

function today() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function nowIso() {
  return new Date().toISOString();
}

/* ------------------------------------------------------------------ 日志 */

function clientIp(req) {
  // 取最后一跳：Nginx 会把真实来源追加在 X-Forwarded-For 末尾，
  // 取第一项会被客户端伪造的 127.0.0.1 绕过限流。
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (forwarded.length) return forwarded[forwarded.length - 1];
  return req.socket.remoteAddress || '';
}

function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return Boolean(req.socket.encrypted) || proto === 'https';
}

function secureCookie(req) {
  return isHttpsRequest(req) ? '; Secure' : '';
}


const rateBuckets = new Map();

function rateLimit(req, res, bucket, max, windowMs) {
  const now = Date.now();
  const key = `${bucket}:${clientIp(req)}`;
  let entry = rateBuckets.get(key);
  if (!entry || now - entry.start >= windowMs) {
    entry = { start: now, count: 0 };
    rateBuckets.set(key, entry);
  }
  entry.count += 1;
  if (entry.count > max) {
    res.setHeader('Retry-After', String(Math.max(1, Math.ceil((entry.start + windowMs - now) / 1000))));
    fail(res, 429, '操作太频繁，请稍后再试');
    return false;
  }
  if (rateBuckets.size > 5000) {
    for (const [name, value] of rateBuckets) {
      if (now - value.start > windowMs) rateBuckets.delete(name);
    }
  }
  return true;
}

function logAuth(req, username, action, success) {
  try {
    run(
      'INSERT INTO auth_logs (at, username, ip, action, success) VALUES (?, ?, ?, ?, ?)',
      nowIso(),
      String(username || '').slice(0, 40),
      clientIp(req),
      action,
      success ? 1 : 0
    );
  } catch {
    /* 日志失败不影响主流程 */
  }
}

const CLIENT_UA_MAX = 200;

// 小程序 wx.request 的 UA 和微信浏览器几乎一样；用 X-Client 标记区分。
// 旧版小程序没有标记时，用 Bearer 会话兜底（目前只有小程序使用 Bearer）。
function clientUa(req) {
  const ua = String(req.headers['user-agent'] || '').trim();
  const raw = String(req.headers['x-client'] || '').replace(/[\r\n]/g, '').trim().slice(0, 48);
  const marker = /^MiniProgram(?:\/[\w.-]+)?$/i.test(raw) ? raw : '';
  const bearer = /^Bearer\s+/i.test(String(req.headers.authorization || ''));
  const tag = marker || (bearer ? 'MiniProgram' : '');
  return (tag ? `${tag} ${ua}` : ua).slice(0, CLIENT_UA_MAX);
}

function logAccess(req, res, startedAt, pathname) {
  try {
    const isPage = pathname === '/' || pathname === '/admin' || pathname === '/admin.html';
    const isApi = pathname.startsWith('/api/');
    if (!isPage && !isApi) return;
    if (pathname.startsWith('/api/admin/')) return;
    if (pathname === '/api/device-hint') return;
    run(
      `INSERT INTO access_logs (at, ip, method, path, status, ms, ua, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      nowIso(),
      clientIp(req),
      req._method || req.method,
      pathname.slice(0, 160),
      res.statusCode,
      Math.max(0, Date.now() - startedAt),
      clientUa(req),
      req._userId || null    );
  } catch {
    /* ignore */
  }
}

function pruneLogs() {
  try {
    run('DELETE FROM access_logs WHERE id < (SELECT MAX(id) - 10000 FROM access_logs)');
    run('DELETE FROM upload_logs WHERE id < (SELECT MAX(id) - 5000 FROM upload_logs)');
    run('DELETE FROM auth_logs WHERE id < (SELECT MAX(id) - 5000 FROM auth_logs)');
    run('DELETE FROM remember_tokens WHERE expires_at < ?', Date.now());
    run('DELETE FROM admin_sessions WHERE expires_at < ?', Date.now());
    run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  } catch {
    /* ignore */
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const [algo, salt, hash] = String(stored).split('$');
    if (algo !== 'scrypt' || !salt || !hash) return false;
    const candidate = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie;
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function makeInviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i += 1) code += alphabet[bytes[i] % alphabet.length];
    if (!get('SELECT id FROM spaces WHERE invite_code = ?', code)) return code;
  }
  throw new Error('邀请码生成失败');
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    avatar: row.avatar,
    avatarUrl: row.avatar_url || '',
    isAdmin: !!row.is_admin,
    twoFactorEnabled: !!row.totp_enabled
  };
}

function publicSpace(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    startDate: row.start_date,
    inviteCode: row.invite_code,
    createdAt: row.created_at
  };
}

function spaceOf(userId) {
  return get(
    `SELECT s.* FROM spaces s JOIN members m ON m.space_id = s.id WHERE m.user_id = ? LIMIT 1`,
    userId
  );
}

function partnerOf(userId, spaceId) {
  return get(
    `SELECT u.* FROM users u JOIN members m ON m.user_id = u.id
      WHERE m.space_id = ? AND u.id <> ? LIMIT 1`,
    spaceId,
    userId
  );
}

function sessionPayload(user, rememberToken = '', sessionToken = '') {
  const space = spaceOf(user.id);
  return {
    user: publicUser(user),
    space: publicSpace(space),
    partner: publicUser(space ? partnerOf(user.id, space.id) : null),
    rememberToken,
    sessionToken,
    storage: space ? storageInfo(space) : null,
    security: { twoFactorEnabled: twoFactorAvailable() }
  };
}

function setSessionCookie(req, res, token, remember = true) {
  const base = `cs_token=${token}; Path=/; HttpOnly; SameSite=Lax${secureCookie(req)}`;
  res.setHeader(
    'Set-Cookie',
    remember ? `${base}; Max-Age=${Math.floor(SESSION_MAX_AGE / 1000)}` : base
  );
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  run(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
    token,
    userId,
    now,
    now + SESSION_MAX_AGE
  );
  return token;
}

/* ---------------------------------------------------------- 记住设备 */

const REMEMBER_DAYS = 180;
const ADMIN_SESSION_DAYS = 14;
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');
const WELCOME_MESSAGE =
  '这里是我们两个人的小宇宙：在一起的天数、看过的日落、没说出口的小情绪，和最想一起完成的 100 件小事。\n推开门，就到家了。';

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function createRememberToken(userId) {
  const raw = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  run(
    'INSERT INTO remember_tokens (user_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)',
    userId,
    sha256(raw),
    now,
    now + REMEMBER_DAYS * 24 * 60 * 60 * 1000
  );
  return raw;
}

function readAdminConfig() {
  try {
    return JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function hasAdminPassword() {
  const config = readAdminConfig();
  return Boolean(config && config.hash);
}

/* --------------------------------------------------- 注册门槛 / 站点设置 */

const SITE_MODES = new Set(['code', 'closed', 'open']);
const SITE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeSiteCode() {
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i += 1) code += SITE_CODE_ALPHABET[bytes[i] % SITE_CODE_ALPHABET.length];
  return code;
}

function normalizeSiteCode(value) {
  return String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

function getSetting(key, fallback = '') {
  const row = get('SELECT value FROM site_settings WHERE key = ?', key);
  return row ? row.value : fallback;
}

function setSetting(key, value) {
  run(
    `INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    key,
    String(value),
    Date.now()
  );
}

function ensureSiteConfig() {
  if (!getSetting('site_creation_code')) setSetting('site_creation_code', makeSiteCode());
  if (!SITE_MODES.has(getSetting('registration_mode'))) setSetting('registration_mode', 'code');
  if (!['0', '1'].includes(getSetting('two_factor_enabled'))) setSetting('two_factor_enabled', '0');
}

function twoFactorAvailable() {
  return getSetting('two_factor_enabled', '0') === '1';
}

function siteRegistration() {
  const envCode = normalizeSiteCode(process.env.SITE_CREATE_CODE);
  const mode = envCode ? 'code' : getSetting('registration_mode', 'code');
  return {
    mode: SITE_MODES.has(mode) ? mode : 'code',
    siteCode: envCode || getSetting('site_creation_code'),
    envLocked: Boolean(envCode),
    twoFactorEnabled: twoFactorAvailable()
  };
}

function codeMatches(input, expected) {
  const a = crypto.createHash('sha256').update(normalizeSiteCode(input)).digest();
  const b = crypto.createHash('sha256').update(normalizeSiteCode(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

/* ------------------------------------------------------ 存储配额 / 图片 */

const usageCache = new Map();

function quotaBytesOf(space) {
  const mb = Math.max(1, Math.floor(Number(space.storage_quota_mb) || DEFAULT_STORAGE_QUOTA_MB));
  return mb * 1024 * 1024;
}

function fileBytes(url) {
  if (!url || !String(url).startsWith('/uploads/')) return 0;
  try {
    return fs.statSync(path.join(UPLOAD_DIR, path.basename(url))).size;
  } catch {
    return 0;
  }
}

function spaceUploadUrls(spaceId) {
  const urls = new Set();
  for (const row of all('SELECT url FROM photos WHERE space_id = ?', spaceId)) {
    if (row.url) urls.add(row.url);
  }
  for (const row of all(
    "SELECT photo_url FROM anniversaries WHERE space_id = ? AND photo_url <> ''",
    spaceId
  )) {
    urls.add(row.photo_url);
  }
  for (const row of all(
    "SELECT audio_url FROM notes WHERE space_id = ? AND audio_url <> ''",
    spaceId
  )) {
    if (row.audio_url) urls.add(row.audio_url);
  }
  for (const row of all(
    `SELECT u.avatar_url FROM members m JOIN users u ON u.id = m.user_id
      WHERE m.space_id = ? AND u.avatar_url <> ''`,
    spaceId
  )) {
    urls.add(row.avatar_url);
  }
  return urls;
}

function spaceUsedBytes(spaceId, fresh = false) {
  const now = Date.now();
  const cached = usageCache.get(spaceId);
  if (!fresh && cached && now - cached.at < 15000) return cached.bytes;
  let bytes = 0;
  for (const url of spaceUploadUrls(spaceId)) bytes += fileBytes(url);
  usageCache.set(spaceId, { at: now, bytes });
  return bytes;
}

function invalidateUsage(spaceId) {
  if (spaceId) usageCache.delete(spaceId);
}

function storageInfo(space, fresh = false) {
  const quotaBytes = quotaBytesOf(space);
  const usedBytes = spaceUsedBytes(space.id, fresh);
  return {
    usedBytes,
    quotaBytes,
    quotaMb: Math.round(quotaBytes / 1024 / 1024),
    percent: quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10) : 100
  };
}

function assertSpaceQuota(space, bytes, reclaimUrl = '') {
  const used = spaceUsedBytes(space.id, true);
  const reclaim = reclaimUrl ? fileBytes(reclaimUrl) : 0;
  const quotaBytes = quotaBytesOf(space);
  if (used - reclaim + bytes > quotaBytes) {
    const mb = (value) => (value / 1024 / 1024).toFixed(1);
    throw Object.assign(
      new Error(`这个空间的存储空间不够了（已用 ${mb(used)} MB / 上限 ${mb(quotaBytes)} MB）`),
      { status: 413 }
    );
  }
}

function uploadOwnerSpace(url) {
  const photo = get('SELECT space_id FROM photos WHERE url = ?', url);
  if (photo) return photo.space_id;
  const date = get('SELECT space_id FROM anniversaries WHERE photo_url = ?', url);
  if (date) return date.space_id;
  const voice = get('SELECT space_id FROM notes WHERE audio_url = ?', url);
  if (voice) return voice.space_id;
  const owner = get('SELECT id FROM users WHERE avatar_url = ?', url);
  if (owner) {
    const space = spaceOf(owner.id);
    return space ? space.id : null;
  }
  return null;
}

/* ------------------------------------------- 小程序图片短时签名 */
// <image> 不能带 Authorization 头，又不能让私密上传变成公开链接：
// 小程序先调 /api/media/sign 换取 6 小时有效的签名地址，图片本身仍然需要凭证。
const MEDIA_SIGN_TTL = 6 * 60 * 60 * 1000;
const MEDIA_SIGN_WINDOW = 30 * 60 * 1000;
const MEDIA_SECRET_FILE = path.join(DATA_DIR, 'media-sign-secret');

// 密钥落盘：服务重启后旧签名仍然有效；多实例部署请用环境变量固定同一个值
function loadMediaSignSecret() {
  if (process.env.MEDIA_SIGN_SECRET) return process.env.MEDIA_SIGN_SECRET;
  try {
    const saved = fs.readFileSync(MEDIA_SECRET_FILE, 'utf8').trim();
    if (saved.length >= 32) return saved;
  } catch {
    /* 第一次启动还没有密钥 */
  }
  const secret = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(MEDIA_SECRET_FILE, secret, { mode: 0o600 });
  } catch {
    /* 写不了就退化为进程级密钥 */
  }
  return secret;
}

const MEDIA_SIGN_SECRET = loadMediaSignSecret();

function mediaSignature(pathname, expires) {
  return crypto
    .createHmac('sha256', MEDIA_SIGN_SECRET)
    .update(`${pathname}|${expires}`)
    .digest('hex');
}

function signMediaUrl(url) {
  if (!url || !String(url).startsWith('/uploads/')) return url || '';
  // 过期时间对齐到 30 分钟窗口，页面切换时签名稳定，微信图片缓存可以复用
  const expires = Math.ceil((Date.now() + MEDIA_SIGN_TTL) / MEDIA_SIGN_WINDOW) * MEDIA_SIGN_WINDOW;
  return `${url}?expires=${expires}&sig=${mediaSignature(url, expires)}`;
}

function verifyMediaSignature(pathname, url) {
  const expires = Number(url.searchParams.get('expires')) || 0;
  const sig = String(url.searchParams.get('sig') || '');
  if (!expires || expires < Date.now() || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const expected = mediaSignature(pathname, expires);
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

/* ----------------------------------------------------------- TOTP 2FA */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(text) {
  const cleanText = String(text || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of cleanText) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function totpCode(secret, counter) {
  const key = base32Decode(secret);
  if (!key.length) return '';
  const message = Buffer.alloc(8);
  message.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  message.writeUInt32BE(counter >>> 0, 4);
  const digest = crypto.createHmac('sha1', key).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 1000000).padStart(6, '0');
}

function verifyTotp(secret, code, window = 1) {
  const digits = String(code ?? '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(digits)) return false;
  const step = Math.floor(Date.now() / 30000);
  const candidate = Buffer.from(digits);
  let matched = false;
  for (let offset = -window; offset <= window; offset += 1) {
    const expected = Buffer.from(totpCode(secret, step + offset));
    if (expected.length === candidate.length && crypto.timingSafeEqual(expected, candidate)) matched = true;
  }
  return matched;
}

const twoFactorChallenges = new Map();
const TWO_FACTOR_TTL = 5 * 60 * 1000;
const TWO_FACTOR_ATTEMPTS = 5;

function issueTwoFactorChallenge(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  for (const [key, value] of twoFactorChallenges) {
    if (value.expiresAt < now) twoFactorChallenges.delete(key);
  }
  twoFactorChallenges.set(token, {
    userId,
    expiresAt: now + TWO_FACTOR_TTL,
    attempts: 0
  });
  return token;
}

/* ------------------------------------------------------- 专属启动页 */

function welcomeDefaults(spaceId, viewer) {
  const members = all(
    `SELECT u.id, u.nickname FROM members m JOIN users u ON u.id = m.user_id
      WHERE m.space_id = ? ORDER BY m.joined_at ASC`,
    spaceId
  );
  const partner = viewer ? members.find((member) => member.id !== viewer.id) : members[1];
  return {
    to: partner ? partner.nickname : '亲爱的',
    from: viewer ? viewer.nickname : members[0] ? members[0].nickname : '我',
    title: '有一封只给你的信',
    message: WELCOME_MESSAGE
  };
}

function getWelcomePage(space, viewer) {
  const row = get('SELECT * FROM welcome_pages WHERE space_id = ?', space.id);
  if (row) {
    return {
      to: row.to_name,
      from: row.from_name,
      title: row.title,
      message: row.message
    };
  }
  return welcomeDefaults(space.id, viewer);
}

function saveWelcomePage(spaceId, data) {
  run(
    `INSERT INTO welcome_pages (space_id, to_name, from_name, title, message, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(space_id) DO UPDATE SET
       to_name = excluded.to_name,
       from_name = excluded.from_name,
       title = excluded.title,
       message = excluded.message,
       updated_at = excluded.updated_at`,
    spaceId,
    data.to,
    data.from,
    data.title,
    data.message,
    nowIso()
  );
}

function daysTogetherFrom(startDate) {
  if (!startDate) return 0;
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((today - start) / 86400000));
}

function welcomeUrl(req, inviteCode) {
  const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwarded || (req.socket.encrypted ? 'https' : 'http');
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'love.emptycity.icu')
    .split(',')[0]
    .trim();
  return `${proto}://${host}/for/${inviteCode}`;
}

function setAdminCookie(req, res) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const maxAge = ADMIN_SESSION_DAYS * 24 * 60 * 60;
  run(
    'INSERT INTO admin_sessions (token, created_at, expires_at) VALUES (?, ?, ?)',
    token,
    now,
    now + maxAge * 1000
  );
  res.setHeader(
    'Set-Cookie',
    `admin_token=${token}; Path=/; HttpOnly; SameSite=Lax${secureCookie(req)}; Max-Age=${maxAge}`
  );
}

function adminAuthed(req) {
  const token = parseCookies(req).admin_token;
  if (!token) return false;
  const row = get('SELECT * FROM admin_sessions WHERE token = ?', token);
  if (!row) return false;
  if (Number(row.expires_at) < Date.now()) {
    run('DELETE FROM admin_sessions WHERE token = ?', token);
    return false;
  }
  return true;
}

/* ------------------------------------------------------------------ auth */

// 小程序没有 Cookie：登录响应会额外返回 sessionToken，后续请求用 Authorization 带回
function bearerToken(req) {
  const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(String(req.headers.authorization || '').trim());
  return match ? match[1].toLowerCase() : '';
}

function authenticate(req) {
  const token = bearerToken(req) || parseCookies(req).cs_token;
  if (!token) return null;
  const row = get(
    `SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = ? AND COALESCE(u.deleted_at, '') = ''`,
    token
  );
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    run('DELETE FROM sessions WHERE token = ?', token);
    return null;
  }
  req._userId = row.id;
  return row;
}

function requireAuth(req, res) {
  const user = authenticate(req);
  if (!user) {
    fail(res, 401, '请先登录');
    return null;
  }
  return user;
}

async function handleRegister(req, res) {
  if (!rateLimit(req, res, 'register', 10, 60 * 60 * 1000)) return;
  const body = await readJson(req);
  const username = clean(body.username, 24);
  const password = String(body.password ?? '');
  const nickname = clean(body.nickname, 16);
  const inviteCode = clean(body.inviteCode, 12).toUpperCase();
  const spaceName = clean(body.spaceName, 30);
  const startDate = isDate(body.startDate) ? body.startDate : today();
  const siteCode = normalizeSiteCode(body.siteCode);

  if (!/^[A-Za-z0-9_\u4e00-\u9fa5]{2,24}$/.test(username)) {
    return fail(res, 400, '用户名需 2-24 位，只能包含中英文、数字或下划线');
  }
  if (password.length < 6) return fail(res, 400, '密码至少 6 位');
  if (!nickname) return fail(res, 400, '给自己起个昵称吧');

  const existing = get('SELECT id FROM users WHERE username = ?', username);
  if (existing) return fail(res, 409, '这个用户名已经被占用了');

  const hasUsers = Boolean(get('SELECT id FROM users LIMIT 1'));
  if (!inviteCode && hasUsers) {
    const registration = siteRegistration();
    if (registration.mode === 'closed') {
      return fail(res, 403, '站点已关闭新建空间，请用邀请码加入 TA 的空间');
    }
    if (registration.mode === 'code' && !codeMatches(siteCode, registration.siteCode)) {
      return fail(res, 403, '站点创建码不对，请向站长确认');
    }
  }

  let space = null;
  if (inviteCode) {
    space = get('SELECT * FROM spaces WHERE invite_code = ?', inviteCode);
    if (!space) return fail(res, 400, '邀请码不对哦，再检查一下');
    const count = get('SELECT COUNT(*) AS n FROM members WHERE space_id = ?', space.id).n;
    if (count >= 2) return fail(res, 400, '这个空间已经有两个人啦');
  }

  const passwordHash = hashPassword(password);
  const createdAt = nowIso();
  const isFirstUser = !hasUsers;
  const result = run(
    'INSERT INTO users (username, password, nickname, avatar, is_admin, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    username,
    passwordHash,
    nickname,
    inviteCode ? '🐻' : '🐰',
    isFirstUser ? 1 : 0,
    createdAt
  );
  const userId = Number(result.lastInsertRowid);
  req._userId = userId;

  if (!space) {
    const name = spaceName || `${nickname} 的小窝`;
    const code = makeInviteCode();
    const created = run(
      'INSERT INTO spaces (name, start_date, invite_code, created_at) VALUES (?, ?, ?, ?)',
      name,
      startDate,
      code,
      createdAt
    );
    space = get('SELECT * FROM spaces WHERE id = ?', Number(created.lastInsertRowid));
  }

  run('INSERT INTO members (space_id, user_id, joined_at) VALUES (?, ?, ?)', space.id, userId, createdAt);

  const user = get('SELECT * FROM users WHERE id = ?', userId);
  const token = createSession(userId);
  const remember = Boolean(body.remember);
  setSessionCookie(req, res, token, remember);
  const rememberToken = remember ? createRememberToken(userId) : '';
  logAuth(req, username, 'register', true);
  return send(res, 201, sessionPayload(user, rememberToken, token));
}

async function handleLogin(req, res) {
  if (!rateLimit(req, res, 'login', 20, 10 * 60 * 1000)) return;
  const body = await readJson(req);
  const username = clean(body.username, 24);
  const password = String(body.password ?? '');
  const user = get('SELECT * FROM users WHERE username = ?', username);
  if (!user || !verifyPassword(password, user.password)) {
    logAuth(req, username, 'login', false);
    return fail(res, 401, '用户名或密码不对呢');
  }
  if (user.deleted_at) {
    logAuth(req, username, 'login', false);
    return fail(res, 403, '这个账号已被管理员删除');
  }
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '这个账号还没有空间');
  if (twoFactorAvailable() && user.totp_enabled) {
    return send(res, 200, { needs2fa: true, challenge: issueTwoFactorChallenge(user.id) });
  }
  const token = createSession(user.id);
  const remember = Boolean(body.remember);
  setSessionCookie(req, res, token, remember);
  const rememberToken = remember ? createRememberToken(user.id) : '';
  req._userId = user.id;
  logAuth(req, username, 'login', true);
  return send(res, 200, sessionPayload(user, rememberToken, token));
}

async function handleLoginTwoFactor(req, res) {
  if (!rateLimit(req, res, 'login-2fa', 20, 10 * 60 * 1000)) return;
  if (!twoFactorAvailable()) return fail(res, 403, '站长暂未开启两步验证');
  const body = await readJson(req);
  const challenge = String(body.challenge || '');
  const code = String(body.code || '').replace(/\s+/g, '');
  const entry = twoFactorChallenges.get(challenge);
  if (!entry || entry.expiresAt < Date.now()) {
    if (entry) twoFactorChallenges.delete(challenge);
    return fail(res, 401, '验证已过期，请重新登录');
  }
  const user = get('SELECT * FROM users WHERE id = ?', entry.userId);
  if (!user || !user.totp_enabled || !user.totp_secret) {
    twoFactorChallenges.delete(challenge);
    return fail(res, 401, '验证已过期，请重新登录');
  }
  if (!verifyTotp(user.totp_secret, code)) {
    entry.attempts += 1;
    if (entry.attempts >= TWO_FACTOR_ATTEMPTS) twoFactorChallenges.delete(challenge);
    logAuth(req, user.username, 'login_2fa', false);
    return fail(res, 401, '动态验证码不对，再试一次');
  }
  twoFactorChallenges.delete(challenge);
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '这个账号还没有空间');
  const remember = Boolean(body.remember);
  const token = createSession(user.id);
  setSessionCookie(req, res, token, remember);
  const rememberToken = remember ? createRememberToken(user.id) : '';
  req._userId = user.id;
  logAuth(req, user.username, 'login_2fa', true);
  return send(res, 200, sessionPayload(user, rememberToken, token));
}

async function handleRemember(req, res) {
  if (!rateLimit(req, res, 'remember', 30, 10 * 60 * 1000)) return;
  const body = await readJson(req);
  const raw = String(body.token || '');
  if (!/^[a-f0-9]{64}$/.test(raw)) return fail(res, 401, '登录已过期');
  const row = get('SELECT * FROM remember_tokens WHERE token_hash = ?', sha256(raw));
  if (!row || Number(row.expires_at) < Date.now()) {
    if (row) run('DELETE FROM remember_tokens WHERE id = ?', row.id);
    return fail(res, 401, '登录已过期');
  }
  const user = get('SELECT * FROM users WHERE id = ?', row.user_id);
  if (!user) return fail(res, 401, '登录已过期');
  if (user.deleted_at) {
    run('DELETE FROM remember_tokens WHERE id = ?', row.id);
    return fail(res, 401, '登录已过期');
  }
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '这个账号还没有空间');

  const token = createSession(user.id);
  setSessionCookie(req, res, token, true);
  req._userId = user.id;
  logAuth(req, user.username, 'remember', true);
  return send(res, 200, sessionPayload(user, raw, token));
}

async function handleLogout(req, res) {
  const token = bearerToken(req) || parseCookies(req).cs_token;
  if (token) {
    const session = get(
      'SELECT u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?',
      token
    );
    run('DELETE FROM sessions WHERE token = ?', token);
    if (session) logAuth(req, session.username, 'logout', true);
  }
  try {
    const body = await readJson(req);
    if (body.token) run('DELETE FROM remember_tokens WHERE token_hash = ?', sha256(body.token));
  } catch {
    /* 没有 body 也没关系 */
  }
  res.setHeader('Set-Cookie', `cs_token=; Path=/; HttpOnly; SameSite=Lax${secureCookie(req)}; Max-Age=0`);
  return send(res, 200, { ok: true });
}

function handleMe(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '这个账号还没有空间');
  return send(res, 200, {
    user: publicUser(user),
    space: publicSpace(space),
    partner: publicUser(partnerOf(user.id, space.id)),
    storage: storageInfo(space),
    security: { twoFactorEnabled: twoFactorAvailable() }
  });
}

/* ---------------------------------------------------------- 账号安全 */

function handleAuthConfig(req, res) {
  const hasUsers = Boolean(get('SELECT id FROM users LIMIT 1'));
  const registration = siteRegistration();
  return send(res, 200, {
    hasUsers,
    registrationMode: hasUsers ? registration.mode : 'open',
    requiresSiteCode: hasUsers && registration.mode === 'code',
    twoFactorEnabled: twoFactorAvailable()
  });
}

async function handlePasswordChange(req, res, user) {
  if (!rateLimit(req, res, 'password-change', 5, 15 * 60 * 1000)) return;
  const body = await readJson(req);
  const currentPassword = String(body.currentPassword ?? '');
  const newPassword = String(body.newPassword ?? '');
  if (!verifyPassword(currentPassword, user.password)) {
    logAuth(req, user.username, 'password_change', false);
    return fail(res, 403, '当前密码不对');
  }
  if (newPassword.length < 8) return fail(res, 400, '新密码至少 8 位');
  if (newPassword === currentPassword) return fail(res, 400, '新密码不能和当前密码一样');

  run('UPDATE users SET password = ? WHERE id = ?', hashPassword(newPassword), user.id);
  const currentToken = bearerToken(req) || parseCookies(req).cs_token || '';
  run('DELETE FROM sessions WHERE user_id = ? AND token <> ?', user.id, currentToken);
  run('DELETE FROM remember_tokens WHERE user_id = ?', user.id);
  const rememberToken = body.keepRemember ? createRememberToken(user.id) : '';
  logAuth(req, user.username, 'password_change', true);
  return send(res, 200, { ok: true, rememberToken });
}

async function handleTwoFactorSetup(req, res, user) {
  if (!rateLimit(req, res, '2fa-setup', 10, 15 * 60 * 1000)) return;
  if (!twoFactorAvailable()) return fail(res, 403, '站长暂未开启两步验证');
  const body = await readJson(req);
  if (!verifyPassword(String(body.password ?? ''), user.password)) {
    return fail(res, 403, '当前密码不对');
  }
  if (user.totp_enabled) return fail(res, 409, '两步验证已经开启了');
  const secret = base32Encode(crypto.randomBytes(20));
  run('UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?', secret, user.id);
  const label = `小宇宙:${user.username}`;
  const otpauth = `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent('小宇宙')}&algorithm=SHA1&digits=6&period=30`;
  return send(res, 200, {
    secret,
    secretPretty: secret.match(/.{1,4}/g).join(' '),
    otpauth
  });
}

async function handleTwoFactorEnable(req, res, user) {
  if (!rateLimit(req, res, '2fa-enable', 20, 15 * 60 * 1000)) return;
  if (!twoFactorAvailable()) return fail(res, 403, '站长暂未开启两步验证');
  const body = await readJson(req);
  if (user.totp_enabled) return fail(res, 409, '两步验证已经开启了');
  if (!user.totp_secret) return fail(res, 400, '请先获取验证密钥');
  if (!verifyTotp(user.totp_secret, body.code)) {
    logAuth(req, user.username, '2fa_enable', false);
    return fail(res, 400, '动态验证码不对，请检查手机上的验证器');
  }
  run('UPDATE users SET totp_enabled = 1 WHERE id = ?', user.id);
  logAuth(req, user.username, '2fa_enable', true);
  return send(res, 200, { ok: true, twoFactorEnabled: true });
}

async function handleTwoFactorDisable(req, res, user) {
  if (!rateLimit(req, res, '2fa-disable', 10, 15 * 60 * 1000)) return;
  if (!twoFactorAvailable()) return fail(res, 403, '站长暂未开启两步验证');
  const body = await readJson(req);
  if (!user.totp_enabled) return fail(res, 400, '两步验证还没有开启');
  if (!verifyPassword(String(body.password ?? ''), user.password)) {
    return fail(res, 403, '当前密码不对');
  }
  if (!verifyTotp(user.totp_secret, body.code)) {
    logAuth(req, user.username, '2fa_disable', false);
    return fail(res, 400, '动态验证码不对，请检查手机上的验证器');
  }
  run("UPDATE users SET totp_secret = '', totp_enabled = 0 WHERE id = ?", user.id);
  logAuth(req, user.username, '2fa_disable', true);
  return send(res, 200, { ok: true, twoFactorEnabled: false });
}

async function handleProfile(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const nickname = clean(body.nickname, 16);
  const avatar = clean(body.avatar, 8);
  if (!nickname) return fail(res, 400, '昵称不能为空');

  let avatarUrl = user.avatar_url || '';
  if (typeof body.avatarImage === 'string') {
    // '' 表示移除照片，回到 emoji；data URL 表示换了新照片
    const nextUrl = body.avatarImage === ''
      ? ''
      : saveImage(body.avatarImage, 'avatar', {
          userId: user.id,
          spaceId: space.id,
          reclaimUrl: avatarUrl
        });
    if (avatarUrl && avatarUrl !== nextUrl) removeUpload(avatarUrl, space.id);
    avatarUrl = nextUrl;
  }

  run(
    'UPDATE users SET nickname = ?, avatar = ?, avatar_url = ? WHERE id = ?',
    nickname,
    avatar || '🐰',
    avatarUrl,
    user.id
  );
  const fresh = get('SELECT * FROM users WHERE id = ?', user.id);
  return send(res, 200, { user: publicUser(fresh), storage: storageInfo(space) });
}

async function handleSpaceUpdate(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const name = clean(body.name, 30) || space.name;
  const startDate = isDate(body.startDate) ? body.startDate : space.start_date;
  run('UPDATE spaces SET name = ?, start_date = ? WHERE id = ?', name, startDate, space.id);
  return send(res, 200, { space: publicSpace(get('SELECT * FROM spaces WHERE id = ?', space.id)) });
}

/* ------------------------------------------------------------------ home */

function handleHome(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');

  const photoCount = get('SELECT COUNT(*) AS n FROM photos WHERE space_id = ?', space.id).n;
  const noteCount = get('SELECT COUNT(*) AS n FROM notes WHERE space_id = ?', space.id).n;
  const todoTotal = get('SELECT COUNT(*) AS n FROM todos WHERE space_id = ?', space.id).n;
  const todoDone = get('SELECT COUNT(*) AS n FROM todos WHERE space_id = ? AND done = 1', space.id).n;
  const dateCount = get('SELECT COUNT(*) AS n FROM anniversaries WHERE space_id = ?', space.id).n;

  const photos = all('SELECT * FROM photos WHERE space_id = ? ORDER BY taken_on DESC, id DESC LIMIT 4', space.id);
  const notes = all(
    `SELECT n.*, u.nickname, u.avatar, u.avatar_url FROM notes n JOIN users u ON u.id = n.user_id
      WHERE n.space_id = ? ORDER BY n.id DESC LIMIT 3`,
    space.id
  );
  const dates = all('SELECT * FROM anniversaries WHERE space_id = ? ORDER BY date ASC', space.id);
  const todos = all('SELECT * FROM todos WHERE space_id = ? AND done = 0 ORDER BY id DESC LIMIT 5', space.id);

  return send(res, 200, {
    space: publicSpace(space),
    partner: publicUser(partnerOf(user.id, space.id)),
    stats: { photos: photoCount, notes: noteCount, todos: todoTotal, todosDone: todoDone, dates: dateCount },
    photos: photos.map(photoOut),
    notes: notes.map(noteOut),
    dates: dates.map(dateOut),
    todos: todos.map(todoOut)
  });
}

/* ------------------------------------------------------------------ rows */

function ensureSpaceAlbums(spaceId) {
  let daily = get(
    "SELECT * FROM albums WHERE space_id = ? AND kind = 'daily' ORDER BY id ASC LIMIT 1",
    spaceId
  );
  if (!daily) {
    daily = get(
      'SELECT * FROM albums WHERE space_id = ? AND LOWER(name) = LOWER(?) ORDER BY id ASC LIMIT 1',
      spaceId,
      DAILY_ALBUM_NAME
    );
    if (daily) {
      run("UPDATE albums SET kind = 'daily' WHERE id = ?", daily.id);
    } else {
      const created = run(
        "INSERT INTO albums (space_id, name, kind, created_at) VALUES (?, ?, 'daily', ?)",
        spaceId,
        DAILY_ALBUM_NAME,
        nowIso()
      );
      daily = get('SELECT * FROM albums WHERE id = ?', Number(created.lastInsertRowid));
    }
  }

  let dates = get(
    "SELECT * FROM albums WHERE space_id = ? AND kind = 'dates' ORDER BY id ASC LIMIT 1",
    spaceId
  );
  if (!dates) {
    dates = get(
      'SELECT * FROM albums WHERE space_id = ? AND LOWER(name) = LOWER(?) ORDER BY id ASC LIMIT 1',
      spaceId,
      DATES_ALBUM_NAME
    );
    if (dates) {
      run("UPDATE albums SET kind = 'dates' WHERE id = ?", dates.id);
    } else {
      const created = run(
        "INSERT INTO albums (space_id, name, kind, created_at) VALUES (?, ?, 'dates', ?)",
        spaceId,
        DATES_ALBUM_NAME,
        nowIso()
      );
      dates = get('SELECT * FROM albums WHERE id = ?', Number(created.lastInsertRowid));
    }
  }

  run(
    'UPDATE photos SET album_id = ? WHERE space_id = ? AND (album_id IS NULL OR album_id = 0)',
    daily.id,
    spaceId
  );
  return { daily, dates };
}

function albumSummaries(spaceId) {
  ensureSpaceAlbums(spaceId);
  const datesCount = get(
    "SELECT COUNT(*) AS n FROM anniversaries WHERE space_id = ? AND photo_url <> ''",
    spaceId
  ).n;
  const rows = all(
    `SELECT * FROM albums WHERE space_id = ?
      ORDER BY CASE kind WHEN 'dates' THEN 0 WHEN 'daily' THEN 1 ELSE 2 END, id ASC`,
    spaceId
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    createdAt: row.created_at,
    count: row.kind === 'dates'
      ? datesCount
      : get('SELECT COUNT(*) AS n FROM photos WHERE space_id = ? AND album_id = ?', spaceId, row.id).n
  }));
}

function resolveAlbumForUpload(space, albumId, albumName) {
  const defaults = ensureSpaceAlbums(space.id);
  const name = clean(albumName, MAX_ALBUM_NAME);
  if (name) {
    if (name === DATES_ALBUM_NAME) {
      throw Object.assign(new Error('「纪念日」相册由纪念日页面自动管理，不用手动上传'), { status: 400 });
    }
    const existing = get(
      "SELECT * FROM albums WHERE space_id = ? AND LOWER(name) = LOWER(?) AND kind <> 'dates' LIMIT 1",
      space.id,
      name
    );
    if (existing) return existing;
    const total = get('SELECT COUNT(*) AS n FROM albums WHERE space_id = ?', space.id).n;
    if (total >= MAX_ALBUMS_PER_SPACE) {
      throw Object.assign(new Error(`一个空间最多 ${MAX_ALBUMS_PER_SPACE} 个相册`), { status: 400 });
    }
    const created = run(
      "INSERT INTO albums (space_id, name, kind, created_at) VALUES (?, ?, 'normal', ?)",
      space.id,
      name,
      nowIso()
    );
    return get('SELECT * FROM albums WHERE id = ?', Number(created.lastInsertRowid));
  }

  const id = Number(albumId);
  if (id) {
    const album = get(
      "SELECT * FROM albums WHERE id = ? AND space_id = ? AND kind <> 'dates' LIMIT 1",
      id,
      space.id
    );
    if (!album) throw Object.assign(new Error('相册不存在'), { status: 400 });
    return album;
  }
  return defaults.daily;
}

function photoOut(row) {
  return {
    id: row.id,
    url: row.url,
    caption: row.caption,
    takenOn: row.taken_on,
    albumId: row.album_id || null,
    userId: row.user_id,
    createdAt: row.created_at
  };
}

function datePhotoOut(row, datesAlbumId) {
  return {
    id: `date-${row.id}`,
    dateId: row.id,
    source: 'date',
    url: row.photo_url,
    caption: row.title,
    takenOn: row.date,
    albumId: datesAlbumId,
    createdAt: row.created_at
  };
}

function noteOut(row) {
  return {
    id: row.id,
    mood: row.mood,
    content: row.content,
    userId: row.user_id,
    nickname: row.nickname,
    avatar: row.avatar,
    avatarUrl: row.avatar_url || '',
    audioUrl: row.audio_url || '',
    audioMs: row.audio_ms || 0,
    createdAt: row.created_at
  };
}

function todoOut(row) {
  return {
    id: row.id,
    content: row.content,
    done: !!row.done,
    userId: row.user_id,
    doneBy: row.done_by,
    doneAt: row.done_at,
    createdAt: row.created_at
  };
}

function dateOut(row) {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    emoji: row.emoji,
    repeat: !!row.repeat,
    photoUrl: row.photo_url || '',
    countMode: row.count_mode === 'elapsed' ? 'elapsed' : 'countdown',
    includeStartDay: row.include_start_day === 1,
    showOnHome: row.show_on_home !== 0,
    createdAt: row.created_at
  };
}

/* ------------------------------------------------------------------ photos */

function saveImage(dataUrl, prefix = 'photo', meta = {}) {
  const match = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!match) throw Object.assign(new Error('只支持 PNG / JPG / WebP 图片'), { status: 400 });
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_UPLOAD_BYTES) throw Object.assign(new Error('图片太大了'), { status: 413 });
  if (buffer.length < 64) throw Object.assign(new Error('图片好像损坏了'), { status: 400 });
  if (meta.spaceId) {
    const space = get('SELECT * FROM spaces WHERE id = ?', meta.spaceId);
    if (space) assertSpaceQuota(space, buffer.length, meta.reclaimUrl || '');
  }
  const filename = `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  const url = `/uploads/${filename}`;
  invalidateUsage(meta.spaceId);
  try {
    run(
      'INSERT INTO upload_logs (at, user_id, space_id, kind, url, bytes) VALUES (?, ?, ?, ?, ?, ?)',
      nowIso(),
      meta.userId || null,
      meta.spaceId || null,
      prefix,
      url,
      buffer.length
    );
  } catch {
    /* ignore */
  }
  return url;
}

function saveVoice(dataUrl, meta = {}) {
  const match = /^data:audio\/(mp4|m4a|x-m4a|aac|mpeg|ogg|webm);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!match) throw Object.assign(new Error('只支持 m4a / mp3 / ogg / webm 语音'), { status: 400 });
  const ext = { mp4: 'm4a', m4a: 'm4a', 'x-m4a': 'm4a', aac: 'aac', mpeg: 'mp3', ogg: 'ogg', webm: 'webm' }[match[1]];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_VOICE_BYTES) throw Object.assign(new Error('语音太长了'), { status: 413 });
  if (buffer.length < 512) throw Object.assign(new Error('语音好像没有录上，再试一次'), { status: 400 });
  if (meta.spaceId) {
    const space = get('SELECT * FROM spaces WHERE id = ?', meta.spaceId);
    if (space) assertSpaceQuota(space, buffer.length, '');
  }
  const filename = `voice-${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  const url = `/uploads/${filename}`;
  invalidateUsage(meta.spaceId);
  try {
    run(
      'INSERT INTO upload_logs (at, user_id, space_id, kind, url, bytes) VALUES (?, ?, ?, ?, ?, ?)',
      nowIso(),
      meta.userId || null,
      meta.spaceId || null,
      'voice',
      url,
      buffer.length
    );
  } catch {
    /* ignore */
  }
  return url;
}

function removeUpload(url, spaceId = null) {
  if (!url || !url.startsWith('/uploads/')) return;
  fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(url))).catch(() => {});
  invalidateUsage(spaceId);
}

/* ------------------------------------------------ 后台删除用户（3 天恢复） */
let purgingUsers = false;

function purgeExpiredUsers() {
  if (purgingUsers) return 0;
  purgingUsers = true;
  const cutoff = new Date(Date.now() - USER_RECOVER_MS).toISOString();
  const expired = all(
    "SELECT * FROM users WHERE COALESCE(deleted_at, '') <> '' AND deleted_at <= ?",
    cutoff
  );
  let purged = 0;
  try {
    for (const user of expired) {
      try {
        const space = spaceOf(user.id);
        const uploads = new Set();
        if (user.avatar_url) uploads.add(user.avatar_url);
        for (const row of all('SELECT url FROM photos WHERE user_id = ?', user.id)) uploads.add(row.url);
        for (const row of all(
          "SELECT photo_url FROM anniversaries WHERE user_id = ? AND photo_url <> ''",
          user.id
        )) {
          uploads.add(row.photo_url);
        }
        for (const row of all(
          "SELECT audio_url FROM notes WHERE user_id = ? AND audio_url <> ''",
          user.id
        )) {
          uploads.add(row.audio_url);
        }

        run('DELETE FROM users WHERE id = ?', user.id);
        for (const url of uploads) removeUpload(url, space ? space.id : null);
        run(
          'INSERT INTO auth_logs (at, username, ip, action, success) VALUES (?, ?, ?, ?, ?)',
          nowIso(),
          user.username,
          'system',
          'purge_deleted_user',
          1
        );

        if (!space) continue;
        const remaining = get('SELECT COUNT(*) AS n FROM members WHERE space_id = ?', space.id).n;
        if (remaining) continue;

        // 空间里已经没有成员：连同遗留照片、纪念日配图和草稿一起清掉
        const orphanUploads = new Set();
        for (const row of all('SELECT url FROM photos WHERE space_id = ?', space.id)) {
          orphanUploads.add(row.url);
        }
        for (const row of all(
          "SELECT photo_url FROM anniversaries WHERE space_id = ? AND photo_url <> ''",
          space.id
        )) {
          orphanUploads.add(row.photo_url);
        }
        for (const row of all(
          "SELECT audio_url FROM notes WHERE space_id = ? AND audio_url <> ''",
          space.id
        )) {
          orphanUploads.add(row.audio_url);
        }
        run('DELETE FROM drafts WHERE space_id = ?', space.id);
        run('DELETE FROM spaces WHERE id = ?', space.id);
        for (const url of orphanUploads) removeUpload(url, space.id);
        purged += 1;
      } catch (error) {
        console.error('[purge-user]', user.username, error);
      }
    }
  } finally {
    purgingUsers = false;
  }
  if (expired.length) {
    console.log(`[purge-user] 已清理 ${expired.length} 个到期删除的账号`);
  }
  return expired.length;
}

function handlePhotos(req, res, user, method) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');

  if (method === 'GET') {
    const albums = albumSummaries(space.id);
    const datesAlbum = albums.find((album) => album.kind === 'dates');
    const rows = all('SELECT * FROM photos WHERE space_id = ? ORDER BY taken_on DESC, id DESC', space.id);
    const dateRows = all(
      "SELECT * FROM anniversaries WHERE space_id = ? AND photo_url <> '' ORDER BY date DESC, id DESC",
      space.id
    );
    const photos = [
      ...rows.map(photoOut),
      ...dateRows.map((row) => datePhotoOut(row, datesAlbum ? datesAlbum.id : null))
    ].sort((a, b) => {
      const byDate = String(b.takenOn).localeCompare(String(a.takenOn));
      if (byDate !== 0) return byDate;
      return String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
    });
    return send(res, 200, { photos, albums, storage: storageInfo(space) });
  }
  return null;
}

function handleAlbums(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  return send(res, 200, { albums: albumSummaries(space.id) });
}

async function createPhoto(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const album = resolveAlbumForUpload(space, body.albumId, body.albumName);
  const url = saveImage(body.image, 'photo', { userId: user.id, spaceId: space.id });
  const caption = clean(body.caption, 120);
  const takenOn = isDate(body.takenOn) ? body.takenOn : today();
  const result = run(
    'INSERT INTO photos (space_id, user_id, album_id, url, caption, taken_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    space.id,
    user.id,
    album.id,
    url,
    caption,
    takenOn,
    nowIso()
  );
  const row = get('SELECT * FROM photos WHERE id = ?', Number(result.lastInsertRowid));
  return send(res, 201, { photo: photoOut(row), album: { id: album.id, name: album.name }, storage: storageInfo(space) });
}

function deletePhoto(req, res, user, id) {
  const space = spaceOf(user.id);
  const row = get('SELECT * FROM photos WHERE id = ? AND space_id = ?', id, space ? space.id : -1);
  if (!row) return fail(res, 404, '照片不存在');
  run('DELETE FROM photos WHERE id = ?', id);
  removeUpload(row.url, space.id);
  return send(res, 200, { ok: true, storage: storageInfo(space) });
}

/* ------------------------------------------------------------------ notes */

function handleNotes(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const rows = all(
    `SELECT n.*, u.nickname, u.avatar, u.avatar_url FROM notes n JOIN users u ON u.id = n.user_id
      WHERE n.space_id = ? ORDER BY n.id DESC LIMIT 200`,
    space.id
  );
  return send(res, 200, { notes: rows.map(noteOut) });
}

async function createNote(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const content = clean(body.content, 500);
  const mood = clean(body.mood, 8) || '🥰';
  const audioData = typeof body.audio === 'string' ? body.audio : '';
  if (!content && !audioData) return fail(res, 400, '写点什么再发送吧');
  let audioUrl = '';
  let audioMs = 0;
  if (audioData) {
    audioUrl = saveVoice(audioData, { spaceId: space.id, userId: user.id });
    audioMs = Math.min(Math.max(Math.round(Number(body.audioMs) || 0), 0), MAX_VOICE_MS);
  }
  let result;
  try {
    result = run(
      'INSERT INTO notes (space_id, user_id, mood, content, audio_url, audio_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      space.id,
      user.id,
      mood,
      content || '🎤 语音留言',
      audioUrl,
      audioMs,
      nowIso()
    );
  } catch (error) {
    if (audioUrl) removeUpload(audioUrl, space.id);
    throw error;
  }
  const row = get(
    `SELECT n.*, u.nickname, u.avatar, u.avatar_url FROM notes n JOIN users u ON u.id = n.user_id WHERE n.id = ?`,
    Number(result.lastInsertRowid)
  );
  return send(res, 201, { note: noteOut(row) });
}

function deleteNote(req, res, user, id) {
  const space = spaceOf(user.id);
  const row = get('SELECT * FROM notes WHERE id = ? AND space_id = ?', id, space ? space.id : -1);
  if (!row) return fail(res, 404, '留言不存在');
  run('DELETE FROM notes WHERE id = ?', id);
  if (row.audio_url) removeUpload(row.audio_url, row.space_id);
  return send(res, 200, { ok: true });
}

/* ------------------------------------------------------------------ 跨设备草稿 */

function handleGetDraft(req, res, user) {
  const row = get('SELECT * FROM drafts WHERE user_id = ?', user.id);
  return send(res, 200, {
    draft: row
      ? { content: row.content, mood: row.mood, updatedAt: Number(row.updated_at) }
      : null
  });
}

async function handleSaveDraft(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const content = String(body.content ?? '').slice(0, 500);
  const mood = clean(body.mood, 8) || '🥰';
  const now = Date.now();
  if (!content.trim()) {
    // 保留一条空草稿作为“已清空”的标记，避免其它设备的旧草稿又同步回来
    run(
      `INSERT INTO drafts (user_id, space_id, content, mood, updated_at) VALUES (?, ?, '', ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET content = '', mood = excluded.mood, updated_at = excluded.updated_at`,
      user.id,
      space.id,
      mood,
      now
    );
    return send(res, 200, { draft: { content: '', mood, updatedAt: now } });
  }
  run(
    `INSERT INTO drafts (user_id, space_id, content, mood, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       space_id = excluded.space_id,
       content = excluded.content,
       mood = excluded.mood,
       updated_at = excluded.updated_at`,
    user.id,
    space.id,
    content,
    mood,
    now
  );
  return send(res, 200, { draft: { content, mood, updatedAt: now } });
}

function handleDeleteDraft(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const existing = get('SELECT mood FROM drafts WHERE user_id = ?', user.id);
  run(
    `INSERT INTO drafts (user_id, space_id, content, mood, updated_at) VALUES (?, ?, '', ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET content = '', updated_at = excluded.updated_at`,
    user.id,
    space.id,
    existing ? existing.mood : '🥰',
    Date.now()
  );
  return send(res, 200, { ok: true });
}

/* ------------------------------------------------------------------ todos */

function handleTodos(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const rows = all('SELECT * FROM todos WHERE space_id = ? ORDER BY done ASC, id DESC', space.id);
  return send(res, 200, { todos: rows.map(todoOut) });
}

async function createTodo(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const content = clean(body.content, 120);
  if (!content) return fail(res, 400, '想一起做点什么呢？');
  const result = run(
    'INSERT INTO todos (space_id, user_id, content, created_at) VALUES (?, ?, ?, ?)',
    space.id,
    user.id,
    content,
    nowIso()
  );
  const row = get('SELECT * FROM todos WHERE id = ?', Number(result.lastInsertRowid));
  return send(res, 201, { todo: todoOut(row) });
}

async function updateTodo(req, res, user, id) {
  const space = spaceOf(user.id);
  const row = get('SELECT * FROM todos WHERE id = ? AND space_id = ?', id, space ? space.id : -1);
  if (!row) return fail(res, 404, '这件事不存在');
  const body = await readJson(req);
  const done = !!body.done;
  run(
    'UPDATE todos SET done = ?, done_by = ?, done_at = ? WHERE id = ?',
    done ? 1 : 0,
    done ? user.id : null,
    done ? nowIso() : null,
    id
  );
  const fresh = get('SELECT * FROM todos WHERE id = ?', id);
  return send(res, 200, { todo: todoOut(fresh) });
}

function deleteTodo(req, res, user, id) {
  const space = spaceOf(user.id);
  const row = get('SELECT * FROM todos WHERE id = ? AND space_id = ?', id, space ? space.id : -1);
  if (!row) return fail(res, 404, '这件事不存在');
  run('DELETE FROM todos WHERE id = ?', id);
  return send(res, 200, { ok: true });
}

/* ------------------------------------------------------------------ dates */

function handleDates(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const rows = all('SELECT * FROM anniversaries WHERE space_id = ? ORDER BY date ASC', space.id);
  return send(res, 200, {
    dates: rows.map(dateOut),
    startDate: space.start_date,
    spaceName: space.name
  });
}

async function createDate(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const title = clean(body.title, 40);
  const date = body.date;
  const emoji = clean(body.emoji, 8) || '💗';
  if (!title) return fail(res, 400, '给这个日子起个名字');
  if (!isDate(date)) return fail(res, 400, '日期格式不对');
  const photoUrl = typeof body.image === 'string' && body.image
    ? saveImage(body.image, 'date', { userId: user.id, spaceId: space.id })
    : '';
  const countMode = body.countMode === 'elapsed' ? 'elapsed' : 'countdown';
  const showOnHome = body.showOnHome === false ? 0 : 1;
  const includeStartDay = body.includeStartDay === true ? 1 : 0;
  const result = run(
    `INSERT INTO anniversaries (space_id, user_id, title, date, emoji, repeat, photo_url, count_mode, show_on_home, include_start_day, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    space.id,
    user.id,
    title,
    date,
    emoji,
    body.repeat === false ? 0 : 1,
    photoUrl,
    countMode,
    showOnHome,
    includeStartDay,
    nowIso()
  );
  const row = get('SELECT * FROM anniversaries WHERE id = ?', Number(result.lastInsertRowid));
  return send(res, 201, { date: dateOut(row), storage: storageInfo(space) });
}

async function updateDate(req, res, user, id) {
  const space = spaceOf(user.id);
  const row = get('SELECT * FROM anniversaries WHERE id = ? AND space_id = ?', id, space ? space.id : -1);
  if (!row) return fail(res, 404, '这个日子不存在');
  const body = await readJson(req);

  const title = body.title === undefined ? row.title : clean(body.title, 40);
  const date = isDate(body.date) ? body.date : row.date;
  const emoji = body.emoji === undefined ? row.emoji : clean(body.emoji, 8) || '💗';
  const repeat = body.repeat === undefined ? row.repeat : body.repeat ? 1 : 0;
  const countMode = body.countMode === undefined
    ? row.count_mode || 'countdown'
    : body.countMode === 'elapsed' ? 'elapsed' : 'countdown';
  const showOnHome = body.showOnHome === undefined
    ? (row.show_on_home === 0 ? 0 : 1)
    : body.showOnHome === false ? 0 : 1;
  const includeStartDay = body.includeStartDay === undefined
    ? (row.include_start_day === 1 ? 1 : 0)
    : body.includeStartDay === true ? 1 : 0;
  if (!title) return fail(res, 400, '给这个日子起个名字');

  let photoUrl = row.photo_url || '';
  if (typeof body.image === 'string') {
    const nextUrl = body.image === ''
      ? ''
      : saveImage(body.image, 'date', {
          userId: user.id,
          spaceId: space.id,
          reclaimUrl: photoUrl
        });
    if (photoUrl && photoUrl !== nextUrl) removeUpload(photoUrl, space.id);
    photoUrl = nextUrl;
  }

  run(
    `UPDATE anniversaries
       SET title = ?, date = ?, emoji = ?, repeat = ?, count_mode = ?, show_on_home = ?, include_start_day = ?, photo_url = ?
     WHERE id = ?`,
    title,
    date,
    emoji,
    repeat,
    countMode,
    showOnHome,
    includeStartDay,
    photoUrl,
    id
  );
  const fresh = get('SELECT * FROM anniversaries WHERE id = ?', id);
  return send(res, 200, { date: dateOut(fresh), storage: storageInfo(space) });
}

function deleteDate(req, res, user, id) {
  const space = spaceOf(user.id);
  const row = get('SELECT * FROM anniversaries WHERE id = ? AND space_id = ?', id, space ? space.id : -1);
  if (!row) return fail(res, 404, '这个日子不存在');
  run('DELETE FROM anniversaries WHERE id = ?', id);
  removeUpload(row.photo_url, space.id);
  return send(res, 200, { ok: true, storage: storageInfo(space) });
}

/* ------------------------------------------------------------------ router */

const ID_ROUTE = /^\/api\/(photos|notes|todos|dates)\/(\d+)$/;

async function handleApi(req, res, url) {
  const { pathname } = url;
  // wx.request 不支持 PATCH：小程序用 POST + X-HTTP-Method-Override 走同一个路由
  const override = req.method === 'POST'
    ? String(req.headers['x-http-method-override'] || '').toUpperCase()
    : '';
  const method = override === 'PATCH' || override === 'DELETE' ? override : req.method;
  req._method = method;

  try {
    if (method === 'GET' && pathname === '/api/auth/config') return handleAuthConfig(req, res);
    if (method === 'POST' && pathname === '/api/auth/register') return await handleRegister(req, res);
    if (method === 'POST' && pathname === '/api/auth/login') return await handleLogin(req, res);
    if (method === 'POST' && pathname === '/api/auth/login-2fa') return await handleLoginTwoFactor(req, res);
    if (method === 'POST' && pathname === '/api/auth/remember') return await handleRemember(req, res);
    if (method === 'POST' && pathname === '/api/auth/logout') return await handleLogout(req, res);

    if (method === 'GET' && pathname === '/api/welcome') return handleWelcome(req, res, url);

    if (method === 'GET' && pathname === '/api/admin/state') return handleAdminState(req, res);
    if (method === 'POST' && pathname === '/api/admin/setup') return await handleAdminSetup(req, res);
    if (method === 'POST' && pathname === '/api/admin/login') return await handleAdminLogin(req, res);
    if (method === 'POST' && pathname === '/api/admin/logout') return handleAdminLogout(req, res);
    if (method === 'GET' && pathname === '/api/admin/overview') return handleAdminOverview(req, res);
    if (method === 'GET' && pathname === '/api/admin/logs') return handleAdminLogs(req, res, url);
    if (method === 'GET' && pathname === '/api/admin/users') return handleAdminUsers(req, res);
    const adminUserRoute = /^\/api\/admin\/users\/(\d+)$/.exec(pathname);
    if (method === 'DELETE' && adminUserRoute) {
      return handleAdminDeleteUser(req, res, Number(adminUserRoute[1]));
    }
    const adminRestoreRoute = /^\/api\/admin\/users\/(\d+)\/restore$/.exec(pathname);
    if (method === 'POST' && adminRestoreRoute) {
      return handleAdminRestoreUser(req, res, Number(adminRestoreRoute[1]));
    }
    if (method === 'GET' && pathname === '/api/admin/devices') return await handleAdminDevices(req, res);
    const deviceRoute = /^\/api\/admin\/devices\/([a-f0-9]{16})$/.exec(pathname);
    if (method === 'GET' && deviceRoute) return await handleAdminDeviceDetail(req, res, deviceRoute[1]);
    const deviceNameRoute = /^\/api\/admin\/devices\/([a-f0-9]{16})\/name$/.exec(pathname);
    if (method === 'POST' && deviceNameRoute) return await handleAdminDeviceName(req, res, deviceNameRoute[1]);
    if (method === 'GET' && pathname === '/api/admin/letters') return handleAdminLetters(req, res);
    const adminLetterRoute = /^\/api\/admin\/letters\/(\d+)$/.exec(pathname);
    if (method === 'GET' && adminLetterRoute) return handleAdminLetterDetail(req, res, Number(adminLetterRoute[1]));
    if (method === 'POST' && pathname === '/api/admin/reset-password') return await handleAdminReset(req, res);
    if (method === 'POST' && pathname === '/api/admin/rotate-invite') return await handleAdminRotateInvite(req, res);
    if (method === 'POST' && pathname === '/api/admin/site') return await handleAdminSiteUpdate(req, res);
    if (method === 'POST' && pathname === '/api/admin/quota') return await handleAdminQuota(req, res);
    if (method === 'POST' && pathname === '/api/admin/clear') return await handleAdminClear(req, res);
    if (pathname.startsWith('/api/admin/')) return fail(res, 404, '接口不存在');

    if (method === 'POST' && pathname === '/api/device-hint') return await handleDeviceHint(req, res);
    if (method === 'POST' && pathname === '/api/app-open') return handleAppOpen(req, res);

    // 信封：读信不需要登录（链接即凭证），写信需要
    if (method === 'GET' && pathname === '/api/letter') return handlePublicLetter(req, res, url);

    const user = requireAuth(req, res);
    if (!user) return;

    if (method === 'POST' && pathname === '/api/media/sign') return await handleMediaSign(req, res, user);

    if (method === 'GET' && pathname === '/api/welcome-page') return handleGetWelcomePage(req, res, user);
    if (method === 'POST' && pathname === '/api/welcome-page') return await handleSaveWelcomePage(req, res, user);

    if (method === 'GET' && pathname === '/api/letters') return handleLetterList(req, res, user);
    if (method === 'POST' && pathname === '/api/letters') return await createLetter(req, res, user);
    const letterRoute = /^\/api\/letters\/(\d+)$/.exec(pathname);
    if (method === 'DELETE' && letterRoute) return deleteLetter(req, res, user, Number(letterRoute[1]));

    if (method === 'GET' && pathname === '/api/me') return handleMe(req, res, user);
    if (method === 'GET' && pathname === '/api/home') return handleHome(req, res, user);
    if (method === 'PATCH' && pathname === '/api/profile') return await handleProfile(req, res, user);
    if (method === 'PATCH' && pathname === '/api/space') return await handleSpaceUpdate(req, res, user);
    if (method === 'POST' && pathname === '/api/account/password') return await handlePasswordChange(req, res, user);
    if (method === 'POST' && pathname === '/api/account/2fa/setup') return await handleTwoFactorSetup(req, res, user);
    if (method === 'POST' && pathname === '/api/account/2fa/enable') return await handleTwoFactorEnable(req, res, user);
    if (method === 'POST' && pathname === '/api/account/2fa/disable') return await handleTwoFactorDisable(req, res, user);

    if (pathname === '/api/photos') {
      if (method === 'GET') return handlePhotos(req, res, user, 'GET');
      if (method === 'POST') return await createPhoto(req, res, user);
    }
    if (method === 'GET' && pathname === '/api/albums') return handleAlbums(req, res, user);
    if (pathname === '/api/notes') {
      if (method === 'GET') return handleNotes(req, res, user);
      if (method === 'POST') return await createNote(req, res, user);
    }
    if (pathname === '/api/draft') {
      if (method === 'GET') return handleGetDraft(req, res, user);
      if (method === 'POST') return await handleSaveDraft(req, res, user);
      if (method === 'DELETE') return handleDeleteDraft(req, res, user);
    }
    if (pathname === '/api/todos') {
      if (method === 'GET') return handleTodos(req, res, user);
      if (method === 'POST') return await createTodo(req, res, user);
    }
    if (pathname === '/api/dates') {
      if (method === 'GET') return handleDates(req, res, user);
      if (method === 'POST') return await createDate(req, res, user);
    }

    const idMatch = ID_ROUTE.exec(pathname);
    if (idMatch) {
      const kind = idMatch[1];
      const id = Number(idMatch[2]);
      if (method === 'DELETE' && kind === 'photos') return deletePhoto(req, res, user, id);
      if (method === 'DELETE' && kind === 'notes') return deleteNote(req, res, user, id);
      if (method === 'PATCH' && kind === 'todos') return await updateTodo(req, res, user, id);
      if (method === 'DELETE' && kind === 'todos') return deleteTodo(req, res, user, id);
      if (method === 'PATCH' && kind === 'dates') return await updateDate(req, res, user, id);
      if (method === 'DELETE' && kind === 'dates') return deleteDate(req, res, user, id);
    }

    return fail(res, 404, '接口不存在');
  } catch (error) {
    const status = error && error.status ? error.status : 500;
    if (status >= 500) console.error('[api]', error);
    if (!res.headersSent) return fail(res, status, error.message || '服务器开小差了');
  }
}

/* ------------------------------------------------------------------ static */

function serveStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return fail(res, 400, '请求地址有误');
  }
  const isWelcome = /^\/for\/[A-Za-z0-9_-]+\/?$/.test(pathname);
  const isLetter = /^\/l\/[A-Za-z0-9_-]+\/?$/.test(pathname);
  if (isWelcome) {
    pathname = '/welcome.html';
  } else if (isLetter) {
    pathname = '/letter/index.html';
  } else if (pathname === '/letters' || pathname === '/letters/') {
    pathname = '/letters.html';
  } else if (pathname === '/' || pathname === '/admin' || pathname === '/admin/') {
    pathname = pathname.startsWith('/admin') ? '/admin.html' : '/index.html';
  }

  const isUpload = pathname.startsWith('/uploads/');
  const baseDir = isUpload ? UPLOAD_DIR : PUBLIC_DIR;
  const relative = isUpload ? pathname.slice('/uploads/'.length) : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(baseDir, relative);

  if (!filePath.startsWith(path.resolve(baseDir) + path.sep)) {
    return fail(res, 403, '禁止访问');
  }

  if (isUpload && !adminAuthed(req)) {
    const user = authenticate(req);
    if (!user && !verifyMediaSignature(pathname, url)) {
      res.writeHead(401, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end('请先登录');
      return;
    }
    if (user) {
      const space = spaceOf(user.id);
      const ownerSpaceId = uploadOwnerSpace(pathname);
      if (!space || !ownerSpaceId || ownerSpaceId !== space.id) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('页面走丢了 🌸');
        return;
      }
    }
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      if (!pathname.startsWith('/api/')) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('页面走丢了 🌸');
      } else {
        fail(res, 404, '接口不存在');
      }
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': isUpload ? 'private, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    };
    if (isWelcome) headers['X-Robots-Tag'] = 'noindex, nofollow';
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ------------------------------------------------------------------ admin */

function requireAdmin(req, res) {
  if (!adminAuthed(req)) {
    fail(res, 401, '需要管理员密码');
    return false;
  }
  return true;
}

function handleAdminState(req, res) {
  const user = authenticate(req);
  return send(res, 200, {
    hasPassword: hasAdminPassword(),
    authenticated: adminAuthed(req),
    canSetup: Boolean(user && user.is_admin)
  });
}

async function handleAdminSetup(req, res) {
  if (!rateLimit(req, res, 'admin-setup', 5, 15 * 60 * 1000)) return;
  if (hasAdminPassword()) return fail(res, 400, '后台密码已经设置过了');
  const user = authenticate(req);
  if (!user || !user.is_admin) {
    return fail(res, 403, '请先用第一个注册的账号登录前台，再来设置后台密码');
  }
  const body = await readJson(req);
  const password = String(body.password || '');
  if (password.length < 6) return fail(res, 400, '后台密码至少 6 位');
  fs.writeFileSync(
    ADMIN_FILE,
    JSON.stringify({ hash: hashPassword(password), createdAt: new Date().toISOString() }),
    { mode: 0o600 }
  );
  setAdminCookie(req, res);
  logAuth(req, 'admin', 'admin_setup', true);
  return send(res, 200, { ok: true });
}

async function handleAdminLogin(req, res) {
  if (!rateLimit(req, res, 'admin-login', 10, 15 * 60 * 1000)) return;
  const config = readAdminConfig();
  if (!config || !config.hash) return fail(res, 400, '还没有设置后台密码');
  const body = await readJson(req);
  const password = String(body.password || '');
  if (!verifyPassword(password, config.hash)) {
    logAuth(req, 'admin', 'admin_login', false);
    return fail(res, 401, '后台密码不对');
  }
  setAdminCookie(req, res);
  logAuth(req, 'admin', 'admin_login', true);
  return send(res, 200, { ok: true });
}

function handleAdminLogout(req, res) {
  const token = parseCookies(req).admin_token;
  if (token) run('DELETE FROM admin_sessions WHERE token = ?', token);
  res.setHeader('Set-Cookie', `admin_token=; Path=/; HttpOnly; SameSite=Lax${secureCookie(req)}; Max-Age=0`);
  return send(res, 200, { ok: true });
}

function handleAdminOverview(req, res) {
  if (!requireAdmin(req, res)) return;
  const uploadSum = get('SELECT COUNT(*) AS n, COALESCE(SUM(bytes), 0) AS b FROM upload_logs');
  let dbBytes = 0;
  try {
    const pages = Number(get('PRAGMA page_count').page_count) || 0;
    const pageSize = Number(get('PRAGMA page_size').page_size) || 4096;
    dbBytes = pages * pageSize;
  } catch {
    /* ignore */
  }
  const stats = {
    users: get("SELECT COUNT(*) AS n FROM users WHERE COALESCE(deleted_at, '') = ''").n,
    deletedUsers: get("SELECT COUNT(*) AS n FROM users WHERE COALESCE(deleted_at, '') <> ''").n,
    spaces: get('SELECT COUNT(*) AS n FROM spaces').n,
    photos: get('SELECT COUNT(*) AS n FROM photos').n,
    notes: get('SELECT COUNT(*) AS n FROM notes').n,
    todos: get('SELECT COUNT(*) AS n FROM todos').n,
    dates: get('SELECT COUNT(*) AS n FROM anniversaries').n,
    uploads: uploadSum.n,
    uploadBytes: uploadSum.b,
    dbBytes,
    uptime: Math.floor(process.uptime()),
    memory: Math.round(process.memoryUsage().rss / 1048576),
    node: process.version
  };
  return send(res, 200, { admin: { nickname: '管理员' }, stats });
}

const ADMIN_LOG_TYPES = {
  access: {
    table: 'access_logs',
    search: '(path LIKE ? OR ip LIKE ? OR ua LIKE ?)',
    params: (q) => [`%${q}%`, `%${q}%`, `%${q}%`]
  },
  uploads: {
    table: 'upload_logs',
    search: '(url LIKE ? OR kind LIKE ?)',
    params: (q) => [`%${q}%`, `%${q}%`]
  },
  auth: {
    table: 'auth_logs',
    search: '(username LIKE ? OR ip LIKE ? OR action LIKE ?)',
    params: (q) => [`%${q}%`, `%${q}%`, `%${q}%`]
  }
};

function handleAdminLetters(req, res) {
  if (!requireAdmin(req, res)) return;
  const rows = all(
    `SELECT l.*, s.name AS space_name, u.username, u.nickname
       FROM letters l
       JOIN spaces s ON s.id = l.space_id
       JOIN users u ON u.id = l.user_id
      ORDER BY l.id DESC LIMIT 300`
  );
  return send(res, 200, {
    letters: rows.map((row) => ({
      id: row.id,
      code: row.code,
      style: row.style,
      title: row.title,
      toName: row.to_name,
      spaceName: row.space_name,
      sender: row.nickname || row.username,
      createdAt: row.created_at,
      openedAt: row.opened_at || '',
      openedCount: row.opened_count,
      url: letterUrl(req, row.code)
    }))
  });
}

function handleAdminLetterDetail(req, res, id) {
  if (!requireAdmin(req, res)) return;
  const row = get(
    `SELECT l.*, s.name AS space_name, u.username, u.nickname
       FROM letters l
       JOIN spaces s ON s.id = l.space_id
       JOIN users u ON u.id = l.user_id
      WHERE l.id = ?`,
    id
  );
  if (!row) return fail(res, 404, '这封信不存在');
  const opens = all('SELECT at, ip, ua FROM letter_opens WHERE letter_id = ? ORDER BY id DESC LIMIT 200', id);
  return send(res, 200, {
    letter: {
      id: row.id,
      code: row.code,
      style: row.style,
      title: row.title,
      body: row.body,
      sign: row.sign,
      toName: row.to_name,
      spaceName: row.space_name,
      sender: row.nickname || row.username,
      createdAt: row.created_at,
      openedAt: row.opened_at || '',
      openedCount: row.opened_count,
      url: letterUrl(req, row.code)
    },
    opens: opens.map((item) => {
      const info = parseUserAgent(item.ua);
      return { at: item.at, ip: item.ip, ua: item.ua, type: info.type, model: info.model, os: info.os, browser: info.browser };
    })
  });
}

function handleAdminLogs(req, res, url) {
  if (!requireAdmin(req, res)) return;
  const type = url.searchParams.get('type') || 'access';
  const config = ADMIN_LOG_TYPES[type];
  if (!config) return fail(res, 400, '未知的日志类型');

  const q = String(url.searchParams.get('q') || '').trim().slice(0, 100);
  const page = Math.max(1, Math.min(9999, Number(url.searchParams.get('page')) || 1));
  const size = 50;

  let where = '';
  let params = [];
  if (q) {
    where = `WHERE ${config.search}`;
    params = config.params(q);
  }
  const total = get(`SELECT COUNT(*) AS n FROM ${config.table} ${where}`, ...params).n;
  const rows = all(
    `SELECT * FROM ${config.table} ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
    ...params,
    size,
    (page - 1) * size
  );
  return send(res, 200, { type, page, size, total, rows });
}

/* ---------------------------------------------------------- 设备记录 */

function sha16(value) {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
}

// 浏览器 UA 里只有型号代码：用 Google Play 设备库做市场名映射
const DEVICE_MODELS = (() => {
  try {
    const file = path.join(__dirname, 'assets', 'device-models.json.gz');
    return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  } catch {
    return {};
  }
})();

const ANDROID_MODEL_NAMES = {
  '2410DPN6CC': '小米 15 Pro'
};

function modelNameForCode(code) {
  const key = String(code || '').trim().toUpperCase();
  return DEVICE_MODELS[key] || ANDROID_MODEL_NAMES[key] || '';
}

function parseUserAgent(raw) {
  const ua = String(raw || '');
  const script = /googlebot|bingbot|baiduspider|yandexbot|duckduckbot|slurp|facebookexternalhit|twitterbot|curl|wget|python-requests|headless|uptime|go-http-client|axios|node-fetch/i.test(ua);
  let type = '其他';
  let model = '未知设备';
  let os = '';
  let browser = '浏览器';

  const major = (value) => String(value || '').split('.')[0];
  const huaweiBrowser = ua.match(/HuaweiBrowser\/([\d.]+)/i);
  const arkweb = ua.match(/ArkWeb\/([\d.]+)/i);
  const miui = ua.match(/MiuiBrowser\/([\d.]+)/i);
  const edge = ua.match(/Edg\/([\d.]+)/i);
  const opera = ua.match(/OPR\/([\d.]+)/i);
  const firefox = ua.match(/Firefox\/([\d.]+)/i);
  const chrome = ua.match(/Chrome\/([\d.]+)/i);
  const safari = ua.match(/Version\/([\d.]+).*Safari/i);
  if (/wechatdevtools/i.test(ua)) browser = '微信开发者工具';
  else if (/MiniProgram/i.test(ua)) browser = '微信小程序';
  else if (/MicroMessenger/i.test(ua)) browser = '微信';
  else if (huaweiBrowser) browser = `华为浏览器 ${major(huaweiBrowser[1])}`;
  else if (arkweb) browser = `华为浏览器 ${major(arkweb[1])}`;
  else if (miui) browser = `小米浏览器 ${major(miui[1])}`;
  else if (edge) browser = `Edge ${major(edge[1])}`;
  else if (opera) browser = `Opera ${major(opera[1])}`;
  else if (firefox) browser = `Firefox ${major(firefox[1])}`;
  else if (chrome) browser = `Chrome ${major(chrome[1])}`;
  else if (safari) browser = `Safari ${major(safari[1])}`;
  else if (/Safari/i.test(ua)) browser = 'Safari';

  // 原生 App：CoupleSpaceApp/<版本> (Android <版本>; <机型代码>)
  // 机型和系统版本直接写在 UA 里——device-hint 是按 (IP+UA) 存键的，手机换网络后 hint 会落到旧键上。
  const app = ua.match(/\bCoupleSpaceApp\/([0-9.]+)\s*\(\s*Android\s*([0-9.]*)\s*(?:;\s*([^);]+))?\s*\)/i);
  if (app) {
    const code = String(app[3] || '').trim();
    return {
      type: '手机',
      model: (code && modelNameForCode(code)) || code || '小宇宙 App',
      os: app[2] ? `Android ${app[2]}` : 'Android',
      browser: `小宇宙 App ${app[1]}`,
      script: false
    };
  }

  const ios = ua.match(/OS\s+([\d_]+)\s+like Mac OS X/i);
  const android = ua.match(/Android\s+([\d.]+)/i);
  const harmony = ua.match(/(HarmonyOS(?:\s*NEXT)?|OpenHarmony)\s*([\d.]*)/i);
  if (/iPad/i.test(ua)) {
    type = '平板';
    model = 'iPad';
    os = ios ? `iPadOS ${ios[1].replace(/_/g, '.')}` : 'iPadOS';
  } else if (/iPhone/i.test(ua)) {
    type = '手机';
    model = 'iPhone';
    os = ios ? `iOS ${ios[1].replace(/_/g, '.')}` : 'iOS';
  } else if (harmony) {
    const isOpen = /^OpenHarmony/i.test(harmony[1]);
    const version = harmony[2] || '';
    type = /Tablet|Pad|MatePad/i.test(ua) ? '平板' : /PC|Desktop|2in1|MateBook/i.test(ua) ? '桌面' : '手机';
    os = `${isOpen ? 'OpenHarmony' : 'HarmonyOS'} ${version}`.trim();
    const codeMatch = ua.match(/\b([A-Z]{2,5}-[A-Z0-9]{3,})\b/);
    const code = codeMatch ? codeMatch[1] : '';
    const known = modelNameForCode(code);
    const huawei = /Huawei|HUAWEI|HarmonyOS|HMSCore/i.test(ua);
    if (known) model = known;
    else if (code) model = huawei ? `华为 ${code}` : code;
    else model = huawei ? '华为 HarmonyOS 设备' : 'HarmonyOS 设备';
  } else if (android) {
    type = /Mobile/i.test(ua) ? '手机' : '平板';
    os = `Android ${android[1]}`;
    let code = '';
    const modelMatch = ua.match(/Android[^;]*;\s*(?:[^;]*;\s*)?([^;)]+?)\s+(?:Build\/|\)|;)/i);
    if (modelMatch) code = modelMatch[1].trim();
    if (!code) {
      const fallback = ua.match(/Android[^;]*;\s*([^;)]+?)\)/i);
      if (fallback) code = fallback[1].trim();
    }
    let brand = '';
    if (/XiaoMi|Xiaomi|MiuiBrowser/i.test(ua)) brand = '小米';
    else if (/Huawei/i.test(ua)) brand = '华为';
    else if (/HONOR/i.test(ua)) brand = '荣耀';
    else if (/OPPO/i.test(ua)) brand = 'OPPO';
    else if (/vivo/i.test(ua)) brand = 'vivo';
    else if (/^SM-|Samsung/i.test(code) || /Samsung/i.test(ua)) brand = '三星';
    else if (/Pixel/i.test(ua)) brand = 'Google';
    const cleanCode = code.replace(/\s+Build.*$/i, '').trim();
    const knownModel = modelNameForCode(cleanCode);
    if (knownModel) model = knownModel;
    else if (cleanCode) model = brand && !cleanCode.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${cleanCode}` : cleanCode;
    else model = brand ? `${brand} 手机` : 'Android 手机';
  } else if (/Windows/i.test(ua)) {
    type = '桌面';
    model = 'Windows 电脑';
    if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10/11';
    else if (/Windows NT 6\.3/i.test(ua)) os = 'Windows 8.1';
    else if (/Windows NT 6\.2/i.test(ua)) os = 'Windows 8';
    else if (/Windows NT 6\.1/i.test(ua)) os = 'Windows 7';
    else os = 'Windows';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    type = '桌面';
    model = 'Mac';
    const mac = ua.match(/Mac OS X\s+([\d_]+)/i);
    os = mac ? `macOS ${mac[1].replace(/_/g, '.')}` : 'macOS';
  } else if (/Linux/i.test(ua)) {
    type = '桌面';
    model = 'Linux 电脑';
    os = 'Linux';
  }

  if (script) {
    type = '脚本';
    model = '脚本 / 爬虫';
  }

  return { type, model, os: os || '未知系统', browser, script };
}

function deviceHash(ip, ua) {
  return sha16(`${ip}\n${ua}`);
}

function deviceRows() {
  return all(
    `SELECT id, at, ip, method, path, status, ua, user_id
       FROM access_logs
      ORDER BY id DESC
      LIMIT 10000`
  );
}

function deviceUserMap() {
  const users = all('SELECT id, username, nickname, avatar, avatar_url FROM users');
  return new Map(users.map((user) => [user.id, user]));
}

function publicDeviceUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    avatar: user.avatar,
    avatarUrl: user.avatar_url || ''
  };
}

function deviceHintMap() {
  return new Map(all('SELECT * FROM device_hints').map((row) => [row.device_key, row]));
}

function deviceAliasMap() {
  return new Map(all('SELECT device_key, name FROM device_aliases').map((row) => [row.device_key, row.name]));
}

function applyDeviceHint(info, key, hints) {
  const hint = hints.get(key);
  if (!hint) return info;
  const platform = String(hint.platform || '');
  const version = String(hint.platform_version || '');
  if (info.type === '桌面') {
    if (/Windows/i.test(platform)) {
      const major = Number(version.split('.')[0]) || 0;
      if (major >= 13) info.model = 'Windows 11 电脑';
      else if (major >= 10) info.model = 'Windows 10 电脑';
    } else if (/macOS/i.test(platform)) {
      info.model = 'Mac 电脑';
    } else if (/Chrome OS/i.test(platform)) {
      info.model = 'Chromebook';
    } else if (/Linux/i.test(platform)) {
      info.model = 'Linux 电脑';
    }
  } else if ((info.type === '手机' || info.type === '平板') && hint.model) {
    const model = String(hint.model).trim();
    if (model) info.model = modelNameForCode(model) || model;
    // App 的 UA 里没有系统版本，靠 hint 补上（例：Android → Android 15）
    if (platform && /^(Android|iOS|HarmonyOS|iPadOS)$/i.test(platform)) {
      info.os = version ? `${platform} ${version}` : platform;
    }
  }
  return info;
}

// 「打开了 App」：每次冷启动报一次，写进登录日志。
// 同一用户 + 同一 IP 30 分钟内只记一条，避免反复切前后台刷屏。
function handleAppOpen(req, res) {
  const user = authenticate(req);
  if (!user) return fail(res, 401, '请先登录');
  const ip = clientIp(req);
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const recent = get(
    "SELECT id FROM auth_logs WHERE action = 'app_open' AND username = ? AND ip = ? AND at > ? LIMIT 1",
    user.username,
    ip,
    since
  );
  if (!recent) logAuth(req, user.username, 'app_open', true);
  return send(res, 200, { ok: true });
}

// 小程序 <image> 不能带 Authorization：用短时签名地址加载私密图片
async function handleMediaSign(req, res, user) {
  if (!rateLimit(req, res, 'media-sign', 240, 10 * 60 * 1000)) return;
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const list = Array.isArray(body.urls) ? body.urls.slice(0, 300) : [];
  const urls = {};
  for (const raw of list) {
    const value = String(raw || '');
    if (!value.startsWith('/uploads/')) continue;
    const pathname = value.split('?')[0].split('#')[0];
    if (!/^\/uploads\/[A-Za-z0-9._-]+$/.test(pathname)) continue;
    if (uploadOwnerSpace(pathname) !== space.id) continue;
    urls[value] = signMediaUrl(pathname);
  }
  return send(res, 200, { urls });
}

// ---------- 分享信封 ----------
const LETTER_STYLES = new Set(['paper', 'minimal', 'night', 'rose', 'cream2', 'starry', 'peach', 'strawberry', 'bunny']);

function letterCode() {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789';
  let code = '';
  for (let i = 0; i < 10; i += 1) code += alphabet[crypto.randomInt(alphabet.length)];
  return code;
}

function letterUrl(req, code) {
  const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwarded || (req.socket.encrypted ? 'https' : 'http');
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'love.emptycity.icu')
    .split(',')[0]
    .trim();
  return `${proto}://${host}/l/${code}`;
}

function handleLetterList(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const rows = all(
    'SELECT id, code, style, title, to_name, sign, opened_at, opened_count, created_at FROM letters WHERE space_id = ? ORDER BY id DESC LIMIT 200',
    space.id
  );
  return send(res, 200, {
    letters: rows.map((row) => ({
      id: row.id,
      code: row.code,
      style: row.style,
      title: row.title,
      toName: row.to_name,
      sign: row.sign,
      openedAt: row.opened_at || '',
      openedCount: row.opened_count,
      createdAt: row.created_at,
      url: letterUrl(req, row.code)
    }))
  });
}

async function createLetter(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const style = String(body.style || 'paper');
  if (!LETTER_STYLES.has(style)) return fail(res, 400, '未知的信封样式');
  const title = String(body.title || '').trim().slice(0, 60);
  const text = String(body.body || '').trim().slice(0, 4000);
  const sign = String(body.sign || '').trim().slice(0, 30);
  const toName = String(body.toName || '').trim().slice(0, 30);
  if (!title) return fail(res, 400, '给这封信写个标题吧');
  if (!text) return fail(res, 400, '信里还没有内容');

  let code = letterCode();
  for (let i = 0; i < 5 && get('SELECT id FROM letters WHERE code = ?', code); i += 1) code = letterCode();
  run(
    'INSERT INTO letters (space_id, user_id, code, style, title, body, sign, to_name, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    space.id,
    user.id,
    code,
    style,
    title,
    text,
    sign,
    toName,
    nowIso()
  );
  const row = get('SELECT id FROM letters WHERE code = ?', code);
  logAuth(req, user.username, 'letter_create', true);
  return send(res, 201, { id: row.id, code, url: letterUrl(req, code) });
}

function deleteLetter(req, res, user, id) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const row = get('SELECT id FROM letters WHERE id = ? AND space_id = ?', id, space.id);
  if (!row) return fail(res, 404, '这封信不存在');
  run('DELETE FROM letters WHERE id = ?', row.id);
  return send(res, 200, { ok: true });
}

// 公开读取：链接本身就是凭证，不需要登录；第一次打开会记录 opened_at
function handlePublicLetter(req, res, url) {
  const code = String(url.searchParams.get('code') || '').trim();
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(code)) return fail(res, 400, '链接不完整');
  const row = get('SELECT * FROM letters WHERE code = ?', code);
  if (!row) return fail(res, 404, '这封信不存在，或已经被收回');
  const openedAt = nowIso();
  run(
    'UPDATE letters SET opened_at = COALESCE(opened_at, ?), opened_count = opened_count + 1 WHERE id = ?',
    openedAt,
    row.id
  );
  run(
    'INSERT INTO letter_opens (letter_id, at, ip, ua) VALUES (?, ?, ?, ?)',
    row.id,
    openedAt,
    clientIp(req),
    clientUa(req)
  );
  const sender = get('SELECT id, username, nickname, avatar, avatar_url FROM users WHERE id = ?', row.user_id);
  const space = get('SELECT name FROM spaces WHERE id = ?', row.space_id);
  return send(res, 200, {
    style: row.style,
    title: row.title,
    body: row.body,
    sign: row.sign,
    toName: row.to_name,
    createdAt: row.created_at,
    sender: publicDeviceUser(sender),
    spaceName: space ? space.name : ''
  });
}

async function handleDeviceHint(req, res) {
  const user = authenticate(req);
  if (!user && !adminAuthed(req)) return fail(res, 401, '请先登录');
  const body = await readJson(req);
  const key = deviceHash(clientIp(req), clientUa(req));
  const text = (value, max) => String(value ?? '').trim().slice(0, max);
  run(
    `INSERT INTO device_hints (device_key, model, platform, platform_version, architecture, bitness, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(device_key) DO UPDATE SET
       model = excluded.model,
       platform = excluded.platform,
       platform_version = excluded.platform_version,
       architecture = excluded.architecture,
       bitness = excluded.bitness,
       updated_at = excluded.updated_at`,
    key,
    text(body.model, 80),
    text(body.platform, 40),
    text(body.platformVersion, 40),
    text(body.architecture, 40),
    text(body.bitness, 10),
    Date.now()
  );
  return send(res, 200, { ok: true });
}

function isPrivateIp(ip) {
  const value = String(ip || '');
  return (
    /^127\./.test(value) ||
    /^10\./.test(value) ||
    /^192\.168\./.test(value) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(value) ||
    /^169\.254\./.test(value) ||
    value === '::1' ||
    value === '::' ||
    /^fe80:/i.test(value) ||
    /^fc00:/i.test(value) ||
    /^fd[0-9a-f]{2}:/i.test(value) ||
    /^::ffff:127\./i.test(value)
  );
}

function makeLocation(row) {
  if (!row) return null;
  const label = [row.country, row.region, row.city].filter(Boolean).join(' ');
  return {
    country: row.country || '',
    region: row.region || '',
    city: row.city || '',
    isp: row.isp || '',
    org: row.org || '',
    label: label || '未知'
  };
}

let locationCooldownUntil = 0;
const LOCATION_CACHE_VERSION = 'v2';

// 中国省级行政区代码（前两位 + 0000）；用于判断 pconline 是否给出了国内省份
const CHINA_PROVINCE_CODE = /^(11|12|13|14|15|21|22|23|31|32|33|34|35|36|37|41|42|43|44|45|46|50|51|52|53|54|61|62|63|64|65|71|81|82)0000$/;

// ipwho.is 能给出中国城市级归属（如 陕西 渭南市）；ip-api 对部分中国移动 IP 会判错省份。
// 国内优先 ipwho 城市级，pconline 省级兜底；境外/失败再走 ip-api。
async function pconlineLocation(ip) {
  try {
    const response = await fetch(
      `https://whois.pconline.com.cn/ipJson.jsp?ip=${encodeURIComponent(ip)}&json=true`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!response.ok) return null;
    const text = new TextDecoder('gbk').decode(await response.arrayBuffer()).trim();
    const data = JSON.parse(text);
    const province = String(data.pro || '').trim();
    if (!province || !CHINA_PROVINCE_CODE.test(String(data.proCode || ''))) return null;
    const city = String(data.city || '').trim();
    const addr = String(data.addr || '').trim();
    const isp = addr.replace(province, '').replace(city, '').trim() || addr;
    return {
      country: '中国',
      region: province,
      city,
      isp,
      org: isp
    };
  } catch {
    return null;
  }
}

async function ipwhoLocation(ip) {
  try {
    const response = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?lang=zh-CN`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || data.success !== true) return null;
    const country = String(data.country || '').trim();
    if (!country) return null;
    const region = String(data.region || '').trim();
    let city = String(data.city || '').trim();
    if (country === '中国' && city && !/[市州盟区县旗]$/.test(city)) city += '市';
    const connection = data.connection || {};
    const org = String(connection.org || '').trim();
    const isp = String(connection.isp || org).trim();
    return { country, region, city, isp, org: org || isp };
  } catch {
    return null;
  }
}

async function mapLimit(items, limit, fn) {
  const results = new Map();
  let cursor = 0;
  const size = Math.min(limit, items.length);
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (cursor < items.length) {
        const item = items[cursor++];
        try {
          results.set(item, await fn(item));
        } catch {
          results.set(item, null);
        }
      }
    })
  );
  return results;
}

function storeLocation(ip, row, source) {
  const versionedSource = `${source}-${LOCATION_CACHE_VERSION}`;
  run(
    `INSERT INTO ip_locations (ip, country, region, city, isp, org, source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(ip) DO UPDATE SET
       country = excluded.country,
       region = excluded.region,
       city = excluded.city,
       isp = excluded.isp,
       org = excluded.org,
       source = excluded.source,
       updated_at = excluded.updated_at`,
    ip,
    row.country || '',
    row.region || '',
    row.city || '',
    row.isp || '',
    row.org || '',
    versionedSource,
    Date.now()
  );
}

async function lookupLocations(ips) {
  const unique = Array.from(new Set(ips.filter(Boolean)));
  const result = new Map();
  const missing = [];
  const now = Date.now();

  for (const ip of unique) {
    if (isPrivateIp(ip)) {
      result.set(ip, { country: '内网', region: '', city: '', isp: '', org: '', label: '内网' });
      continue;
    }
    const row = get('SELECT * FROM ip_locations WHERE ip = ?', ip);
    const ttl = row && row.country ? 30 * 86400000 : 86400000;
    const fresh = row && row.source && row.source.endsWith(`-${LOCATION_CACHE_VERSION}`) && now - Number(row.updated_at) < ttl;
    if (fresh) {
      result.set(ip, row.country ? makeLocation(row) : null);
      continue;
    }
    missing.push(ip);
  }

  if (!missing.length || now < locationCooldownUntil) return result;
  const batch = missing.slice(0, 100);
  const remaining = [];

  // ipwho 能稳定给到中国城市（如 陕西 渭南），优先用它；失败再走 ip-api。
  const who = await mapLimit(batch, 6, ipwhoLocation);
  for (const ip of batch) {
    const row = who.get(ip);
    if (row && (row.region || row.city || !/中国|China/i.test(row.country || ''))) {
      storeLocation(ip, row, 'ipwho');
      result.set(ip, makeLocation(row));
    } else {
      remaining.push(ip);
    }
  }

  if (!remaining.length) return result;
  try {
    const response = await fetch('http://ip-api.com/batch?lang=zh-CN', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(remaining),
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) {
      locationCooldownUntil = Date.now() + 60 * 1000;
      throw new Error(`ip-api ${response.status}`);
    }
    const items = await response.json();
    const byIp = new Map((Array.isArray(items) ? items : []).map((item) => [item.query, item]));
    const rows = new Map();
    const china = [];
    for (const ip of remaining) {
      const item = byIp.get(ip);
      const ok = item && item.status === 'success';
      const row = {
        country: ok ? String(item.country || '') : '',
        region: ok ? String(item.regionName || '') : '',
        city: ok ? String(item.city || '') : '',
        isp: ok ? String(item.isp || '') : '',
        org: ok ? String(item.org || '') : ''
      };
      rows.set(ip, { ok, row });
      if (ok && /中国|China/i.test(row.country)) china.push(ip);
    }

    const corrected = china.length
      ? await mapLimit(china, 6, async (ip) => {
          const local = await pconlineLocation(ip);
          return local ? { ...local, source: 'pconline' } : null;
        })
      : new Map();
    for (const ip of remaining) {
      const base = rows.get(ip);
      const local = corrected.get(ip);
      const row = local || base.row;
      storeLocation(ip, row, local ? local.source : 'ip-api');
      result.set(ip, base.ok || local ? makeLocation(row) : null);
    }
  } catch {
    locationCooldownUntil = Date.now() + 60 * 1000;
    for (const ip of remaining) {
      if (!result.has(ip)) result.set(ip, null);
    }
  }

  return result;
}

async function attachLocations(devices) {
  const locations = await lookupLocations(devices.map((device) => device.ip));
  for (const device of devices) {
    device.location = locations.get(device.ip) || null;
  }
}

async function collectDevices() {
  const rows = deviceRows();
  const users = deviceUserMap();
  const hints = deviceHintMap();
  const aliases = deviceAliasMap();
  const uaCache = new Map();
  const groups = new Map();
  const visible = [];

  for (const row of rows) {
    let base = uaCache.get(row.ua);
    if (!base) {
      base = parseUserAgent(row.ua);
      uaCache.set(row.ua, base);
    }
    if (base.script) continue;
    visible.push(row);

    const key = deviceHash(row.ip, row.ua);
    let group = groups.get(key);
    if (!group) {
      const info = applyDeviceHint({ ...base }, key, hints);
      group = {
        key,
        ip: row.ip,
        type: info.type,
        model: info.model,
        os: info.os,
        browser: info.browser,
        firstAt: row.at,
        lastAt: row.at,
        requests: 0,
        userId: null
      };
      groups.set(key, group);
    }
    group.requests += 1;
    group.firstAt = row.at;
    if (!group.userId && row.user_id) group.userId = row.user_id;
  }

  const now = Date.now();
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const devices = Array.from(groups.values())
    .map((group) => ({
      ...group,
      alias: aliases.get(group.key) || '',
      user: publicDeviceUser(users.get(group.userId)),
      online: now - Date.parse(group.lastAt) < 60 * 1000
    }))
    .sort((a, b) => {
      const knownUser = (b.user ? 1 : 0) - (a.user ? 1 : 0);
      return knownUser || b.lastAt.localeCompare(a.lastAt);
    });

  const summary = {
    devices: devices.length,
    online: devices.filter((device) => device.online).length,
    requests24h: visible.filter((row) => row.at >= dayAgo).length,
    logins24h: visible.filter(
      (row) => row.at >= dayAgo && row.method === 'POST' && row.path === '/api/auth/login' && row.status === 200
    ).length
  };

  await attachLocations(devices);
  return { devices, summary };
}

function deviceOperation(row) {
  const { method, path, status } = row;
  const ok = status >= 200 && status < 400;
  const make = (title, detail, icon, tone, kind) => ({ title, detail, icon, tone, kind });

  if (path === '/api/me') return null;
  if (path === '/api/draft' && method === 'GET') return null;
  if (path === '/') return make('打开小宇宙', ok ? '访问站点首页' : '页面返回异常', '🏠', 'gray', 'visit');
  if (path === '/admin' || path === '/admin.html') return make('打开后台', ok ? '进入管理页' : '后台返回异常', '🛠️', 'purple', 'admin');

  if (path === '/api/auth/login' && method === 'POST') {
    return make(ok ? '账号登录成功' : '登录失败', ok ? '账号密码验证通过' : '账号或密码不正确', '🔐', 'blue', 'login');
  }
  if (path === '/api/auth/remember' && method === 'POST') {
    return make(ok ? '自动登录' : '自动登录失效', ok ? '使用记住的登录状态' : '登录状态已过期', '🔐', 'blue', 'login');
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    return make('退出登录', '当前账号已退出', '🚪', 'gray', 'login');
  }
  if (path === '/api/auth/register' && method === 'POST') {
    return make(ok ? '注册账号' : '注册失败', ok ? '创建或加入了一个空间' : '注册信息未通过', '🌱', 'pink', 'login');
  }

  if (path === '/api/notes' && method === 'POST') return make('发送留言', '写下了一段心情', '💌', 'pink', 'content');
  if (/^\/api\/notes\/\d+$/.test(path) && method === 'DELETE') return make('删除留言', '删除了一条留言', '🗑️', 'gray', 'content');
  if (path === '/api/photos' && method === 'POST') return make('上传照片', '向相册里放了一张照片', '🖼️', 'pink', 'file');
  if (/^\/api\/photos\/\d+$/.test(path) && method === 'DELETE') return make('删除照片', '从相册删除了一张照片', '🗑️', 'gray', 'file');
  if (path === '/api/dates' && method === 'POST') return make('添加纪念日', '记录了一个重要的日子', '📅', 'amber', 'content');
  if (/^\/api\/dates\/\d+$/.test(path) && method === 'PATCH') return make('修改纪念日', '更新了一个重要的日子', '📝', 'amber', 'content');
  if (/^\/api\/dates\/\d+$/.test(path) && method === 'DELETE') return make('删除纪念日', '删除了一个重要的日子', '🗑️', 'gray', 'content');
  if (path === '/api/todos' && method === 'POST') return make('添加清单', '新增了一件想一起做的事', '🌷', 'pink', 'content');
  if (/^\/api\/todos\/\d+$/.test(path) && method === 'PATCH') return make('更新清单', '勾选或修改了清单', '✅', 'amber', 'content');
  if (/^\/api\/todos\/\d+$/.test(path) && method === 'DELETE') return make('删除清单', '从清单里删掉了一件事', '🗑️', 'gray', 'content');
  if (path === '/api/draft' && method === 'POST') return make('保存草稿', '留言草稿已保存', '✍️', 'amber', 'content');
  if (path === '/api/draft' && method === 'DELETE') return make('清空草稿', '留言草稿已清空', '🧹', 'gray', 'content');
  if (path === '/api/profile' && method === 'PATCH') return make('修改个人资料', '更新了昵称或头像', '👤', 'amber', 'content');
  if (path === '/api/space' && method === 'PATCH') return make('修改空间设置', '更新了空间名或纪念日', '⚙️', 'amber', 'content');
  if (path === '/api/welcome-page' && method === 'POST') return make('保存专属页', '更新了给 TA 的信', '💌', 'pink', 'content');
  if (path === '/api/welcome-page' && method === 'GET') return make('打开专属页设置', '查看专属邀请页', '💌', 'gray', 'visit');
  if (path === '/api/welcome') return make('打开专属邀请页', '访问了专属入口', '💌', 'pink', 'visit');
  if (path === '/api/home' && method === 'GET') return make('打开首页', '查看在一起的天数', '🏠', 'gray', 'visit');
  if (path === '/api/notes' && method === 'GET') return make('打开留言页', '查看留言和草稿', '💬', 'gray', 'visit');
  if (path === '/api/photos' && method === 'GET') return make('打开相册', '翻看照片', '📷', 'gray', 'visit');
  if (path === '/api/todos' && method === 'GET') return make('打开清单', '查看想一起做的事', '🌷', 'gray', 'visit');
  if (path === '/api/dates' && method === 'GET') return make('打开纪念日', '查看重要的日子', '📅', 'gray', 'visit');

  if (path.startsWith('/api/')) return make('接口请求', `${method} ${path}`, '🔗', 'gray', 'visit');
  return null;
}

async function deviceDetail(key) {
  if (!/^[a-f0-9]{16}$/.test(key)) return null;
  const rows = deviceRows().filter((row) => deviceHash(row.ip, row.ua) === key);
  if (!rows.length) return null;
  const users = deviceUserMap();
  const hints = deviceHintMap();
  const aliases = deviceAliasMap();
  const first = rows[0];
  const info = applyDeviceHint(parseUserAgent(first.ua), key, hints);
  let userId = null;
  for (const row of rows) {
    if (row.user_id) {
      userId = row.user_id;
      break;
    }
  }
  const device = {
    key,
    ip: first.ip,
    type: info.type,
    model: info.model,
    os: info.os,
    browser: info.browser,
    firstAt: rows[rows.length - 1].at,
    lastAt: first.at,
    requests: rows.length,
    alias: aliases.get(key) || '',
    user: publicDeviceUser(users.get(userId)),
    online: Date.now() - Date.parse(first.at) < 60 * 1000
  };
  const ops = rows
    .map((row) => {
      const op = deviceOperation(row);
      if (!op) return null;
      return { ...op, at: row.at, method: row.method, path: row.path, status: row.status };
    })
    .filter(Boolean)
    .slice(0, 300);
  await attachLocations([device]);
  return { device, ops };
}

async function handleAdminDevices(req, res) {
  if (!requireAdmin(req, res)) return;
  const { devices, summary } = await collectDevices();
  return send(res, 200, { devices, summary });
}

async function handleAdminDeviceDetail(req, res, key) {
  if (!requireAdmin(req, res)) return;
  const data = await deviceDetail(key);
  if (!data) return fail(res, 404, '设备记录不存在或已过期');
  return send(res, 200, data);
}

async function handleAdminDeviceName(req, res, key) {
  if (!requireAdmin(req, res)) return;
  if (!/^[a-f0-9]{16}$/.test(key)) return fail(res, 400, '设备标识不对');
  const exists = deviceRows().some((row) => deviceHash(row.ip, row.ua) === key);
  if (!exists) return fail(res, 404, '设备记录不存在或已过期');
  const body = await readJson(req);
  const name = String(body.name ?? '').trim().slice(0, 40);
  if (!name) {
    run('DELETE FROM device_aliases WHERE device_key = ?', key);
  } else {
    run(
      `INSERT INTO device_aliases (device_key, name, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(device_key) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at`,
      key,
      name,
      Date.now()
    );
  }
  logAuth(req, 'admin', 'device_rename', true);
  return send(res, 200, { ok: true, name });
}

function handleAdminUsers(req, res) {
  if (!requireAdmin(req, res)) return;
  const spaces = all('SELECT * FROM spaces ORDER BY id ASC');
  const result = spaces.map((space) => {
    const members = all(
      `SELECT u.id, u.username, u.nickname, u.avatar, u.avatar_url, u.is_admin, u.totp_enabled, u.deleted_at, u.created_at
         FROM members m JOIN users u ON u.id = m.user_id
        WHERE m.space_id = ? ORDER BY m.joined_at ASC`,
      space.id
    );
    return {
      id: space.id,
      name: space.name,
      startDate: space.start_date,
      inviteCode: space.invite_code,
      createdAt: space.created_at,
      storage: storageInfo(space),
      members: members.map((m) => ({
        id: m.id,
        username: m.username,
        nickname: m.nickname,
        avatar: m.avatar,
        avatarUrl: m.avatar_url || '',
        isAdmin: !!m.is_admin,
        twoFactorEnabled: !!m.totp_enabled,
        deletedAt: m.deleted_at || '',
        recoverDays: m.deleted_at
          ? Math.max(
              0,
              Math.ceil(
                (Date.parse(m.deleted_at) + USER_RECOVER_MS - Date.now()) / 86400000
              )
            )
          : 0,
        createdAt: m.created_at
      })),
      stats: {
        photos: get('SELECT COUNT(*) AS n FROM photos WHERE space_id = ?', space.id).n,
        notes: get('SELECT COUNT(*) AS n FROM notes WHERE space_id = ?', space.id).n,
        dates: get('SELECT COUNT(*) AS n FROM anniversaries WHERE space_id = ?', space.id).n,
        todos: get('SELECT COUNT(*) AS n FROM todos WHERE space_id = ?', space.id).n
      }
    };
  });
  const allUsers = all('SELECT deleted_at FROM users');
  const deletedUsers = allUsers.filter((row) => row.deleted_at).length;
  return send(res, 200, {
    spaces: result,
    site: siteRegistration(),
    activeUsers: allUsers.length - deletedUsers,
    deletedUsers
  });
}

async function handleAdminReset(req, res) {
  if (!requireAdmin(req, res)) return;
  const body = await readJson(req);
  const userId = Number(body.userId);
  const password = String(body.password || '');
  if (!userId) return fail(res, 400, '缺少用户');
  if (password.length < 6) return fail(res, 400, '新密码至少 6 位');
  const user = get('SELECT * FROM users WHERE id = ?', userId);
  if (!user) return fail(res, 404, '用户不存在');
  if (user.deleted_at) return fail(res, 400, '这个账号已删除，请先恢复再重置密码');
  run(
    "UPDATE users SET password = ?, totp_secret = '', totp_enabled = 0 WHERE id = ?",
    hashPassword(password),
    userId
  );
  run('DELETE FROM sessions WHERE user_id = ?', userId);
  run('DELETE FROM remember_tokens WHERE user_id = ?', userId);
  logAuth(req, 'admin', 'reset_password', true);
  return send(res, 200, { ok: true, username: user.username, twoFactorDisabled: true });
}

function handleAdminDeleteUser(req, res, id) {
  if (!requireAdmin(req, res)) return;
  const user = get('SELECT * FROM users WHERE id = ?', id);
  if (!user) return fail(res, 404, '用户不存在');
  if (user.deleted_at) return fail(res, 400, '这个账号已经删除了');
  run('UPDATE users SET deleted_at = ? WHERE id = ?', nowIso(), id);
  run('DELETE FROM sessions WHERE user_id = ?', id);
  run('DELETE FROM remember_tokens WHERE user_id = ?', id);
  logAuth(req, user.username, 'admin_delete_user', true);
  return send(res, 200, {
    ok: true,
    username: user.username,
    recoverDays: USER_RECOVER_DAYS,
    recoverUntil: new Date(Date.now() + USER_RECOVER_MS).toISOString()
  });
}

function handleAdminRestoreUser(req, res, id) {
  if (!requireAdmin(req, res)) return;
  const user = get('SELECT * FROM users WHERE id = ?', id);
  if (!user) return fail(res, 404, '用户不存在');
  if (!user.deleted_at) return fail(res, 400, '这个账号没有被删除');
  run("UPDATE users SET deleted_at = '' WHERE id = ?", id);
  logAuth(req, user.username, 'admin_restore_user', true);
  return send(res, 200, { ok: true, username: user.username });
}

async function handleAdminRotateInvite(req, res) {
  if (!requireAdmin(req, res)) return;
  const body = await readJson(req);
  const spaceId = Number(body.spaceId) || 0;
  const space = spaceId
    ? get('SELECT * FROM spaces WHERE id = ?', spaceId)
    : get('SELECT * FROM spaces ORDER BY id ASC LIMIT 1');
  if (!space) return fail(res, 404, '空间不存在');

  const inviteCode = makeInviteCode();
  run('UPDATE spaces SET invite_code = ? WHERE id = ?', inviteCode, space.id);
  logAuth(req, 'admin', 'rotate_invite', true);
  return send(res, 200, {
    ok: true,
    spaceId: space.id,
    spaceName: space.name,
    inviteCode,
    url: welcomeUrl(req, inviteCode)
  });
}

async function handleAdminSiteUpdate(req, res) {
  if (!requireAdmin(req, res)) return;
  const body = await readJson(req);
  if (body.mode !== undefined) {
    const mode = String(body.mode);
    if (!SITE_MODES.has(mode)) return fail(res, 400, '未知的注册模式');
    setSetting('registration_mode', mode);
  }
  if (body.twoFactorEnabled !== undefined) {
    if (typeof body.twoFactorEnabled !== 'boolean') {
      return fail(res, 400, '两步验证开关参数不对');
    }
    setSetting('two_factor_enabled', body.twoFactorEnabled ? '1' : '0');
  }
  if (body.rotateCode) {
    if (process.env.SITE_CREATE_CODE) {
      return fail(res, 400, '当前由环境变量 SITE_CREATE_CODE 指定创建码，不能在后台轮换');
    }
    setSetting('site_creation_code', makeSiteCode());
  }
  logAuth(req, 'admin', 'site_update', true);
  return send(res, 200, { ok: true, site: siteRegistration() });
}

async function handleAdminQuota(req, res) {
  if (!requireAdmin(req, res)) return;
  const body = await readJson(req);
  const spaceId = Number(body.spaceId);
  const quotaMb = Math.floor(Number(body.quotaMb));
  if (!spaceId) return fail(res, 400, '缺少空间');
  if (!Number.isFinite(quotaMb) || quotaMb < 1 || quotaMb > 10240) {
    return fail(res, 400, '配额需要在 1–10240 MB 之间');
  }
  const space = get('SELECT * FROM spaces WHERE id = ?', spaceId);
  if (!space) return fail(res, 404, '空间不存在');
  run('UPDATE spaces SET storage_quota_mb = ? WHERE id = ?', quotaMb, spaceId);
  invalidateUsage(spaceId);
  const fresh = get('SELECT * FROM spaces WHERE id = ?', spaceId);
  logAuth(req, 'admin', 'quota_update', true);
  return send(res, 200, { ok: true, storage: storageInfo(fresh, true) });
}

async function handleAdminClear(req, res) {
  if (!requireAdmin(req, res)) return;
  const body = await readJson(req);
  const tables = { access: 'access_logs', uploads: 'upload_logs', auth: 'auth_logs' };
  const table = tables[body.type];
  if (!table) return fail(res, 400, '未知的日志类型');
  run(`DELETE FROM ${table}`);
  return send(res, 200, { ok: true });
}

/* ------------------------------------------------- 专属启动页接口 */

function handleWelcome(req, res, url) {
  const code = String(url.searchParams.get('code') || url.searchParams.get('slug') || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return fail(res, 404, '这封信不见了');

  const space = get('SELECT * FROM spaces WHERE UPPER(invite_code) = ?', code);
  if (!space) return fail(res, 404, '这封信不见了');

  const page = getWelcomePage(space, null);
  res.setHeader('Cache-Control', 'no-store');
  return send(res, 200, {
    ...page,
    spaceName: space.name,
    startDate: space.start_date,
    days: daysTogetherFrom(space.start_date),
    inviteCode: space.invite_code
  });
}

function handleGetWelcomePage(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  return send(res, 200, {
    page: getWelcomePage(space, user),
    url: welcomeUrl(req, space.invite_code),
    spaceName: space.name,
    inviteCode: space.invite_code
  });
}

async function handleSaveWelcomePage(req, res, user) {
  const space = spaceOf(user.id);
  if (!space) return fail(res, 403, '还没有空间');
  const body = await readJson(req);
  const current = getWelcomePage(space, user);
  const text = (value, max) => String(value ?? '').trim().slice(0, max);

  const page = {
    to: text(body.to, 24) || current.to,
    from: text(body.from, 24) || current.from,
    title: text(body.title, 40) || current.title,
    message: String(body.message ?? '').trim().slice(0, 600) || current.message
  };
  saveWelcomePage(space.id, page);
  logAuth(req, user.username, 'welcome_save', true);
  return send(res, 200, {
    page,
    url: welcomeUrl(req, space.invite_code),
    spaceName: space.name,
    inviteCode: space.invite_code
  });
}

/* ------------------------------------------------------------------ boot */

ensureSiteConfig();

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    return fail(res, 400, '请求地址有误');
  }

  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
  );

  const startedAt = Date.now();
  res.on('finish', () => logAccess(req, res, startedAt, url.pathname));

  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return fail(res, 405, '不支持的请求方式');
  }
  try {
    serveStatic(req, res, url);
  } catch {
    fail(res, 400, '请求地址有误');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 被占用了，可以用 PORT=4174 node server.js 换一个端口`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`💗 情侣空间已启动： http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}`);
  console.log('   按 Ctrl+C 停止');
});

purgeExpiredUsers();

// 定期清理过期会话 / 两步验证 challenge / 到期的删除账号
setInterval(() => {
  purgeExpiredUsers();
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  const now = Date.now();
  for (const [key, value] of twoFactorChallenges) {
    if (value.expiresAt < now) twoFactorChallenges.delete(key);
  }
}, 6 * 60 * 60 * 1000).unref();

// 日志保留上限
pruneLogs();
setInterval(pruneLogs, 6 * 60 * 60 * 1000).unref();
