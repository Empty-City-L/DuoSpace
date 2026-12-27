'use strict';

/**
 * 生成演示数据：两个用户、一个空间，以及相册 / 留言 / 清单 / 纪念日。
 * 用法：node tools/seed.js
 */

const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
let cookie = '';

async function call(route, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + route, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  if (setCookie.length) cookie = setCookie[0].split(';')[0];
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${route} -> ${res.status} ${JSON.stringify(data)}`);
  return data;
}

async function main() {
  const created = await call('/api/auth/register', {
    method: 'POST',
    body: {
      username: 'xiaoman',
      password: 'love520',
      nickname: '小满',
      spaceName: '小满与阿柚的秘密基地',
      startDate: '2023-05-20'
    }
  });
  console.log('space', created.space.inviteCode);

  // 阿柚通过邀请码加入
  const joined = await call('/api/auth/register', {
    method: 'POST',
    body: {
      username: 'ayou',
      password: 'love520',
      nickname: '阿柚',
      inviteCode: created.space.inviteCode
    }
  });
  console.log('joined', joined.user.nickname);

  // 切回小满
  await call('/api/auth/login', {
    method: 'POST',
    body: { username: 'xiaoman', password: 'love520' }
  });

  const todos = [
    '一起去看一次海',
    '学会做对方最爱吃的那道菜',
    '一起去迪士尼看一次烟花',
    '养一只胖胖的橘猫',
    '拍一组胶片感的情侣写真',
    '一起跨年，看新年的第一场日出',
    '给对方写一封手写信'
  ];
  const done = new Set(['一起去看一次海', '一起跨年，看新年的第一场日出']);
  for (const content of todos) {
    const { todo } = await call('/api/todos', { method: 'POST', body: { content } });
    if (done.has(content)) await call(`/api/todos/${todo.id}`, { method: 'PATCH', body: { done: true } });
  }

  const dates = [
    { title: '我们的纪念日', date: '2023-05-20', emoji: '💗', repeat: true },
    { title: '小满的生日', date: '2000-06-02', emoji: '🎂', repeat: true },
    { title: '阿柚的生日', date: '1999-10-24', emoji: '🎂', repeat: true },
    { title: '第一次一起旅行', date: '2024-08-12', emoji: '✈️', repeat: false },
    { title: '一起跨年', date: '2026-12-31', emoji: '🎉', repeat: true }
  ];
  for (const item of dates) await call('/api/dates', { method: 'POST', body: item });

  const notes = [
    { mood: '🥰', content: '今天路过那家奶茶店，想起你第一次给我买错口味的样子，一个人笑了一路。' },
    { mood: '😴', content: '晚安，明天也要好好吃饭，不许再熬夜改方案了。' }
  ];
  for (const item of notes) await call('/api/notes', { method: 'POST', body: item });

  // 换成阿柚，让留言变成两个人的对话
  await call('/api/auth/login', {
    method: 'POST',
    body: { username: 'ayou', password: 'love520' }
  });
  const partnerNotes = [
    { mood: '😊', content: '下班路上看到很好看的晚霞，拍下来了，但好像没有你在旁边，就没有那么好看。' },
    { mood: '🥰', content: '冰箱里给你留了杨枝甘露，记得喝，别又放到过期。' }
  ];
  for (const item of partnerNotes) await call('/api/notes', { method: 'POST', body: item });

  await call('/api/auth/login', {
    method: 'POST',
    body: { username: 'xiaoman', password: 'love520' }
  });

  const photos = [
    { file: 'photo1.jpg', caption: '第一次一起看海，风好大，你笑得好好看', takenOn: '2026-09-18' },
    { file: 'photo2.jpg', caption: '夏天的晚风和身边的人', takenOn: '2026-08-02' },
    { file: 'photo3.jpg', caption: '一起做的第一顿饭，卖相一般但很好吃', takenOn: '2026-06-21' },
    { file: 'photo4.jpg', caption: '平安夜的街角，哈气都是甜的', takenOn: '2025-12-24' },
    { file: 'photo5.jpg', caption: '和你在山顶等了一场日落', takenOn: '2025-10-05' },
    { file: 'photo6.jpg', caption: '在一起两周年，还是想一直牵着你', takenOn: '2025-05-20' }
  ];
  for (const photo of photos) {
    const file = path.join(__dirname, 'seed-images', photo.file);
    const base64 = fs.readFileSync(file).toString('base64');
    await call('/api/photos', {
      method: 'POST',
      body: { image: `data:image/jpeg;base64,${base64}`, caption: photo.caption, takenOn: photo.takenOn }
    });
  }

  const home = await call('/api/home');
  console.log('seeded:', JSON.stringify(home.stats));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
