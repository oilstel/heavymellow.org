// Colour themes taken from the album covers. One is picked at random on each load.
// Shared by index.html and terms.html; loaded in <head> so the colours are set before the page paints.
(function () {
  // "Accessible" mode (white on black, toggled in the footer) is remembered
  // between visits and pages; switch it on before the page paints
  try {
    if (localStorage.getItem('hm-a11y') === '1') document.documentElement.classList.add('a11y');
  } catch (e) {}

  //          page bg    cover outer cover inner text
  var themes = [
    ['#6b450c', '#ef9529', '#3a1eff', '#000'],     // Heavy Mellow (original)
    ['#2c2140', '#614a8f', '#d2fc3a', '#d2fc3a'],  // Monday
    ['#097204', '#14fe09', '#0103fb', '#000'],     // Paradise Is a Frequency
    ['#703f6e', '#fa8cf5', '#fe8c82', '#000'],     // Noon
    ['#305b68', '#6acbe7', '#fa8cf5', '#000'],     // Yukon
    ['#5d1915', '#ce382f', '#fa8cf5', '#fa8cf5'],  // Blade Runner 3036
    ['#5a6300', '#c9dd01', '#00a4a6', '#000'],     // Bloom
    ['#703f6e', '#fa8cf5', '#0103fb', '#000'],     // Paradise As A Tone
    ['#174c72', '#34a8fe', '#fe3d3e', '#000'],     // Rare Air*
    ['#706d6a', '#f8f3ed', '#c55444', '#000']      // Gran Turismo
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
    '#ef9529': 'Orange',     '#3a1eff': 'Blue',
    '#614a8f': 'Purple',     '#d2fc3a': 'Lime',
    '#14fe09': 'Green',      '#0103fb': 'Blue',
    '#fa8cf5': 'Pink',       '#fe8c82': 'Salmon',
    '#6acbe7': 'Sky Blue',   '#ce382f': 'Red',
    '#c9dd01': 'Chartreuse', '#00a4a6': 'Teal',
    '#34a8fe': 'Azure',      '#fe3d3e': 'Red',
    '#f8f3ed': 'Cream',      '#c55444': 'Terracotta'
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
    s.setProperty('--outer-label', label(t[1]));
    s.setProperty('--inner-label', label(t[2]));
  }
  function apply(n) {
    var t = themes[n];
    paint(document.documentElement, n);
    // status bar colour follows the theme, except while playing or mid-scan (then it is black)
    if (!(document.body && /\b(playing|scanning)\b/.test(document.body.className))) {
      document.querySelector('meta[name="theme-color"]').content =
        document.documentElement.classList.contains('a11y') ? '#000000' : t[0];
    }
    icon(n);
    try { localStorage.setItem('hm-theme', n); } catch (e) {}
    current = n;
  }
  // favicon: the cover squares in theme n's colours. During a sweep, pass the
  // incoming theme and how far across it is (0 to 1): the incoming theme is
  // drawn left of that point, over the current one.
  var canvas = null;
  function icon(n, incoming, progress) {
    try {
      canvas = canvas || document.createElement('canvas');
      canvas.width = canvas.height = 64;
      var x = canvas.getContext('2d');
      squares(themes[n]);
      if (incoming !== undefined) {
        x.save();
        x.beginPath();
        x.rect(0, 0, Math.round(64 * progress), 64);
        x.clip();
        squares(themes[incoming]);
        x.restore();
      }
      document.getElementById('favicon').href = canvas.toDataURL('image/png');
    } catch (e) {}
    function squares(t) {
      x.fillStyle = t[1]; x.fillRect(0, 0, 64, 64);
      x.fillStyle = t[2]; x.fillRect(14, 14, 36, 36);
    }
  }
  var current = i;
  apply(i);
  // used further down for the sweep between themes
  window.hmThemes = {
    apply: apply,
    paint: paint,
    count: themes.length,
    sweepIcon: function (incoming, progress) { icon(current, incoming, progress); },
    current: function () { return current; } // the theme showing now
  };
})();
