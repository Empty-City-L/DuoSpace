(function () {
  const params = new URLSearchParams(location.search);
  const match = location.pathname.match(/^\/l\/([A-Za-z0-9_-]+)\/?$/);
  const code = (match ? match[1] : params.get('c') || '').trim();
  const $ = (id) => document.getElementById(id);

  function showError(text) {
    $('loading').hidden = true;
    $('stage').hidden = true;
    $('hint').hidden = true;
    const box = $('error');
    box.hidden = false;
    box.textContent = text;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function paragraphs(text) {
    return text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => '<p>' + esc(line) + '</p>')
      .join('');
  }

  const THEMES = ['rose', 'cream2', 'starry', 'peach', 'strawberry', 'bunny'];

  function apply(data) {
    if (THEMES.includes(data.style)) {
      location.replace('/letter/themes/' + data.style + '.html?c=' + encodeURIComponent(code));
      return;
    }
    const style = ['paper', 'minimal', 'night'].includes(data.style) ? data.style : 'paper';
    document.body.dataset.style = style;
    $('theme').href = '/letter/' + style + '.css';

    const date = (data.createdAt || '').slice(0, 10).replace(/-/g, '.');
    $('letterBody').innerHTML =
      '<h2>' + esc(data.title) + '</h2>' +
      paragraphs(data.body) +
      (data.sign ? '<div class="sign">' + esc(data.sign) + '</div>' : '') +
      (date ? '<div class="date">' + esc(date) + '</div>' : '');

    $('toName').textContent = data.toName || (data.sender && data.sender.nickname) || '';
    $('addr').style.display = data.toName || data.sender ? '' : 'none';
    $('fromName').textContent = (data.sender && (data.sender.nickname || data.sender.username)) || '';
    $('seal').innerHTML = '<span>' + (style === 'minimal' ? '✉' : style === 'night' ? '启封' : '♥') + '</span>';

    $('loading').hidden = true;
    $('stage').hidden = false;
    $('hint').hidden = false;
  }

  const stage = $('stage');
  const toggle = () => {
    stage.classList.toggle('open');
    document.body.classList.toggle('open');
    $('close').hidden = !stage.classList.contains('open') || document.body.dataset.style === 'minimal';
  };

  $('env').addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  $('close').addEventListener('click', () => {
    stage.classList.remove('open');
    document.body.classList.remove('open');
    $('close').hidden = true;
  });

  if (!code) return showError('链接不完整');
  fetch('/api/letter?code=' + encodeURIComponent(code), { headers: { Accept: 'application/json' } })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '这封信不存在或已被收回');
      return data;
    })
    .then(apply)
    .catch((err) => showError(err.message || '加载失败'));
})();
