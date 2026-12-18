(function () {
  'use strict';

  var navLabels = ['Поиск', 'Продать', 'Чаты', 'Профиль'];
  var bound = new WeakSet();
  var observer;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];
    });
  }

  function showScreen(kind, title, body) {
    var screen = document.querySelector('.mini-owned-screen');
    if (!screen) {
      screen = document.createElement('section');
      screen.className = 'mini-owned-screen';
      document.body.appendChild(screen);
    }
    screen.dataset.kind = kind;
    screen.innerHTML = '<header class="mini-owned-head"><button class="mini-owned-back" type="button" aria-label="Назад">‹</button><h1>' + title + '</h1></header>' + body;
    screen.classList.add('is-open');
    screen.querySelector('.mini-owned-back').onclick = function () { screen.classList.remove('is-open'); };
    return screen;
  }

  function openSearch() {
    var search = document.querySelector('input[type="search"],input[placeholder*="Поиск"],input[placeholder*="поиск"]');
    if (search) {
      search.focus();
      search.scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }
    var screen = showScreen('search', 'Поиск', '<div class="mini-owned-card"><p>Введите запрос, чтобы найти товары.</p><input class="mini-owned-input" type="search" placeholder="Название товара или игры"></div><div class="mini-owned-results">Каталог Playerok временно недоступен в статическом Mini App.</div>');
    screen.querySelector('input').focus();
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
    var screen = showScreen('chats', 'Чаты', '<button class="mini-owned-chat" type="button"><span>💬</span><span><b>Поддержка ✓</b><small>Написать администратору</small></span><span>›</span></button>');
    screen.querySelector('.mini-owned-chat').onclick = function () {
      screen.classList.remove('is-open');
      var supportButton = Array.prototype.find.call(document.querySelectorAll('button,a'), function (button) { return /написать в поддержку/i.test(button.textContent || ''); });
      if (supportButton) supportButton.click();
      else if (window.MiniSupportChat && window.MiniSupportChat.open) window.MiniSupportChat.open();
    };
  }

  function openProfile() {
    var existing = document.querySelector('.telegram-profile-screen');
    if (existing) { existing.classList.add('is-open'); return; }
    var webApp = window.Telegram && window.Telegram.WebApp;
    var user = webApp && webApp.initDataUnsafe && webApp.initDataUnsafe.user || {};
    var display = user.username ? '@' + user.username : user.first_name || 'Пользователь';
    var avatar = user.photo_url ? '<img src="' + escapeHtml(user.photo_url) + '" alt="">' : escapeHtml((display[0] || '?').toUpperCase());
    var profile = document.createElement('section');
    profile.className = 'telegram-profile-screen is-open';
    profile.innerHTML = '<div class="telegram-profile-top"><button class="telegram-profile-back" type="button" aria-label="Назад">‹</button><h1 class="telegram-profile-title">Профиль</h1></div><div class="telegram-profile-balance"><span>💳 &nbsp;0 ₽</span><span>Баланс</span></div><div class="telegram-profile-user"><div class="telegram-profile-avatar">' + avatar + '</div><div><h2 class="telegram-profile-name">' + escapeHtml(display) + '</h2><p class="telegram-profile-rating">★★★★★ &nbsp; нет отзывов</p></div></div><div class="telegram-profile-tabs"><button class="telegram-profile-tab active">Мои товары</button><button class="telegram-profile-tab">Покупки</button><button class="telegram-profile-tab">Продажи</button></div><div class="telegram-profile-empty"><h2>Пока пусто</h2></div>';
    document.body.appendChild(profile);
    profile.querySelector('.telegram-profile-back').onclick = function () { profile.classList.remove('is-open'); };
    profile.querySelectorAll('.telegram-profile-tab').forEach(function (button) { button.onclick = function () { profile.querySelectorAll('.telegram-profile-tab').forEach(function (tab) { tab.classList.toggle('active', tab === button); }); }; });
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
