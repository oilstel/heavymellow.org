// Colour themes sampled from the client's album covers, one per sound. One is picked at random on each load.
// Shared by index.html and terms.html; loaded in <head> so the colours are set before the page paints.
(function () {
  // "Accessible" mode (white on black, toggled in the footer) is remembered
  // between visits and pages; switch it on before the page paints
  try {
    if (localStorage.getItem('hm-a11y') === '1') document.documentElement.classList.add('a11y');
  } catch (e) {}

  // page bg, cover outer, cover inner, text, title, sound (audio/NN.mp3)
  var themes = [
    ['#706d6b', '#f8f3ed', '#c55444', '#000', 'Gran Turismo', '01'],
    ['#2d5152', '#64b5b6', '#d6e4e4', '#000', 'Lumon Industries', '02'],
    ['#010172', '#0203fd', '#14fe09', '#14fe09', 'Monday', '03'],
    ['#305b68', '#6bcae8', '#fb8cf5', '#000', 'Noon', '04'],
    ['#182146', '#354a9b', '#f2d18c', '#f2d18c', 'Octavia’s Light', '05'],
    ['#097204', '#14fe09', '#0203fd', '#000', 'Paradise Is A Frequency', '06'],
    ['#090a07', '#151610', '#888282', '#888282', 'Yukon', '07'],
    ['#2c2141', '#614a90', '#d2fc3a', '#d2fc3a', 'Zero Zero One', '08'],
    ['#174c73', '#34a8ff', '#ff3d3e', '#000', 'Zero Zero Three', '09'],
    ['#305b68', '#6bcae8', '#fb8cf5', '#000', 'Zero Zero Two', '10']
  ];
  var i = Math.floor(Math.random() * themes.length);
  // a page with <html data-keep-theme> (the terms page) reuses the last theme seen
  var keep = document.documentElement.hasAttribute('data-keep-theme');
  try {
    var last = localStorage.getItem('hm-theme');
    if (last !== null && +last >= 0 && +last < themes.length) {
      if (keep) i = +last;
      else if (+last === i) i = (i + 1) % themes.length; // not the same theme twice in a row
    }
    localStorage.setItem('hm-theme', i);
  } catch (e) {}
  // names for the cover colours; print.css labels the two squares with these
  var names = {
    '#f8f3ed': 'Cream',
    '#c55444': 'Terracotta',
    '#64b5b6': 'Teal',
    '#d6e4e4': 'Mist',
    '#0203fd': 'Blue',
    '#14fe09': 'Green',
    '#6bcae8': 'Sky Blue',
    '#fb8cf5': 'Pink',
    '#354a9b': 'Navy',
    '#f2d18c': 'Sand',
    '#151610': 'Black',
    '#888282': 'Gray',
    '#614a90': 'Purple',
    '#d2fc3a': 'Lime',
    '#34a8ff': 'Azure',
    '#ff3d3e': 'Red'
  };
  function label(hex) { return '"' + (names[hex] || '') + ' (' + hex.toUpperCase() + ')"'; }
  function opposite(hex) { // the colour's inverse: #5d1915 becomes #a2e6ea
    return '#' + (0xffffff - parseInt(hex.slice(1), 16)).toString(16).padStart(6, '0');
  }
  function paint(el, n) { // set theme n's colours on an element
    var t = themes[n], s = el.style;
    s.setProperty('--bg', t[0]);
    s.setProperty('--bg-opposite', opposite(t[0]));
    s.setProperty('--outer', t[1]);
    s.setProperty('--inner', t[2]);
    s.setProperty('--ink', t[3]);
    // captions sit on black, so dark covers use their inner colour there
    s.setProperty('--caption', t[3] === '#000' ? t[1] : t[2]);
    s.setProperty('--outer-label', label(t[1]));
    s.setProperty('--inner-label', label(t[2]));
  }
  function apply(n) {
    var t = themes[n];
    paint(document.documentElement, n);
    // nearly black cover (Yukon): black header and footer text would vanish on it
    document.documentElement.classList.toggle('near-black', t[1] === '#151610');
    // status bar colour follows the theme, except while playing (then it is black)
    if (!(document.body && document.body.classList.contains('playing'))) {
      document.querySelector('meta[name="theme-color"]').content =
        document.documentElement.classList.contains('a11y') ? '#000000' : t[0];
    }
    icon(n);
    // iPhone Home Screen icon: the same squares, as a ready-made image per theme
    var home = document.getElementById('home-icon');
    if (home) home.href = 'images/home-icon-' + n + '.png';
    try { localStorage.setItem('hm-theme', n); } catch (e) {}
    current = n;
  }
  // favicon: the cover squares in theme n's colours
  var canvas = null;
  function icon(n) {
    try {
      canvas = canvas || document.createElement('canvas');
      canvas.width = canvas.height = 64;
      var x = canvas.getContext('2d');
      squares(themes[n]);
      document.getElementById('favicon').href = canvas.toDataURL('image/png');
    } catch (e) {}
    function squares(t) {
      x.fillStyle = t[1]; x.fillRect(0, 0, 64, 64);
      x.fillStyle = t[2]; x.fillRect(14, 14, 36, 36);
    }
  }
  var current = i;
  apply(i);
  // used by the player further down the page
  window.hmThemes = {
    apply: apply,
    paint: paint,
    count: themes.length,
    title: function (n) { return themes[n][4]; },
    sound: function (n) { return 'audio/' + themes[n][5] + '.mp3'; },
    current: function () { return current; } // the theme showing now
  };
})();
