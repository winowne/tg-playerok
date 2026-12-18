(function(){
  var labels=/банк|зару|сбп|карт|visa|mastercard/i;
  function clean(root){
    var scope=root||document;
    scope.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]').forEach(function(title){
      if(!/способы оплаты/i.test((title.textContent||'').trim())) return;
      var section=title.parentElement;
      for(var i=0;i<7&&section;i++,section=section.parentElement){
        var text=(section.textContent||'').trim();
        if(/информация|политика конфиденциальности|пользовательское соглашение/i.test(text)&&text.length<1800){section.remove();return}
      }
      title.remove();
    });
    scope.querySelectorAll('img').forEach(function(img){
      var value=((img.getAttribute('alt')||'')+' '+(img.getAttribute('src')||'')).trim();
      if(!labels.test(value)) return;
      var box=img.parentElement;
      if(box && box.textContent.trim().length<100) box.remove(); else img.remove();
    });
  }
  function boot(){
    clean(document);
    new MutationObserver(function(records){
      records.forEach(function(record){record.addedNodes.forEach(function(node){if(node.nodeType===1) clean(node);});});
    }).observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
