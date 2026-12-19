/* Общий модуль: пользователь, который открыл Mini App через Telegram. */
(function () {
  'use strict';
  var tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { try { tg.ready(); tg.expand(); } catch (e) {} }

  function parse(value) { try { return JSON.parse(value); } catch (e) { return null; } }
  function fromInitData(raw) {
    if (!raw) return null;
    try {
      var value = new URLSearchParams(raw).get('user');
      return value ? parse(value) : null;
    } catch (e) { return null; }
  }
  function fromHash() {
    try {
      return fromInitData(new URLSearchParams(location.hash.replace(/^#/, '')).get('tgWebAppData'));
    } catch (e) { return null; }
  }
  function fromTelegramStorage() {
    try {
      var params = parse(sessionStorage.getItem('__telegram__initParams'));
      return params && params.tgWebAppData ? fromInitData(params.tgWebAppData) : null;
    } catch (e) { return null; }
  }
  function fromQuery() {
    try {
      var query = new URLSearchParams(location.search);
      var username = (query.get('u') || '').replace(/^@/, '');
      var firstName = query.get('n') || '';
      return username || firstName ? {username: username, first_name: firstName} : null;
    } catch (e) { return null; }
  }
  function fromStorage() {
    try { return parse(sessionStorage.getItem('tg-user')); } catch (e) { return null; }
  }

  var cached = null;
  function load() {
    var sources = [
      tg && tg.initDataUnsafe && tg.initDataUnsafe.user,
      fromInitData(tg && tg.initData),
      fromHash(),
      fromTelegramStorage(),
      fromQuery(),
      fromStorage()
    ];
    var user = {};
    sources.forEach(function (source) {
      if (!source) return;
      ['id', 'username', 'first_name', 'last_name', 'photo_url'].forEach(function (key) {
        if (!user[key] && source[key]) user[key] = source[key];
      });
    });
    if (user.username || user.first_name || user.photo_url) {
      try { sessionStorage.setItem('tg-user', JSON.stringify(user)); } catch (e) {}
    }
    return user;
  }
  function get() {
    if (!cached || (!cached.username && !cached.first_name)) cached = load();
    var user = cached || {};
    return {
      id: user.id || null,
      username: user.username || '',
      fullName: [user.first_name, user.last_name].filter(Boolean).join(' '),
      display: user.username ? '@' + user.username : (user.first_name || 'Telegram'),
      photoUrl: user.photo_url || '',
      fallbackPhotoUrl: user.username ? 'https://t.me/i/userpic/320/' + encodeURIComponent(user.username) + '.jpg' : ''
    };
  }
  var defaultSvg = '<svg class="telegram-profile-default-avatar" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40"/><circle class="avatar-cutout" cx="40" cy="29" r="12"/><path class="avatar-cutout" d="M12 70c2-17 13-26 28-26s26 9 28 26v3H12z"/></svg>';
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];
    });
  }
  function imageFailed(image) {
    var user = get();
    if (image.getAttribute('data-step') === '0' && user.fallbackPhotoUrl) {
      image.setAttribute('data-step', '1');
      image.src = user.fallbackPhotoUrl;
      return;
    }
    var box = document.createElement('span');
    box.innerHTML = defaultSvg;
    image.replaceWith(box.firstChild);
  }
  function avatarHtml() {
    var user = get();
    var source = user.photoUrl || user.fallbackPhotoUrl;
    if (!source) return defaultSvg;
    return '<img src="' + escapeHtml(source) + '" alt="" referrerpolicy="no-referrer" data-step="' + (user.photoUrl ? '0' : '1') + '" onerror="TgUser.imgFail(this)">';
  }
  window.TgUser = {get: get, avatarHtml: avatarHtml, imgFail: imageFailed, reload: function () { cached = null; return get(); }};
})();
