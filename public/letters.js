(function () {
  const $ = (id) => document.getElementById(id);
  const STYLE_NAMES = { paper: '粉色情书', minimal: '奶油笺（简约）', night: '夜空烫金', rose: '玫瑰情书', cream2: '奶油陶土', starry: '星夜密语', peach: '蜜桃甜心', strawberry: '草莓牛奶', bunny: '小兔信使' };
  let style = 'paper';
  let letters = [];
  let loggedIn = false;

  function msg(text, isError) {
    const el = $('msg');
    el.textContent = text || '';
    el.classList.toggle('err', !!isError);
  }

  function bjTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const s = new Date(d.getTime() + 8 * 3600 * 1000).toISOString();
    return s.slice(0, 16).replace('T', ' ').replace(/-/g, '.');
  }

  function picker() {
    $('styles').addEventListener('click', (e) => {
      const btn = e.target.closest('.style');
      if (!btn) return;
      style = btn.dataset.style;
      [...$('styles').children].forEach((b) => b.classList.toggle('on', b === btn));
    });
    $('styles').firstElementChild.classList.add('on');
  }

  function render() {
    const list = $('list');
    list.innerHTML = '';
    $('empty').hidden = letters.length > 0;
    for (const item of letters) {
      const li = document.createElement('li');
      li.className = 'item';
      const read = item.openedAt
        ? `<span class="badge read">已读 ${item.openedCount} 次</span>`
        : '<span class="badge">未读</span>';
      li.innerHTML = `
        <div class="row">
          <b>${escapeHtml(item.title)}</b>
          <span class="meta">${STYLE_NAMES[item.style] || item.style} · ${bjTime(item.createdAt)} · ${read}</span>
        </div>
        <div class="link"><input readonly value="${escapeHtml(item.url)}"><button data-copy>复制</button></div>
        <div class="tools"><button data-open>打开</button><button class="del" data-del>删除</button></div>`;
      li.querySelector('[data-copy]').addEventListener('click', () => copy(item.url));
      li.querySelector('[data-open]').addEventListener('click', () => window.open(item.url, '_blank', 'noopener'));
      li.querySelector('[data-del]').addEventListener('click', () => remove(item));
      list.appendChild(li);
    }
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      msg('链接已复制，直接发给 TA 就行');
    } catch {
      msg('复制失败，手动选中链接复制吧', true);
    }
  }

  async function load() {
    const res = await fetch('/api/letters', { headers: { Accept: 'application/json' } });
    if (res.status === 401) {
      loggedIn = false;
      $('empty').textContent = '需要先登录：回首页登录后再来。';
      $('empty').hidden = false;
      $('create').disabled = true;
      msg('未登录，无法写信', true);
      return;
    }
    const data = await res.json().catch(() => ({ letters: [] }));
    loggedIn = true;
    letters = data.letters || [];
    render();
  }

  async function create() {
    if (!loggedIn) return msg('请先登录', true);
    const payload = {
      style,
      toName: $('toName').value.trim(),
      title: $('title').value.trim(),
      body: $('body').value.trim(),
      sign: $('sign').value.trim()
    };
    if (!payload.title) return msg('先写个标题吧', true);
    if (!payload.body) return msg('信里还没有内容', true);
    $('create').disabled = true;
    try {
      const res = await fetch('/api/letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '创建失败');
      letters.unshift({
        id: data.id, code: data.code, url: data.url, style, title: payload.title,
        toName: payload.toName, sign: payload.sign, openedAt: '', openedCount: 0,
        createdAt: new Date().toISOString()
      });
      render();
      await copy(data.url);
      $('body').value = '';
      $('title').value = '';
      msg('信封已生成，链接已复制');
    } catch (err) {
      msg(err.message || '创建失败', true);
    } finally {
      $('create').disabled = false;
    }
  }

  async function remove(item) {
    if (!confirm('收回这封信？链接会立刻失效。')) return;
    const res = await fetch('/api/letters/' + item.id, { method: 'DELETE' });
    if (!res.ok) return msg('删除失败', true);
    letters = letters.filter((x) => x.id !== item.id);
    render();
    msg('已收回');
  }

  picker();
  $('create').addEventListener('click', create);
  load().catch(() => msg('加载失败，刷新试试', true));
})();
