'use strict';

/** 相册分组回归：默认相册、上传时新建相册、纪念日虚拟相册、跨空间隔离。
 *  自带隔离服务，直接运行：node tools/test-albums.js
 */

const { startServer, request, cookieFrom, assert, imageDataUrl } = require('./test-utils');

const PORT = 4194;
const SITE_CODE = 'ALBUM123';

function registerBody(username, extra = {}) {
  return {
    username,
    password: 'love52000',
    nickname: username,
    spaceName: `${username} 的空间`,
    startDate: '2026-01-01',
    ...extra
  };
}

(async () => {
  const server = await startServer({
    dataDir: 'data-test-albums',
    port: PORT,
    env: { SITE_CREATE_CODE: SITE_CODE }
  });

  try {
    const a = await request(server.base, '/api/auth/register', {
      method: 'POST',
      body: registerBody('album_alpha')
    });
    assert(a.status === 201, 'A 注册失败');
    const cookieA = cookieFrom(a);

    const unauthenticated = await request(server.base, '/api/albums');
    assert(unauthenticated.status === 401, '未登录能读取相册列表');

    const initial = await request(server.base, '/api/albums', { cookie: cookieA });
    assert(initial.status === 200, '默认相册读取失败');
    const dates = initial.data.albums.find((album) => album.kind === 'dates');
    const daily = initial.data.albums.find((album) => album.kind === 'daily');
    assert(dates && daily, '没有自动创建「纪念日 / 日常」相册');
    assert(dates.name === '纪念日' && daily.name === '日常', '默认相册名称不对');
    assert(initial.data.albums[0].kind === 'dates', '「纪念日」相册没有排在最前');

    const first = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieA,
      body: { image: imageDataUrl(), caption: '默认相册', takenOn: '2026-10-01' }
    });
    assert(first.status === 201, `默认相册上传失败：${first.status} ${JSON.stringify(first.data)}`);
    assert(first.data.photo.albumId === daily.id, '没有指定相册时没有进入「日常」');

    const travel = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieA,
      body: { image: imageDataUrl(1024), caption: '旅行 1', takenOn: '2026-10-02', albumName: '旅行' }
    });
    assert(travel.status === 201, `新建相册上传失败：${travel.status} ${JSON.stringify(travel.data)}`);
    const travelAlbumId = travel.data.photo.albumId;
    assert(travelAlbumId && travelAlbumId !== daily.id, '新建相册没有生效');

    const travelAgain = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieA,
      body: { image: imageDataUrl(1200), caption: '旅行 2', takenOn: '2026-10-03', albumId: travelAlbumId }
    });
    assert(travelAgain.status === 201, '指定已有相册上传失败');
    assert(travelAgain.data.photo.albumId === travelAlbumId, '照片没有进入指定相册');

    const sameName = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieA,
      body: { image: imageDataUrl(1300), caption: '旅行 3', takenOn: '2026-10-04', albumName: '旅行' }
    });
    assert(sameName.status === 201 && sameName.data.photo.albumId === travelAlbumId, '同名相册没有复用');

    const date = await request(server.base, '/api/dates', {
      method: 'POST',
      cookie: cookieA,
      body: {
        title: '第一次看海',
        date: '2026-09-09',
        emoji: '🌊',
        image: imageDataUrl(2048)
      }
    });
    assert(date.status === 201, '纪念日配图失败');

    const gallery = await request(server.base, '/api/photos', { cookie: cookieA });
    assert(gallery.status === 200, '相册列表读取失败');
    assert(gallery.data.photos.length === 5, '相册没有合并纪念日照片');
    const virtualDate = gallery.data.photos.find((photo) => photo.source === 'date');
    assert(virtualDate && virtualDate.albumId === dates.id, '纪念日照片没有进入「纪念日」相册');
    assert(virtualDate.caption === '第一次看海', '纪念日照片标题不对');
    const travelSummary = gallery.data.albums.find((album) => album.id === travelAlbumId);
    assert(travelSummary && travelSummary.count === 3, '自定义相册数量不对');
    assert(gallery.data.albums.find((album) => album.id === dates.id).count === 1, '纪念日相册数量不对');
    assert(gallery.data.albums.find((album) => album.id === daily.id).count === 1, '日常相册数量不对');

    const b = await request(server.base, '/api/auth/register', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.41' },
      body: registerBody('album_beta', { siteCode: SITE_CODE })
    });
    assert(b.status === 201, 'B 注册失败');
    const cookieB = cookieFrom(b);

    const bAlbums = await request(server.base, '/api/albums', { cookie: cookieB });
    assert(bAlbums.status === 200, 'B 相册读取失败');
    assert(bAlbums.data.albums.length === 2, 'B 看到了别人的相册');
    assert(!bAlbums.data.albums.some((album) => album.id === travelAlbumId), 'B 能读到 A 的自定义相册');

    const crossAlbum = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieB,
      body: { image: imageDataUrl(), caption: '越权', albumId: travelAlbumId }
    });
    assert(crossAlbum.status === 400, 'B 能往 A 的相册上传照片');

    const reservedName = await request(server.base, '/api/photos', {
      method: 'POST',
      cookie: cookieB,
      body: { image: imageDataUrl(), caption: '纪念日', albumName: '纪念日' }
    });
    assert(reservedName.status === 400, '手动往「纪念日」相册上传没有被拒绝');

    const deletePhoto = await request(server.base, `/api/photos/${first.data.photo.id}`, {
      method: 'DELETE',
      cookie: cookieA
    });
    assert(deletePhoto.status === 200, '删除照片失败');
    const afterDelete = await request(server.base, '/api/albums', { cookie: cookieA });
    const dailyAfter = afterDelete.data.albums.find((album) => album.id === daily.id);
    assert(dailyAfter.count === 0, '删除照片后相册数量没有回落');

    const deleteDate = await request(server.base, `/api/dates/${date.data.date.id}`, {
      method: 'DELETE',
      cookie: cookieA
    });
    assert(deleteDate.status === 200, '删除纪念日失败');
    const finalGallery = await request(server.base, '/api/photos', { cookie: cookieA });
    assert(!finalGallery.data.photos.some((photo) => photo.source === 'date'), '删除纪念日后虚拟照片还在');
    assert(finalGallery.data.albums.find((album) => album.id === dates.id).count === 0, '删除纪念日后相册数量不对');

    console.log('相册测试通过：默认日常/纪念日、上传新建相册、纪念日聚合、跨空间隔离');
  } finally {
    await server.stop();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
