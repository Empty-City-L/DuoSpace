'use strict';

/* 专属启动页 */

const $ = (selector) => document.querySelector(selector);
const state = { ready: false, invite: '' };

const slug = location.pathname.split('/').filter(Boolean).pop() || '';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function showError() {
  $('#envelope-wrap').hidden = true;
  $('#letter').hidden = true;
  $('#error').hidden = false;
  document.title = '这封信不见了';
}

function fill(data) {
  $('#env-to').textContent = data.to;
  $('#env-from').textContent = data.from;
  $('#to').textContent = data.to;
  $('#from').textContent = data.from;
  $('#title').textContent = data.title;
  $('#message').textContent = data.message;
  $('#days').textContent = data.days;
  $('#code').textContent = data.inviteCode || '······';
  $('#enter').href = data.inviteCode
    ? `/#/join?code=${encodeURIComponent(data.inviteCode)}`
    : '/';

  document.title = `${data.title} · ${data.to}`;
  $('#tap').textContent = `点一下，拆开给 ${data.to} 的信`;
  $('#envelope').setAttribute('aria-label', `打开写给${data.to}的信`);

  state.ready = true;
  state.invite = data.inviteCode || '';
}

async function load() {
  try {
    const response = await fetch(`/api/welcome?code=${encodeURIComponent(slug)}`, {
      cache: 'no-store'
    });
    if (!response.ok) throw new Error('not found');
    fill(await response.json());
  } catch {
    showError();
  }
}

function openLetter() {
  if (!state.ready) return;
  const wrap = $('#envelope-wrap');
  if (wrap.classList.contains('opening') || wrap.hidden) return;
  wrap.classList.add('opening');

  window.setTimeout(() => {
    wrap.hidden = true;
    const letter = $('#letter');
    letter.hidden = false;
    requestAnimationFrame(() => letter.classList.add('show'));
    const title = $('#title');
    title.setAttribute('tabindex', '-1');
    title.focus({ preventScroll: true });
  }, reduced ? 0 : 720);
}

async function copyCode() {
  const text = state.invite || $('#code').textContent;
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    try {
      document.execCommand('copy');
    } catch {
      /* ignore */
    }
    input.remove();
  }

  const button = $('#copy');
  const original = button.textContent;
  button.textContent = '已复制';
  button.classList.add('done');
  window.setTimeout(() => {
    button.textContent = original;
    button.classList.remove('done');
  }, 1800);
}

$('#envelope').addEventListener('click', openLetter);

$('#envelope').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openLetter();
  }
});

$('#copy').addEventListener('click', copyCode);

load();
