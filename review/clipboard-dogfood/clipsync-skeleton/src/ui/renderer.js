'use strict';
const $ = (id) => document.getElementById(id);
const api = window.clipsync;

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  kids.forEach((k) => n.append(k));
  return n;
}

function time(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function render(s) {
  $('who').textContent = s.signedIn ? (s.email || '') : '';
  $('err').textContent = s.error || '';
  const main = $('main'); main.replaceChildren();
  const foot = $('foot'); foot.replaceChildren();

  if (!s.signedIn) {
    main.append(el('p', { textContent: '같은 구글 계정으로 로그인한 맥·윈도우끼리 최근 복사한 내용을 나눠요.' }));
    const b = el('button', { className: 'primary', textContent: '구글로 로그인' });
    b.disabled = !s.hasClient;
    b.onclick = () => api.signIn();
    main.append(b);
    if (!s.hasClient) main.append(el('p', { className: 'empty', textContent: 'config.local.json 이 필요해요 (docs/google-setup.md).' }));
    return;
  }

  if (!s.recent.length) main.append(el('p', { className: 'empty', textContent: '아직 공유된 클립이 없어요. 아무거나 복사해 보세요.' }));
  const ul = el('ul');
  for (const c of s.recent) {
    const body = c.kind === 'image'
      ? el('div', { textContent: `이미지 (${Math.round(c.size / 1024)} KB)` })
      : el('div', { className: 'text', textContent: c.preview || '(텍스트)' });
    const li = el('li', { title: '눌러서 복사' }, body, el('div', { className: 'meta', textContent: `${time(c.createdTime)} · ${c.fromHere ? '이 기기' : '다른 기기'}` }));
    li.onclick = () => api.copyClip(c.id);
    ul.append(li);
  }
  main.append(ul);

  const pause = el('label', {}, el('input', { type: 'checkbox', checked: s.paused, onchange: (e) => api.setSetting('paused', e.target.checked) }), ' 일시정지');
  const auto = el('label', {}, el('input', { type: 'checkbox', checked: s.autoApply, onchange: (e) => api.setSetting('autoApply', e.target.checked) }), ' 받으면 바로 붙여넣기 준비');
  const login = el('label', {}, el('input', { type: 'checkbox', checked: s.openAtLogin, onchange: (e) => api.setSetting('openAtLogin', e.target.checked) }), ' 로그인 시 시작');
  const keep = el('select', { onchange: (e) => api.setSetting('keep', Number(e.target.value)) });
  for (const n of [3, 5, 10]) keep.append(el('option', { value: n, textContent: `${n}개`, selected: n === s.keep }));
  const out = el('button', { textContent: '로그아웃', onclick: () => api.signOut() });
  foot.append(pause, auto, login, el('span', {}, '보관 ', keep), out);
}

api.onState(render);
api.getState().then(render);
