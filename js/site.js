(function () {
  var audio = document.getElementById('audio');
  var themeColor = document.querySelector('meta[name="theme-color"]');
  var playing = false;

  // black status bar while playing
  function bar() {
    themeColor.content = playing ? '#000000' : getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  }

  // the player: one cover for every colourway, each playing its own sound.
  // Tapping a cover switches the whole page to its colours and plays the sound
  // from the top; the next tap anywhere stops it.
  var colorways = document.getElementById('colorways');
  var tiles = [], active = null;
  function markPlaying() {
    tiles.forEach(function (t) {
      var on = playing && t === active;
      t.classList.toggle('on', on);
      t.setAttribute('aria-pressed', on);
    });
  }
  // marks the cover of the theme the page is showing
  function markSelected() {
    tiles.forEach(function (t, n) { t.toggleAttribute('data-selected', n === hmThemes.current()); });
  }
  function play(button, n) {
    hmThemes.apply(n);
    markSelected();
    active = button;
    playing = true;
    document.body.classList.add('playing');
    markPlaying();
    bar();
    audio.src = hmThemes.sound(n); // no player controls, so no download button
    audio.play().catch(function () {});
  }
  function stop() {
    playing = false;
    audio.pause();
    document.body.classList.remove('playing');
    markPlaying();
    bar();
  }
  audio.addEventListener('ended', stop);
  // while playing, any tap or click stops the sound. A tap on a cover only stops
  // it; the tap after that plays again. Anything else tapped still works as usual.
  document.addEventListener('click', function (e) {
    if (!playing) return;
    stop();
    if (e.target.closest && e.target.closest('.colorways')) e.stopPropagation();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (playing && e.key === 'Escape') stop();
  });
  for (var way = 0; way < hmThemes.count; way++) (function (n) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'cover';
    button.setAttribute('aria-label', 'Play ' + hmThemes.title(n));
    button.setAttribute('aria-pressed', 'false');
    button.appendChild(document.createElement('i'));
    hmThemes.paint(button, n);
    button.addEventListener('click', function () { play(button, n); });
    tiles.push(button);
    if (colorways) colorways.appendChild(button); // the tiles are commented out in the HTML for now
  })(way);
  markSelected();

  // the wordmark: each letter is its own element so it can play a note
  var mark = document.querySelector('.wordmark');
  var word = mark.textContent;
  mark.setAttribute('aria-label', word);
  mark.textContent = '';
  word.split(' ').forEach(function (part) { // one row per word; the aria-label keeps the space
    var row = document.createElement('i');
    row.className = 'row';
    part.split('').forEach(function (ch) {
      var span = document.createElement('span');
      span.textContent = ch;
      span.setAttribute('aria-hidden', 'true');
      row.appendChild(span);
    });
    mark.appendChild(row);
  });

  // trim each box to its letter's ink, so the letter touches the left and right sides
  var letters = mark.querySelectorAll('span');
  var ctx = document.createElement('canvas').getContext('2d');
  function trim() {
    var cs = getComputedStyle(mark);
    ctx.font = cs.fontWeight + ' 1000px ' + cs.fontFamily;
    [].forEach.call(letters, function (span) {
      var m = ctx.measureText(span.textContent);
      var lead = -m.actualBoundingBoxLeft; // blank space left of the letter
      span.style.width = (m.actualBoundingBoxRight - lead) / 1000 + 'em';
      span.style.textIndent = -lead / 1000 + 'em';
    });
  }

  // size the wordmark so the outer letter boxes touch both edges of the viewport.
  // Letters scale with the font but the 1px borders don't, so measure at two sizes.
  function fitWidth(el, group) {
    function widthAt(size) {
      el.style.fontSize = size + 'px';
      return group[group.length - 1].getBoundingClientRect().right - group[0].getBoundingClientRect().left;
    }
    var small = widthAt(100), perPx = (widthAt(200) - small) / 100;
    if (!(perPx > 0)) return;
    var borders = small - perPx * 100;
    el.style.fontSize = (mark.parentNode.clientWidth - borders) / perPx + 'px';
  }
  var rows = mark.querySelectorAll('.row');
  function fit() {
    trim();
    var stacked = getComputedStyle(rows[0]).display === 'flex'; // phones: one word per row
    [].forEach.call(rows, function (row) {
      row.style.fontSize = '';
      if (stacked) fitWidth(row, row.querySelectorAll('span'));
    });
    if (!stacked) fitWidth(mark, letters);
  }
  fit();
  window.addEventListener('resize', fit);

  // hovering (or tapping) a letter plays its note: C major pentatonic, low to high
  var NOTES = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];
  var AC = window.AudioContext || window.webkitAudioContext, synth = null;
  function wake() { // browsers only allow sound after a click, tap or key press
    if (!AC) return Promise.reject();
    synth = synth || new AC();
    return synth.state === 'running' ? Promise.resolve() : synth.resume();
  }
  function unlock() { wake().catch(function () {}); }
  // any click, tap or key press anywhere on the page switches the letter notes on
  ['pointerdown', 'click', 'touchend', 'keydown'].forEach(function (type) {
    document.addEventListener(type, unlock, { passive: true });
  });
  function note(freq) {
    if (!synth || synth.state !== 'running') return;
    var t = synth.currentTime, osc = synth.createOscillator(), gain = synth.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    osc.connect(gain).connect(synth.destination);
    osc.start(t);
    osc.stop(t + 1.5);
  }
  [].forEach.call(mark.querySelectorAll('span'), function (span, i) {
    span.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'touch') span.classList.add('lit');
      note(NOTES[i % NOTES.length]);
    });
    span.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'touch') span.classList.remove('lit');
    });
    // a mouse click replays the note; a tap already counted as the hover above
    var litTimer;
    span.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') { // a tapped box stays white for a second
        span.classList.add('lit');
        clearTimeout(litTimer);
        litTimer = setTimeout(function () { span.classList.remove('lit'); }, 1000);
      }
      var mouse = e.pointerType === 'mouse';
      wake().then(function () { if (mouse) note(NOTES[i % NOTES.length]); }, function () {});
    });
  });
  // clicking Print, Contrast, the hotline or the screenshots' arrow plays the same tone, just below the piano's range
  ['.print-btn', '.a11y-btn', '.tel-link', '.tel-number', '.mail-link', '.mail-address', '.tel-big', '.shots-next'].forEach(function (selector) {
    var button = document.querySelector(selector);
    if (!button) return; // the big hotline is commented out in the HTML for now
    function sound() { wake().then(function () { note(196.00); }, function () {}); }
    // on press rather than click, so Print's tone starts before the print dialog opens
    button.addEventListener('pointerdown', sound);
    button.addEventListener('keydown', function (e) {
      if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) sound();
    });
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  // the blinking line: the next saying after every third blink, or every 4 seconds
  // when motion is reduced and nothing blinks
  (function () {
    function next(el) {
      var says = el.children, i = [].indexOf.call(says, el.querySelector('.on'));
      says[i].classList.remove('on');
      says[i].setAttribute('aria-hidden', 'true');
      i = (i + 1) % says.length;
      says[i].classList.add('on');
      says[i].removeAttribute('aria-hidden');
    }
    document.querySelector('.ticker').addEventListener('animationiteration', function (e) {
      if (!e.target.classList.contains('blink')) return;
      e.target.blinks = (e.target.blinks || 0) + 1;
      if (e.target.blinks % 3 === 0) next(e.target);
    });
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInterval(function () { [].forEach.call(document.querySelectorAll('.blink'), next); }, 4000);
    }
  })();

  // a random number of voicemails (2 to 99) and text messages (1 to 40) on each visit,
  // set before the ticker is copied; more keep coming in while the page is open
  (function () {
    var inbox = [
      { selector: '.voicemails', one: 'voicemail', many: 'voicemails', count: 2 + Math.floor(Math.random() * 98), wait: [20, 60] },
      { selector: '.texts', one: 'text message', many: 'text messages', count: 1 + Math.floor(Math.random() * 40), wait: [6, 25] }
    ];
    function write(box) {
      var text = 'You have ' + box.count + ' ' + (box.count === 1 ? box.one : box.many);
      [].forEach.call(document.querySelectorAll(box.selector), function (el) { el.textContent = text; });
    }
    function later(box) { // the next one arrives a random number of seconds from now
      var s = box.wait[0] + Math.random() * (box.wait[1] - box.wait[0]);
      setTimeout(function () { box.count++; write(box); size(); later(box); }, s * 1000);
    }
    inbox.forEach(function (box) { write(box); later(box); });
  })();
  // a random cover colour is "viral" on each visit: never the same one twice in a row,
  // and never the colour the page opened in
  (function () {
    var colors = ['Cream (#F8F3ED)', 'Terracotta (#C55444)', 'Teal (#64B5B6)', 'Mist (#D6E4E4)', 'Blue (#0203FD)', 'Green (#14FE09)', 'Sky Blue (#6BCAE8)', 'Pink (#FB8CF5)', 'Navy (#354A9B)', 'Sand (#F2D18C)', 'Black (#151610)', 'Gray (#888282)', 'Purple (#614A90)', 'Lime (#D2FC3A)', 'Azure (#34A8FF)', 'Red (#FF3D3E)'];
    var last = null, page = getComputedStyle(document.documentElement).getPropertyValue('--outer').trim().toUpperCase();
    try { last = localStorage.getItem('hm-viral'); } catch (e) {}
    colors = colors.filter(function (c) { return c !== last && (!page || c.indexOf(page) < 0); });
    var color = colors[Math.floor(Math.random() * colors.length)];
    try { localStorage.setItem('hm-viral', color); } catch (e) {}
    var el = document.querySelector('.viral');
    if (!el) return; // commented out in the HTML for now
    el.textContent = color + ' is viral';
    el.hidden = false;
  })();

  // morning, afternoon or evening where the visitor is
  (function () {
    function part() {
      var h = new Date().getHours();
      var text = 'It\u2019s currently ' + (h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : 'evening');
      [].forEach.call(document.querySelectorAll('.weather'), function (el) { el.textContent = text; });
      size();
    }
    part();
    setInterval(part, 60000);
  })();

  // the big telephone fades in when it is scrolled to, and again each time it is
  (function () {
    if (!window.IntersectionObserver) return;
    var tel = document.querySelector('.tel-big');
    if (!tel) return;
    tel.classList.add('fades');
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.intersectionRatio >= 0.5) tel.classList.add('seen');
        else if (!e.isIntersecting) tel.classList.remove('seen');
      });
    }, { threshold: [0, 0.5] }).observe(tel);
  })();

  // the last screenshot: the sidewalk clip, dithered frame by frame like the other
  // screenshots. Light pixels take the page colour; dark pixels take the text colour
  // at the same 38% the other screenshots are faded to
  (function () {
    var video = document.querySelector('video.clip'), shot = document.querySelector('.clip-shot');
    if (!video || !shot) return;
    var W = 375, H = 812, VH = 777; // the bottom of every screenshot is cropped off
    var canvas = shot.querySelector('canvas'), x = canvas.getContext('2d');
    var src = document.createElement('canvas');
    src.width = W; src.height = VH;
    var sx = src.getContext('2d', { willReadFrequently: true });
    var out = x.createImageData(W, H), err = new Float32Array(W * H);
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function rgb(css) { return (css.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number); }
    function draw() {
      if (video.readyState < 2) return;
      var dither = document.querySelector('.dither'), other = document.querySelector('.shot > span[role="img"]:not(.clip-shot)');
      var light = rgb(getComputedStyle(dither).backgroundColor), ink = rgb(getComputedStyle(other).backgroundColor);
      var dark = light.map(function (c, i) { return Math.round(c * 0.62 + ink[i] * 0.38); });
      sx.drawImage(video, 0, 0, W, VH);
      var px, d = out.data, i, n = W * H;
      // a page opened straight from disk can't read the video's pixels: show the clip as it is
      try { px = sx.getImageData(0, 0, W, VH).data; } catch (e) { shot.style.display = "none"; return; }
      for (i = 0; i < n; i++) err[i] = i < W * VH ? 0.15 + 0.85 * Math.min(1, px[i * 4] / 255 / 1.15) : 1;
      for (i = 0; i < n; i++) { // Floyd-Steinberg
        var v = err[i], on = v >= 0.5, e = v - (on ? 1 : 0), col = i % W, c = on ? light : dark;
        if (col < W - 1) err[i + 1] += e * 7 / 16;
        if (i + W < n) {
          if (col > 0) err[i + W - 1] += e * 3 / 16;
          err[i + W] += e * 5 / 16;
          if (col < W - 1) err[i + W + 1] += e / 16;
        }
        d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
      }
      x.putImageData(out, 0, 0);
    }
    if (video.requestVideoFrameCallback) {
      video.requestVideoFrameCallback(function frame() { draw(); video.requestVideoFrameCallback(frame); });
    } else {
      setInterval(function () { if (!video.paused) draw(); }, 100);
    }
    video.addEventListener('loadeddata', draw);
    // new colours (a theme, Contrast) redraw it even while it is paused
    new MutationObserver(function () { setTimeout(draw, 0); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
    // loads with the page (some phones ignore preload, so it is asked for here too);
    // plays only near the screen, and holds on its first frame when motion is reduced
    if (video.readyState < 2) video.load();
    function show(near) {
      if (still) return;
      if (near) video.play().catch(function () {}); else video.pause();
    }
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) { show(entries[entries.length - 1].isIntersecting); }, { rootMargin: '50%' }).observe(shot);
    } else show(true);
  })();

  // the footer ticker: enough copies of the set to fill the window
  function size() {
    var row = document.querySelector('.ticker'), set = row.querySelector('.ticker-set');
    var width = set.getBoundingClientRect().width;
    if (!width) return;
    row.style.setProperty('--set', width + 'px');
    row.style.animationDuration = width / 45 + 's'; // 45px a second
    while (row.children.length * width < row.parentNode.clientWidth + width) row.appendChild(copy(set));
  }
  function copy(set) { // works like the original, but screen readers and the Tab key skip it
    var c = set.cloneNode(true);
    c.classList.add('copy');
    c.setAttribute('aria-hidden', 'true');
    c.removeChild(c.querySelector('.print-note'));
    c.querySelector('.made-by').tabIndex = -1;
    ['.print-btn', '.a11y-btn', '.tel-link', '.tel-number', '.mail-link', '.mail-address'].forEach(function (selector) {
      var button = c.querySelector(selector), original = set.querySelector(selector);
      button.tabIndex = -1;
      button.addEventListener('pointerdown', function () { wake().then(function () { note(196.00); }, function () {}); });
      if (button.tagName === 'BUTTON') button.addEventListener('click', function () { original.click(); });
    });
    return c;
  }
  // Made by Bell Kiosk: a different drawing every 3 seconds
  var drawing = 0;
  setInterval(function () {
    drawing = (drawing + 1) % 10;
    document.querySelector('.ticker').style.setProperty('--bk', 'var(--bk-' + drawing + ')');
  }, 3000);

  // the temperature in the main city of the visitor's time zone, from Open-Meteo.
  // No location permission needed; if anything fails it just isn't shown.
  (function () {
    if (!window.fetch) return;
    var zone = '', place;
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var city = zone.indexOf('/') > 0 ? zone.split('/').pop().replace(/_/g, ' ') : '';
    if (!city || /^Etc\//.test(zone)) return;
    // Open-Meteo's weather codes (WMO) in plain words
    function sky(code, day) {
      return code <= 1 ? (day ? 'sunny' : 'clear') : code === 2 ? 'partly cloudy' : code === 3 ? 'cloudy' :
        code <= 48 ? 'foggy' : code <= 57 ? 'drizzling' : code <= 67 ? 'raining' : code <= 77 ? 'snowing' :
        code <= 82 ? 'raining' : code <= 86 ? 'snowing' : 'stormy';
    }
    function show(selector, text) {
      [].forEach.call(document.querySelectorAll(selector), function (el) { el.textContent = text; el.hidden = false; });
    }
    function get(url) { return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
    function update() {
      var f = /^en-US/.test(navigator.language || '');
      (place ? Promise.resolve(place) : get('https://geocoding-api.open-meteo.com/v1/search?count=10&name=' + encodeURIComponent(city)).then(function (d) {
        return place = (d.results || []).filter(function (r) { return r.timezone === zone; })[0];
      })).then(function (p) {
        if (!p) return;
        return get('https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code,is_day&latitude=' + p.latitude + '&longitude=' + p.longitude +
          '&temperature_unit=' + (f ? 'fahrenheit' : 'celsius')).then(function (d) {
          var t = Math.round(d.current.temperature_2m);
          show('.temp', t + '\u00b0' + (f ? 'F' : 'C') + ' and ' + sky(d.current.weather_code, d.current.is_day) + ' in ' + city);
          size();
        });
      }).catch(function () {});
    }
    update();
    setInterval(update, 30 * 60000);
  })();

  window.addEventListener('resize', size);
  window.addEventListener('load', size);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);

  // screenshot strip: edge fades and the arrow
  var strip = document.querySelector('.shots');
  var arrow = document.querySelector('.shots-next');
  function edges() {
    var max = strip.scrollWidth - strip.clientWidth;
    var end = strip.scrollLeft >= max - 2;
    strip.classList.toggle('at-start', strip.scrollLeft <= 2);
    strip.classList.toggle('at-end', end);
    arrow.hidden = max <= 2;
    arrow.classList.toggle('back', end);
    arrow.setAttribute('aria-label', end ? 'Back to first screenshot' : 'Next screenshot');
  }
  strip.addEventListener('scroll', edges, { passive: true });
  window.addEventListener('resize', edges);
  window.addEventListener('load', edges);
  edges();
  // the arrow and a click on any screenshot both move to the next one
  strip.addEventListener('click', advance);
  arrow.addEventListener('click', advance);

  // FAQs: the same tone as the screenshots' arrow when one is opened or closed.
  // listens for presses, not the toggle event, so printing (which opens every FAQ) stays silent
  [].forEach.call(document.querySelectorAll('.faqs summary'), function (summary) {
    function sound() { wake().then(function () { note(196.00); }, function () {}); }
    summary.addEventListener('pointerdown', sound);
    summary.addEventListener('keydown', function (e) {
      if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) sound();
    });
  });
  function advance() {
    var to = 0;
    if (!strip.classList.contains('at-end')) {
      var shots = strip.children;
      var room = parseFloat(getComputedStyle(strip).paddingLeft) || 0; // the shadow room
      to = strip.scrollWidth;
      for (var i = 0; i < shots.length; i++) {
        var left = shots[i].offsetLeft - strip.offsetLeft - room;
        if (!shots[i].hidden && left > strip.scrollLeft + 2) { to = left; break; }
      }
    }
    strip.scrollTo({ left: to, behavior: 'smooth' });
  }

  document.querySelector('.print-btn').addEventListener('click', function () { window.print(); });

  // the printed page says when it was printed, in the visitor's own time
  function stamp() {
    document.getElementById('print-date').textContent = ' from ' +
      new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
  }
  stamp();
  window.addEventListener('beforeprint', stamp);

  // the second printed page: every cover colour combination, then two unlabelled
  // covers to finish the last row
  var coverGrid = document.getElementById('cover-grid');
  for (var n = 0; n < hmThemes.count + 2; n++) {
    var tile = document.createElement('div');
    tile.className = 'cover';
    tile.appendChild(document.createElement('i'));
    if (n < hmThemes.count) {
      hmThemes.paint(tile, n);
    } else {
      tile.style.setProperty('--outer-label', '""');
      tile.style.setProperty('--inner-label', '""');
    }
    coverGrid.appendChild(tile);
  }

  // Accessible toggle: white on black, with the cover's colours written out
  var a11yBtn = document.querySelector('.a11y-btn');
  function a11y(on) {
    document.documentElement.classList.toggle('a11y', on);
    a11yBtn.setAttribute('aria-pressed', on);
    try { localStorage.setItem('hm-a11y', on ? '1' : '0'); } catch (e) {}
    bar();
  }
  a11yBtn.setAttribute('aria-pressed', document.documentElement.classList.contains('a11y'));
  a11yBtn.addEventListener('click', function () {
    a11y(!document.documentElement.classList.contains('a11y'));
  });

  // printing: open every FAQ so the answers are on paper, then put them back
  var closedFaqs = [];
  window.addEventListener('beforeprint', function () {
    closedFaqs = [].filter.call(document.querySelectorAll('.faqs details'), function (d) { return !d.open; });
    closedFaqs.forEach(function (d) { d.open = true; });
  });
  window.addEventListener('afterprint', function () {
    closedFaqs.forEach(function (d) { d.open = false; });
    closedFaqs = [];
  });
})();
