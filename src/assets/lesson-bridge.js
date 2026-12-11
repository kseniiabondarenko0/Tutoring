/* Tutoring bridge — loaded inside every lesson page (added at build time).
   Lets the site shell ask the lesson to print or switch theme, even when the
   page is opened from file:// (where frames cannot reach each other directly). */
(function () {
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.source !== 'tutoring') return;
    if (d.type === 'print') window.print();
    if (d.type === 'theme' && document.body && document.body.classList.contains('doc')) {
      document.documentElement.setAttribute('data-theme', d.theme);
    }
  });
})();
