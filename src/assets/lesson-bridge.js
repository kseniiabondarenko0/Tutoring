/* Tutoring bridge — loaded inside every lesson page (added at build time).
   Lets the site shell ask the lesson to print, switch theme or show teacher notes, even when the
   page is opened from file:// (where frames cannot reach each other directly). */
(function () {
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.source !== 'tutoring') return;
    if (d.type === 'print') window.print();
    // lessons that have no [data-theme] / [data-teacher] styles simply ignore the attributes
    if (d.type === 'theme') document.documentElement.setAttribute('data-theme', d.theme);
    if (d.type === 'teacher') {
      if (d.on) document.documentElement.setAttribute('data-teacher', 'on');
      else document.documentElement.removeAttribute('data-teacher');
    }
  });
})();
