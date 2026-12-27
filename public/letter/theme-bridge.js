// 把线上这封信的内容填进主题信封（这套 HTML 原本是写死文案的单文件）
(function () {
  const code = new URLSearchParams(location.search).get('c') || '';
  const codeTheme = (location.pathname.match(/\/letter\/themes\/([a-z0-9]+)\.html/) || [])[1] || '';
  if (!code) return;

  const pad = (n) => String(n).padStart(2, '0');
  const dateText = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  };

  fetch('/api/letter?code=' + encodeURIComponent(code))
    .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
    .then(({ ok, data }) => {
      if (!ok) return;
      const article = document.querySelector('article.paper');
      if (!article) return;

      const title = data.title || '';
      const lines = String(data.body || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);
      const toName = data.toName || '';
      const sign = data.sign || '';
      const date = dateText(data.createdAt);
      const fromName = (data.sender && (data.sender.nickname || data.sender.username)) || '';

      const h2 = article.querySelector('h2');
      if (h2 && title) h2.textContent = title;

      const pDate = article.querySelector('.p-date');
      if (pDate && date) pDate.textContent = date;

      const salut = article.querySelector('.salut, .lp-dear');
      if (salut && toName) salut.textContent = '亲爱的' + toName + '：';

      // 清掉原来的示例段落，保留称呼 / 日期 / 分隔线 / 落款
      const keep = new Set();
      article.querySelectorAll('p').forEach((p) => {
        if (p.matches('.salut, .p-date, .p-div')) keep.add(p);
        if (p.closest('.sign')) keep.add(p);
      });
      article.querySelectorAll('p').forEach((p) => {
        if (!keep.has(p)) p.remove();
      });

      const anchor = article.querySelector('.sign') || article.querySelector('.btns');
      if (anchor && anchor.parentNode) {
        const frag = document.createDocumentFragment();
        lines.forEach((line) => {
          const p = document.createElement('p');
          p.textContent = line;
          frag.appendChild(p);
        });
        anchor.parentNode.insertBefore(frag, anchor);
        if (!salut && toName) {
          const greet = document.createElement('p');
          greet.className = 'salut';
          greet.textContent = '亲爱的' + toName + '：';
          anchor.parentNode.insertBefore(greet, frag.firstChild);
        }
      }

      const signName = article.querySelector('.sign-name');
      if (signName && sign) signName.textContent = sign;
      const signDate = article.querySelector('.sign-date');
      if (signDate && date) signDate.textContent = date;

      const front = document.querySelector('.front-note');
      if (front && toName) {
        front.textContent = '寄给：' + toName;
        const noteColor = { rose: 'rgba(255,255,255,.92)', cream2: '#7a5a38', starry: 'rgba(230,205,150,.95)', peach: '#8a4a2a', strawberry: '#a13a5b', bunny: '#c1547a' };
        if (noteColor[codeTheme]) front.style.color = noteColor[codeTheme];
      }

      const dear = document.querySelector('.lp-dear');
      if (dear) dear.textContent = toName ? '致 ' + toName + '：' : (title || dear.textContent);

      document.title = title || document.title || (fromName ? fromName + ' 的一封信' : '一封信');
    })
    .catch(() => {});
})();
