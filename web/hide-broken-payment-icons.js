(function(){
  var labels=/банк|зару|сбп|карт/i;
  function clean(root){
    (root||document).querySelectorAll('img').forEach(function(img){
      var value=((img.getAttribute('alt')||'')+' '+(img.getAttribute('src')||'')).trim();
      if(!labels.test(value)) return;
      var box=img.parentElement;
      if(box && box.textContent.trim().length<80) box.remove(); else img.remove();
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
