(function(){
  var tg=window.Telegram&&window.Telegram.WebApp;
  window.MiniSupportChat=window.MiniSupportChat||{};
  function openChat(event){
    if(event){event.preventDefault();event.stopImmediatePropagation()}
    var backdrop=document.querySelector('.support-chat-backdrop');if(backdrop){backdrop.classList.add('is-open');backdrop.querySelector('textarea').focus();return}
    backdrop=document.createElement('div');backdrop.className='support-chat-backdrop is-open';backdrop.innerHTML='<section class="support-chat" role="dialog" aria-modal="true" aria-label="Поддержка"><header class="support-chat-head"><button class="support-chat-back" type="button" aria-label="Назад к чатам">‹</button><h2 class="support-chat-title">Поддержка ✓</h2><button class="support-chat-close" type="button" aria-label="Закрыть">×</button></header><div class="support-chat-history"><div class="support-chat-empty">Здравствуйте! Напишите вопрос, и мы ответим вам здесь.</div></div><form class="support-chat-form"><textarea class="support-chat-input" rows="2" maxlength="4000" placeholder="Напишите сообщение..."></textarea><button class="support-chat-send" type="submit">Отправить</button></form><p class="support-chat-hint">Ответ поддержки придёт в этот чат через Telegram.</p></section>';
    document.body.appendChild(backdrop);var input=backdrop.querySelector('textarea');input.focus();
     backdrop.querySelector('.support-chat-close').onclick=function(){backdrop.classList.remove('is-open')};backdrop.querySelector('.support-chat-back').onclick=function(){backdrop.classList.remove('is-open');var chats=document.querySelector('.mini-owned-screen[data-kind="chats"]');if(chats)chats.classList.add('is-open')};backdrop.onclick=function(e){if(e.target===backdrop)backdrop.classList.remove('is-open')};
    backdrop.querySelector('form').onsubmit=function(e){e.preventDefault();var text=input.value.trim();if(!text)return;var history=backdrop.querySelector('.support-chat-history'),empty=history.querySelector('.support-chat-empty');if(empty)empty.remove();var bubble=document.createElement('div');bubble.className='support-chat-message user';bubble.textContent=text;history.appendChild(bubble);input.value='';if(tg&&tg.sendData){tg.sendData(JSON.stringify({type:'support_message',text:text}));backdrop.querySelector('.support-chat-send').disabled=true;backdrop.querySelector('.support-chat-hint').textContent='Сообщение отправлено. Ответ придёт в Telegram.'}else{backdrop.querySelector('.support-chat-hint').textContent='Откройте Mini App внутри Telegram, чтобы отправить сообщение.'}};
  }
  window.MiniSupportChat.open=function(){openChat()};
  function bind(){document.querySelectorAll('button,a').forEach(function(el){if(/написать в поддержку/i.test(el.textContent||'')){el.addEventListener('click',openChat,true)}})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
})();
