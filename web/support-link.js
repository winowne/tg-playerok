(function(){
  var url='https://t.me/vinowne';
  function bind(root){
    (root||document).querySelectorAll('button,a').forEach(function(el){
      if((el.textContent||'').trim().toLowerCase().indexOf('написать в поддержку')===-1)return;
      if(el.tagName==='A'){
        el.href=url;
        el.target='_blank';
        el.rel='noopener';
      }else{
        el.addEventListener('click',function(){window.open(url,'_blank','noopener');},{once:true});
      }
    });
  }
  function boot(){
    bind(document);
    new MutationObserver(function(records){records.forEach(function(record){record.addedNodes.forEach(function(node){if(node.nodeType===1)bind(node);});});}).observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
