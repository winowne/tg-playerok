(function(){
  var tg=window.Telegram&&window.Telegram.WebApp;
  var user=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user;
  function value(key,fallback){return user&&user[key]?user[key]:fallback}
  function profile(){
    var existing=document.querySelector('.telegram-profile-screen');
    if(existing){existing.classList.add('is-open');return}
    var screen=document.createElement('section');screen.className='telegram-profile-screen is-open';screen.setAttribute('aria-label','Профиль Telegram');
    var fullName=[value('first_name','Пользователь'),value('last_name','')].filter(Boolean).join(' '),username=value('username','telegram_user'),avatar=value('photo_url','');
    screen.innerHTML='<div class="telegram-profile-top"><button class="telegram-profile-back" type="button" aria-label="Назад">‹</button><h1 class="telegram-profile-title">Профиль '+escapeHtml(username)+'</h1></div><div class="telegram-profile-balance"><span>💳 &nbsp;0 ₽</span><span>›</span></div><div class="telegram-profile-user"><div class="telegram-profile-avatar">'+(avatar?'<img src="'+escapeAttr(avatar)+'" alt="">':escapeHtml((fullName[0]||'?').toUpperCase()))+'</div><div><h2 class="telegram-profile-name">'+escapeHtml(username)+'</h2><p class="telegram-profile-rating">★★★★★ &nbsp; нет отзывов</p><p class="telegram-profile-date">на площадке с '+new Date().toLocaleDateString('ru-RU',{month:'long',year:'numeric'})+'</p></div></div><div class="telegram-profile-tabs"><button class="telegram-profile-tab active">Мои товары</button><button class="telegram-profile-tab">Покупки</button><button class="telegram-profile-tab">Продажи</button></div><div class="telegram-profile-subtabs"><button class="telegram-profile-subtab active">Активные</button><button class="telegram-profile-subtab">Завершённые</button></div><div class="telegram-profile-empty"><span class="emoji">🙄</span><h2>Нет товаров</h2><p>Пора выставить свой товар на продажу</p><button class="telegram-profile-sell" type="button">Выставить товар</button></div>';
    document.body.appendChild(screen);screen.querySelector('.telegram-profile-back').onclick=function(){screen.classList.remove('is-open')};
    screen.querySelectorAll('.telegram-profile-tab,.telegram-profile-subtab').forEach(function(btn){btn.onclick=function(){var group=btn.classList.contains('telegram-profile-tab')?'.telegram-profile-tab':'.telegram-profile-subtab';screen.querySelectorAll(group).forEach(function(x){x.classList.remove('active')});btn.classList.add('active')}});
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function escapeAttr(s){return escapeHtml(s).replace(/javascript:/ig,'')}
  function bind(){document.querySelectorAll('button,a,[role="button"]').forEach(function(el){var text=(el.textContent||'').trim(),label=(el.getAttribute('aria-label')||'').toLowerCase(),href=el.getAttribute('href')||'';if(/профиль/i.test(text)||label.indexOf('профил')>-1||/profile/i.test(href)){el.addEventListener('click',function(e){e.preventDefault();e.stopImmediatePropagation();profile()},true)}})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();
