(function(){
  var tg=window.Telegram&&window.Telegram.WebApp;
  function telegramUser(){
    var current=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user;
    if(current&&(current.username||current.first_name||current.photo_url)) return current;
    try{
      var raw=tg&&tg.initData, encoded=raw&&new URLSearchParams(raw).get('user');
      return encoded?JSON.parse(encoded):{};
    }catch(e){return {}}
  }
  var user=window.TgUser&&window.TgUser.get?window.TgUser.get():telegramUser();
  function value(key,fallback){return user&&user[key]?user[key]:fallback}
  function profile(){
    var existing=document.querySelector('.telegram-profile-screen');
    if(existing){existing.classList.add('is-open');return}
    var screen=document.createElement('section');screen.className='telegram-profile-screen is-open';screen.setAttribute('aria-label','Профиль Telegram');
    var fullName=[value('first_name','Telegram'),value('last_name','')].filter(Boolean).join(' '),username=value('username',''),displayUsername=username?'@'+username:(value('first_name','Telegram')),avatar=value('photo_url','');
    var month=new Date().toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
    var profileAvatar=window.TgUser&&window.TgUser.avatarHtml?window.TgUser.avatarHtml():(avatar?'<img src="'+escapeAttr(avatar)+'" alt="">':'<svg class="telegram-profile-default-avatar" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40"/><circle class="avatar-cutout" cx="40" cy="29" r="12"/><path class="avatar-cutout" d="M12 70c2-17 13-26 28-26s26 9 28 26v3H12z"/></svg>');
    screen.innerHTML='<div class="telegram-profile-top"><button class="telegram-profile-menu" type="button" aria-label="Меню"><span></span><span></span><span></span></button><h1 class="telegram-profile-title">Профиль '+escapeHtml(displayUsername)+'</h1></div><div class="telegram-profile-balance"><span class="telegram-profile-wallet" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M5 7.5A3.5 3.5 0 0 1 8.5 4H27a2 2 0 0 1 2 2v3H8.5A3.5 3.5 0 0 0 5 12.5z"/><path d="M4 11a3 3 0 0 1 3-3h20a2 2 0 0 1 2 2v15a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M20 15h9v7h-9a3.5 3.5 0 0 1 0-7"/><circle cx="21" cy="18.5" r="1"/></svg></span><b>0 ₽</b><span class="telegram-profile-balance-arrow">›</span></div><div class="telegram-profile-user"><div class="telegram-profile-avatar">'+profileAvatar+'</div><div><h2 class="telegram-profile-name">'+escapeHtml(displayUsername)+'</h2><p class="telegram-profile-rating"><span class="telegram-profile-stars">★★★★★</span> &nbsp;нет отзывов</p><p class="telegram-profile-date">на Playerok с '+escapeHtml(month)+'</p></div></div><div class="telegram-profile-tabs"><button class="telegram-profile-tab active">Мои товары</button><button class="telegram-profile-tab">Покупки</button><button class="telegram-profile-tab">Продажи</button></div><div class="telegram-profile-subtabs"><button class="telegram-profile-subtab active">Активные</button><button class="telegram-profile-subtab">Завершённые</button></div><div class="telegram-profile-empty"><span class="emoji">🙄</span><h2>Нет товаров</h2><p>Пора выставить свой товар на продажу</p><button class="telegram-profile-sell" type="button">Выставить товар</button></div>';
    document.body.appendChild(screen);
    screen.querySelector('.telegram-profile-menu').onclick=function(){if(tg&&tg.showAlert)tg.showAlert('Меню профиля')};
    screen.querySelector('.telegram-profile-sell').onclick=function(){screen.classList.remove('is-open');var sell=Array.prototype.find.call(document.querySelectorAll('a,button'),function(el){return (el.textContent||'').trim()==='Продать'});if(sell)sell.click()};
    screen.querySelectorAll('.telegram-profile-tab,.telegram-profile-subtab').forEach(function(btn){btn.onclick=function(){var group=btn.classList.contains('telegram-profile-tab')?'.telegram-profile-tab':'.telegram-profile-subtab';screen.querySelectorAll(group).forEach(function(x){x.classList.remove('active')});btn.classList.add('active')}});
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function escapeAttr(s){return escapeHtml(s).replace(/javascript:/ig,'')}
  function bind(){document.querySelectorAll('button,a,[role="button"]').forEach(function(el){var text=(el.textContent||'').trim(),label=(el.getAttribute('aria-label')||'').toLowerCase(),href=el.getAttribute('href')||'';if(/профиль/i.test(text)||label.indexOf('профил')>-1||/profile/i.test(href)){el.addEventListener('click',function(e){e.preventDefault();e.stopImmediatePropagation();profile()},true)}})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();
