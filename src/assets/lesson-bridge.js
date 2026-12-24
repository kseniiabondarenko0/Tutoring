/* Tutoring bridge — loaded inside every lesson page (added at build time).
   Lets the site shell ask the lesson to print or switch theme, even when the
   page is opened from file:// (where frames cannot reach each other directly). */
(function () {
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.source !== 'tutoring') return;
    if (d.type === 'print') window.print();
    // lessons that have no [data-theme] styles simply ignore the attribute
    if (d.type === 'theme') document.documentElement.setAttribute('data-theme', d.theme);
  });
})();
