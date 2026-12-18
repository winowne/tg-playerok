(function(){
  function openSupport(){
    var link=[].slice.call(document.querySelectorAll('button,a')).find(function(el){return /написать в поддержку/i.test(el.textContent||'')});
    if(link){link.click();return}
    var support=document.querySelector('.support-chat-backdrop');if(support)support.classList.add('is-open');
  }
  function openChats(event){
    if(event){event.preventDefault();event.stopPropagation()}
    var screen=document.querySelector('.mini-chats-screen');
    if(!screen){
      screen=document.createElement('section');screen.className='mini-chats-screen is-open';screen.setAttribute('aria-label','Чаты');
      screen.innerHTML='<header class="mini-chats-header"><button class="mini-chats-back" type="button">‹</button><h1 class="mini-chats-title">Чаты</h1></header><button class="mini-chat-item mini-chat-support" type="button"><span class="mini-chat-avatar">💬</span><span class="mini-chat-copy"><strong class="mini-chat-name">Поддержка ✓</strong><span class="mini-chat-preview">Задать вопрос</span></span><span class="mini-chat-status">●</span></button><button class="mini-chat-item" type="button"><span class="mini-chat-avatar">🔔</span><span class="mini-chat-copy"><strong class="mini-chat-name">Уведомления</strong><span class="mini-chat-preview">Здесь появятся сообщения о заказах</span></span></button><p class="mini-chats-empty">Выберите диалог для переписки</p>';
      document.body.appendChild(screen);screen.querySelector('.mini-chats-back').onclick=function(){screen.classList.remove('is-open')};screen.querySelector('.mini-chat-support').onclick=openSupport;
    }else screen.classList.add('is-open');
  }
  document.addEventListener('click',function(event){
    var el=event.target.closest('a,button,[role="button"]');
    if(!el)return;
    var label=((el.getAttribute('aria-label')||'')+' '+(el.getAttribute('title')||'')+' '+(el.textContent||'')).trim();
    var href=el.getAttribute('href')||'';
    var chatNav=el.closest('nav')&&(/chat/i.test(href)||/чаты/i.test(label));
    if(chatNav)openChats(event);
  },true);
})();
