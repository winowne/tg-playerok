(function () {
  'use strict';

  var navLabels = ['Поиск', 'Продать', 'Чаты', 'Профиль'];
  var bound = new WeakSet();
  var observer;

  function keepBottomNavigationAbove() {
    var item = Array.prototype.find.call(document.querySelectorAll('a,button,[role="button"]'), function (element) {
      return ['Поиск', 'Продать', 'Чаты', 'Профиль'].indexOf((element.textContent || '').trim()) !== -1;
    });
    if (!item) return;
    var current = item;
    while (current && current !== document.body) {
      if (getComputedStyle(current).position === 'fixed') {
        current.classList.add('mini-owned-bottom-nav');
        current.style.setProperty('z-index', '3000', 'important');
        current.style.setProperty('pointer-events', 'auto', 'important');
        return;
      }
      current = current.parentElement;
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];
    });
  }

  function telegramUser(webApp) {
    var user = webApp && webApp.initDataUnsafe && webApp.initDataUnsafe.user;
    if (user && (user.username || user.first_name || user.photo_url)) return user;
    var raw = webApp && webApp.initData;
    if (raw) {
      try {
        var encoded = new URLSearchParams(raw).get('user');
        if (encoded) return JSON.parse(encoded);
      } catch (error) { /* Telegram data may be unavailable outside Telegram. */ }
    }
    return {};
  }

  function showScreen(kind, title, body) {
    var screen = document.querySelector('.mini-owned-screen');
    if (!screen) {
      screen = document.createElement('section');
      screen.className = 'mini-owned-screen';
      document.body.appendChild(screen);
    }
    screen.dataset.kind = kind;
    screen.innerHTML = '<header class="mini-owned-head"><h1>' + title + '</h1></header>' + body;
    screen.classList.add('is-open');
    keepBottomNavigationAbove();
    return screen;
  }

  function closeOwnedScreens() {
    document.querySelectorAll('.mini-owned-screen.is-open, .telegram-profile-screen.is-open').forEach(function (screen) {
      screen.classList.remove('is-open');
    });
  }

  function openSearch() {
    var screen = showScreen('search', 'Поиск', '<div class="mini-owned-card"><form class="mini-search-form"><label>Что ищем?<input class="mini-owned-input" type="search" name="query" required placeholder="Название товара или игры"></label><button class="mini-owned-submit" type="submit">Найти</button></form><p class="mini-owned-hint"></p></div><div class="mini-owned-results">Введите запрос и нажмите «Найти».</div>');
    var form = screen.querySelector('.mini-search-form');
    var input = form.querySelector('input');
    form.onsubmit = function (event) {
      event.preventDefault();
      var query = input.value.trim();
      if (!query) return;
      screen.querySelector('.mini-owned-results').textContent = 'По запросу «' + query + '» откройте каталог Playerok для просмотра товаров.';
    };
    input.focus();
  }

  function openSell() {
    showScreen('sell', 'Продать', '<div class="mini-owned-card"><p>Оставьте заявку на размещение товара. Она придёт администратору в Telegram.</p><form class="mini-sell-form"><label>Что продаёте?<input name="title" class="mini-owned-input" maxlength="160" required placeholder="Например, игровой аккаунт"></label><label>Описание<textarea name="description" class="mini-owned-input" maxlength="2000" rows="4" placeholder="Подробности, условия и цена"></textarea></label><button class="mini-owned-submit" type="submit">Отправить заявку</button></form><p class="mini-owned-hint"></p></div>');
    var form = document.querySelector('.mini-sell-form');
    form.onsubmit = function (event) {
      event.preventDefault();
      var data = new FormData(form);
      var tg = window.Telegram && window.Telegram.WebApp;
      var payload = {type:'sell_request',title:String(data.get('title')||'').trim(),description:String(data.get('description')||'').trim()};
      if (!payload.title) return;
      if (tg && tg.sendData) {
        tg.sendData(JSON.stringify(payload));
        form.querySelector('button').disabled = true;
        form.parentElement.querySelector('.mini-owned-hint').textContent = 'Заявка отправлена администратору.';
      } else {
        form.parentElement.querySelector('.mini-owned-hint').textContent = 'Откройте Mini App через Telegram, чтобы отправить заявку.';
      }
    };
  }

  function openChats() {
    var screen = showScreen('chats', 'Чаты', '<div class="mini-chat-layout"><aside class="mini-chat-list"><button class="mini-chat-row" type="button" data-dialog="support"><span class="mini-chat-avatar mini-chat-support-avatar">👨🏻‍💻</span><span class="mini-chat-row-copy"><b>Поддержка <span class="mini-chat-verified">✓</span></b><small>Задать вопрос</small></span><span class="mini-chat-online"></span></button><button class="mini-chat-row" type="button" data-dialog="notifications"><span class="mini-chat-avatar mini-chat-avatar-notice">🎁</span><span class="mini-chat-row-copy"><span class="mini-chat-row-title"><b>Уведомления <span class="mini-chat-verified">✓</span></b><time>Вчера 21:50</time></span><small>Добро пожаловать на Playerok! Теперь вы можете...</small></span><span class="mini-chat-unread">1</span></button></aside><section class="mini-chat-conversation"><div class="mini-chat-placeholder"><span>💬</span><p>Выберите диалог для переписки</p></div><div class="mini-chat-thread" hidden><header class="mini-chat-thread-head"><span class="mini-chat-avatar">💬</span><b>Поддержка <span class="mini-chat-verified">✓</span></b></header><div class="mini-chat-thread-body"><p>Здравствуйте! Напишите вопрос — мы передадим его администратору.</p><button class="mini-chat-write" type="button">Написать сообщение</button></div></div></section></div>');
    screen.querySelectorAll('[data-dialog]').forEach(function (row) {
      row.onclick = function () {
        screen.querySelector('.mini-chat-layout').classList.add('has-dialog');
        screen.querySelectorAll('.mini-chat-row').forEach(function (item) { item.classList.toggle('selected', item === row); });
        screen.querySelector('.mini-chat-placeholder').hidden = true;
        screen.querySelector('.mini-chat-thread').hidden = false;
      };
    });
    screen.querySelector('.mini-chat-write').onclick = function () {
      var supportButton = Array.prototype.find.call(document.querySelectorAll('button,a'), function (button) { return /написать в поддержку/i.test(button.textContent || ''); });
      if (supportButton) supportButton.click();
      else if (window.MiniSupportChat && window.MiniSupportChat.open) window.MiniSupportChat.open();
    };
  }

  function openProfile() {
    var existing = document.querySelector('.telegram-profile-screen');
    if (existing) { closeOwnedScreens(); existing.classList.add('is-open'); keepBottomNavigationAbove(); return; }
    var webApp = window.Telegram && window.Telegram.WebApp;
    var user = telegramUser(webApp);
    var username = user.username ? '@' + user.username : '';
    var display = username || user.first_name || 'Telegram';
    var avatar = user.photo_url ? '<img src="' + escapeHtml(user.photo_url) + '" alt="">' : '<svg class="telegram-profile-default-avatar" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40"/><circle class="avatar-cutout" cx="40" cy="29" r="12"/><path class="avatar-cutout" d="M12 70c2-17 13-26 28-26s26 9 28 26v3H12z"/></svg>';
    var profile = document.createElement('section');
    document.querySelectorAll('.mini-owned-screen.is-open').forEach(function (screen) { screen.classList.remove('is-open'); });
    profile.className = 'telegram-profile-screen is-open';
    profile.innerHTML = '<div class="telegram-profile-top"><button class="telegram-profile-menu" type="button" aria-label="Меню"><span></span><span></span><span></span></button><h1 class="telegram-profile-title">Профиль ' + escapeHtml(display) + '</h1></div><div class="telegram-profile-balance"><span class="telegram-profile-wallet" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M5 7.5A3.5 3.5 0 0 1 8.5 4H27a2 2 0 0 1 2 2v3H8.5A3.5 3.5 0 0 0 5 12.5z"/><path d="M4 11a3 3 0 0 1 3-3h20a2 2 0 0 1 2 2v15a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M20 15h9v7h-9a3.5 3.5 0 0 1 0-7"/><circle cx="21" cy="18.5" r="1"/></svg></span><b>0 ₽</b><span class="telegram-profile-balance-arrow">›</span></div><div class="telegram-profile-user"><div class="telegram-profile-avatar">' + avatar + '</div><div><h2 class="telegram-profile-name">' + escapeHtml(display) + '</h2><p class="telegram-profile-rating"><span class="telegram-profile-stars">★★★★★</span> &nbsp;нет отзывов</p><p class="telegram-profile-date">на Playerok с ' + new Date().toLocaleDateString('ru-RU', {month:'long',year:'numeric'}) + '</p></div></div><div class="telegram-profile-tabs"><button class="telegram-profile-tab active">Мои товары</button><button class="telegram-profile-tab">Покупки</button><button class="telegram-profile-tab">Продажи</button></div><div class="telegram-profile-subtabs"><button class="telegram-profile-subtab active">Активные</button><button class="telegram-profile-subtab">Завершённые</button></div><div class="telegram-profile-empty"><span class="emoji">🙄</span><h2>Нет товаров</h2><p>Пора выставить свой товар на продажу</p><button class="telegram-profile-sell" type="button">Выставить товар</button></div>';
    document.body.appendChild(profile);
    keepBottomNavigationAbove();
    profile.querySelector('.telegram-profile-menu').onclick = function () { if (webApp && webApp.showAlert) webApp.showAlert('Меню профиля'); };
    profile.querySelector('.telegram-profile-sell').onclick = openSell;
    profile.querySelector('.telegram-profile-balance').onclick = function () {
      if (webApp && webApp.showAlert) webApp.showAlert('Баланс пока равен 0 ₽');
    };
    profile.querySelectorAll('.telegram-profile-tab').forEach(function (button) { button.onclick = function () { profile.querySelectorAll('.telegram-profile-tab').forEach(function (tab) { tab.classList.toggle('active', tab === button); }); }; });
    profile.querySelectorAll('.telegram-profile-subtab').forEach(function (button) { button.onclick = function () { profile.querySelectorAll('.telegram-profile-subtab').forEach(function (tab) { tab.classList.toggle('active', tab === button); }); }; });
  }

  var actions = [openSearch, openSell, openChats, openProfile];
  function bindNavigation() {
    var candidates = Array.prototype.slice.call(document.querySelectorAll('a,button,[role="button"]'));
    var found = navLabels.map(function (label) {
      return candidates.find(function (element) {
        return !bound.has(element) && (element.textContent || '').trim() === label;
      });
    });
    var chats = found[2], profile = found[3];
    if (!chats || !profile) return;
    // The four items are siblings in Playerok's fixed mobile navigation.
    var container = chats.parentElement;
    if (found.some(function (element) { return !element || element.parentElement !== container; })) return;
    found.forEach(function (element, index) {
      bound.add(element);
      element.setAttribute('href', '#mini-' + ['search','sell','chats','profile'][index]);
      element.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopImmediatePropagation();
        actions[index]();
      }, true);
    });
  }

  function init() {
    bindNavigation();
    observer = new MutationObserver(bindNavigation);
    observer.observe(document.body, {childList:true,subtree:true});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
