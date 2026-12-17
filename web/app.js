(function () {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { tg.ready(); tg.expand(); }
  const catalog = document.querySelector('#catalog');
  const profile = document.querySelector('#profile');
  const sell = document.querySelector('#sell');
  const toast = document.querySelector('#toast');
  const name = document.querySelector('#userName');
  const tag = document.querySelector('#userTag');
  const avatar = document.querySelector('#avatar');
  const user = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  if (user) { name.textContent = [user.first_name, user.last_name].filter(Boolean).join(' '); tag.textContent = user.username ? '@' + user.username : 'Пользователь Telegram'; avatar.textContent = (user.first_name || '?')[0].toUpperCase(); }
  function show(screen) { catalog.classList.toggle('hidden', screen !== 'catalog'); profile.classList.toggle('hidden', screen !== 'profile'); sell.classList.toggle('hidden', screen !== 'sell'); document.querySelectorAll('.bottom-nav button').forEach(x => x.classList.toggle('active', x.dataset.screen === screen)); window.scrollTo({top: 0, behavior: 'smooth'}); }
  document.querySelectorAll('[data-screen]').forEach(button => button.addEventListener('click', () => show(button.dataset.screen)));
  document.querySelector('#sellButton').onclick = () => show('sell');
  document.querySelector('#sellTopButton').onclick = () => show('sell');
  document.querySelector('#chatButton').onclick = () => { toast.textContent = 'Чаты будут доступны после первой сделки'; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 1800); };
  document.querySelector('#sellBack').onclick = () => show('catalog');
  document.querySelector('#backButton').onclick = () => { if (tg) tg.close(); else show('catalog'); };
  document.querySelector('#profileButton').onclick = () => show('profile');
  document.querySelector('#openBot').onclick = () => { if (tg) tg.close(); };
  document.querySelectorAll('.category').forEach(item => item.onclick = () => { toast.textContent = 'Категория скоро будет доступна'; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 1800); });
})();
