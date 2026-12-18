(function () {
  'use strict';
  var destinations = ['home', 'catalog', 'chats', 'profile'];

  function handleNavigation(event) {
    var button = event.target.closest('.nav button');
    if (!button) return;

    var buttons = Array.prototype.slice.call(document.querySelectorAll('.nav button'));
    var destination = destinations[buttons.indexOf(button)];
    if (!destination || !document.getElementById(destination)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    document.querySelectorAll('.screen').forEach(function (screen) {
      screen.classList.toggle('active', screen.id === destination);
    });
    buttons.forEach(function (item, index) {
      item.classList.toggle('active', destinations[index] === destination);
    });
  }

  document.addEventListener('click', handleNavigation, true);
})();
