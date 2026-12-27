'use strict';

/** 跨空间隔离回归：两个空间之间不能互读、互删、互改，上传文件也不能越权访问。
 *  自带隔离服务，直接运行：node tools/test-isolation.js
 */

const { startServer, request, cookieFrom, assert, imageDataUrl } = require('./test-utils');

const PORT = 4191;
const SITE_CODE = 'ISOLATE1';

(async () => {
  const server = await startServer({
    dataDir: 'data-test-isolation',
    port: PORT,
    env: { SITE_CREATE_CODE: SITE_CODE }
  });

  try {
    const a = await request(server.base, '/api/auth/register', {
      method: 'POST',
      body: {
        username: 'iso_alpha',
        password: 'love52000',
        nickname: '甲',
        spaceName: '甲的空间',
        startDate: '2026-01-01'
      }
    });
    assert(a.status === 201, `A 注册失败：${a.status} ${JSON.stringify(a.data)}`);
    const cookieA = cookieFrom(a);

    const admin = await request(server.base, '/api/admin/setup', {
      method: 'POST',
      cookie: cookieA,
      body: { password: 'adminpass1' }
    });
    assert(admin.status === 200, '后台密码设置失败');
    const adminCookie = cookieFrom(admin);

    const b = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.21' },
      body: {
        username: 'iso_beta',
        password: 'love52000',
        nickname: '乙',
        spaceName: '乙的空间',
        startDate: '2026-02-02',
        siteCode: SITE_CODE
      }
    });
    assert(b.status === 201, `B 注册失败：${b.status} ${JSON.stringify(b.data)}`);
    const cookieB = cookieFrom(b);
    assert(a.data.space.id !== b.data.space.id, '两个账号落到了同一个空间');

    const photo = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieA,
      body: { image: imageDataUrl(), caption: '只给甲看', takenOn: '2026-10-01' }
    });
    assert(photo.status === 201, 'A 上传照片失败');
    const photoUrl = photo.data.photo.url;
    const photoId = photo.data.photo.id;

    const note = await request(server.base, '/api/notes', {
      method: 'POST',
      cookie: cookieA,
      body: { content: '甲的悄悄话', mood: '🥰' }
    });
    assert(note.status === 201, 'A 发留言失败');

    const todo = await request(server.base, '/api/todos', {
      method: 'POST',
      cookie: cookieA,
      body: { content: '甲和乙一起做的事' }
    });
    assert(todo.status === 201, 'A 添加清单失败');

    const date = await request(server.base, '/api/dates', {
      method: 'POST',
      cookie: cookieA,
      body: { title: '甲的纪念日', date: '2026-12-24', emoji: '🎄' }
    });
    assert(date.status === 201, 'A 添加纪念日失败');

    const welcome = await request(server.base, '/api/welcome-page', {
      method: 'POST',
      cookie: cookieA,
      body: { to: '乙', from: '甲', title: '甲的专属页', message: 'A-ONLY-SECRET' }
    });
    assert(welcome.status === 200, 'A 保存专属页失败');

    const draft = await request(server.base, '/api/draft', {
      method: 'POST',
      cookie: cookieA,
      body: { content: 'A 的草稿', mood: '😊' }
    });
    assert(draft.status === 200, 'A 保存草稿失败');

    const bPhotos = await request(server.base, '/api/photos', { cookie: cookieB });
    assert(bPhotos.status === 200 && bPhotos.data.photos.length === 0, 'B 能读到 A 的照片列表');

    const bNotes = await request(server.base, '/api/notes', { cookie: cookieB });
    assert(bNotes.status === 200 && bNotes.data.notes.length === 0, 'B 能读到 A 的留言');

    const bTodos = await request(server.base, '/api/todos', { cookie: cookieB });
    assert(bTodos.status === 200 && bTodos.data.todos.length === 0, 'B 能读到 A 的清单');

    const bDates = await request(server.base, '/api/dates', { cookie: cookieB });
    assert(bDates.status === 200 && bDates.data.dates.length === 0, 'B 能读到 A 的纪念日');

    const bHome = await request(server.base, '/api/home', { cookie: cookieB });
    assert(bHome.status === 200, 'B 首页打不开');
    assert(bHome.data.stats.photos === 0 && bHome.data.stats.notes === 0, 'B 首页统计混入了 A 的内容');

    const bDraft = await request(server.base, '/api/draft', { cookie: cookieB });
    assert(bDraft.status === 200 && bDraft.data.draft === null, 'B 能读到 A 的草稿');

    const bWelcome = await request(server.base, '/api/welcome-page', { cookie: cookieB });
    assert(bWelcome.status === 200, 'B 专属页读取失败');
    assert(!JSON.stringify(bWelcome.data).includes('A-ONLY-SECRET'), 'B 能读到 A 的专属页内容');

    const crossDeletePhoto = await request(server.base, `/api/photos/${photoId}`, {
      method: 'DELETE',
      cookie: cookieB
    });
    assert(crossDeletePhoto.status === 404, 'B 可以删除 A 的照片');

    const crossDeleteNote = await request(server.base, `/api/notes/${note.data.note.id}`, {
      method: 'DELETE',
      cookie: cookieB
    });
    assert(crossDeleteNote.status === 404, 'B 可以删除 A 的留言');

    const crossTodo = await request(server.base, `/api/todos/${todo.data.todo.id}`, {
      method: 'PATCH',
      cookie: cookieB,
      body: { done: true }
    });
    assert(crossTodo.status === 404, 'B 可以修改 A 的清单');

    const crossDeleteTodo = await request(server.base, `/api/todos/${todo.data.todo.id}`, {
      method: 'DELETE',
      cookie: cookieB
    });
    assert(crossDeleteTodo.status === 404, 'B 可以删除 A 的清单');

    const crossDate = await request(server.base, `/api/dates/${date.data.date.id}`, {
      method: 'PATCH',
      cookie: cookieB,
      body: { title: '被改了' }
    });
    assert(crossDate.status === 404, 'B 可以修改 A 的纪念日');

    const crossDeleteDate = await request(server.base, `/api/dates/${date.data.date.id}`, {
      method: 'DELETE',
      cookie: cookieB
    });
    assert(crossDeleteDate.status === 404, 'B 可以删除 A 的纪念日');

    const crossAdmin = await request(server.base, '/api/admin/users', { cookie: cookieB });
    assert(crossAdmin.status === 401, '普通用户能访问后台用户列表');

    const guestFile = await fetch(server.base + photoUrl);
    assert(guestFile.status === 401, `未登录用户能读取上传文件：${guestFile.status}`);

    const bFile = await fetch(server.base + photoUrl, { headers: { cookie: cookieB } });
    assert(bFile.status === 404, `B 能读取 A 的上传文件：${bFile.status}`);

    const aFile = await fetch(server.base + photoUrl, { headers: { cookie: cookieA } });
    assert(aFile.status === 200, 'A 读不到自己的上传文件');
    const bytes = Buffer.from(await aFile.arrayBuffer());
    assert(bytes.length > 0 && bytes[0] === 0x89 && bytes[1] === 0x50, '上传文件内容不正确');

    const aPhotos = await request(server.base, '/api/photos', { cookie: cookieA });
    const aNotes = await request(server.base, '/api/notes', { cookie: cookieA });
    const aTodos = await request(server.base, '/api/todos', { cookie: cookieA });
    const aDates = await request(server.base, '/api/dates', { cookie: cookieA });
    assert(aPhotos.data.photos.length === 1, 'A 的照片被跨空间操作影响');
    assert(aNotes.data.notes.length === 1, 'A 的留言被跨空间操作影响');
    assert(aTodos.data.todos.length === 1, 'A 的清单被跨空间操作影响');
    assert(aDates.data.dates.length === 1, 'A 的纪念日被跨空间操作影响');

    const adminView = await request(server.base, '/api/admin/users', { cookie: adminCookie });
    assert(adminView.status === 200 && adminView.data.spaces.length === 2, '后台空间列表不完整');

    console.log('隔离测试通过：照片/留言/清单/纪念日/草稿/专属页/上传文件均不可跨空间访问');
  } finally {
    await server.stop();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
