(function(){
  function addPayments(){
    if(document.querySelector('.mini-payment-methods'))return;
    var root=document.querySelector('#__next')||document.body,section=document.createElement('section');
    section.className='mini-payment-methods';
    section.setAttribute('aria-label','Способы оплаты');
    section.innerHTML='<h2 class="mini-payment-title">Способы оплаты</h2><div class="mini-payment-grid"><button class="mini-payment-option" type="button" aria-label="Система быстрых платежей"><span class="mini-payment-logo payment-sbp"></span><span class="mini-payment-label">СБП</span></button><button class="mini-payment-option" type="button" aria-label="Банковская карта"><span class="mini-payment-logo payment-card"></span><span class="mini-payment-label">Карта</span></button><button class="mini-payment-option" type="button" aria-label="SberPay"><span class="mini-payment-logo payment-sber"></span><span class="mini-payment-label">SberPay</span></button><button class="mini-payment-option" type="button" aria-label="T-Pay"><span class="mini-payment-logo payment-tpay"></span><span class="mini-payment-label">T-Pay</span></button><button class="mini-payment-option" type="button" aria-label="Visa"><span class="mini-payment-logo payment-visa"></span><span class="mini-payment-label">Visa</span></button><button class="mini-payment-option" type="button" aria-label="Mastercard"><span class="mini-payment-logo payment-mastercard"></span><span class="mini-payment-label">Mastercard</span></button><button class="mini-payment-option" type="button" aria-label="Мир"><span class="mini-payment-logo payment-mir"></span><span class="mini-payment-label">МИР</span></button></div>';
    var icons=document.querySelector('.mini-app-icons');
    if(icons)icons.insertAdjacentElement('afterend',section);else root.appendChild(section);
    section.querySelectorAll('.mini-payment-option').forEach(function(button){button.addEventListener('click',function(){section.querySelectorAll('.mini-payment-option').forEach(function(item){item.classList.remove('is-selected')});button.classList.add('is-selected')})});
  }
  function boot(){addPayments();new MutationObserver(addPayments).observe(document.body,{childList:true,subtree:true})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
