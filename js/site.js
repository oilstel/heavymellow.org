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
  // at the same 38% the other screenshots are faded to.
  // Drawn with WebGL against a blue-noise pattern, so the page never reads the video's
  // pixels back (Safari's fingerprinting protection adds noise to that). Browsers
  // without WebGL get the same look worked out in JavaScript instead
  (function () {
    var video = document.querySelector('video.clip'), shot = document.querySelector('.clip-shot');
    if (!video || !shot) return;
    var W = 375, H = 812, VH = 777; // the bottom of every screenshot is cropped off
    var canvas = shot.querySelector('canvas');
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function rgb(css) { return (css.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number); }
    function colours() { // [light, dark], 0-255
      var dither = document.querySelector('.dither'), other = document.querySelector('.shot > span[role="img"]:not(.clip-shot)');
      var light = rgb(getComputedStyle(dither).backgroundColor), ink = rgb(getComputedStyle(other).backgroundColor);
      return [light, light.map(function (c, i) { return Math.round(c * 0.62 + ink[i] * 0.38); })];
    }
    // a page opened straight from disk can't use the video's pixels: show the clip as it is
    function plain() { shot.style.display = 'none'; }

    function webgl() {
      var gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
      if (!gl) return null;
      // 64 x 64 blue noise: each pixel's rank, 0-255 (void and cluster)
      var NOISE = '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';
      var FRAG = [
        '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
        'uniform sampler2D video, noise;',
        'uniform vec3 light, dark;',
        'void main() {',
        '  vec2 p = floor(gl_FragCoord.xy);',
        '  float y = ' + (H - 1) + '.0 - p.y;', // rows counted from the top
        '  float v = 1.0;',
        '  if (y < ' + VH + '.0) {',
        '    v = texture2D(video, vec2((p.x + 0.5) / ' + W + '.0, (y + 0.5) / ' + VH + '.0)).r;',
        '    v = 0.15 + 0.85 * min(1.0, v / 1.15);', // the same levels as the print image
        '  }',
        '  float t = (texture2D(noise, (vec2(p.x, y) + 0.5) / 64.0).r * 255.0 + 0.5) / 256.0;',
        '  gl_FragColor = vec4(v > t ? light : dark, 1.0);',
        '}'
      ].join('\n');
      var VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
      var prog, uLight, uDark, videoTex;
      function shader(type, src) {
        var sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
      }
      function texture(unit, filter, wrap) {
        var t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        return t;
      }
      function setup() {
        prog = gl.createProgram();
        gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
        gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        var a = gl.getAttribLocation(prog, 'a');
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        var bytes = atob(NOISE), noise = new Uint8Array(bytes.length);
        for (var i = 0; i < bytes.length; i++) noise[i] = bytes.charCodeAt(i);
        texture(1, gl.NEAREST, gl.REPEAT);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 64, 64, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, noise);
        videoTex = texture(0, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.uniform1i(gl.getUniformLocation(prog, 'video'), 0);
        gl.uniform1i(gl.getUniformLocation(prog, 'noise'), 1);
        uLight = gl.getUniformLocation(prog, 'light');
        uDark = gl.getUniformLocation(prog, 'dark');
        gl.viewport(0, 0, W, H);
        return true;
      }
      if (!setup()) return null;
      var ready = true;
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; });
      canvas.addEventListener('webglcontextrestored', function () { ready = setup(); draw(); });
      function draw() {
        if (!ready || video.readyState < 2) return;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, videoTex);
        try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); } catch (e) { plain(); return; }
        var c = colours();
        gl.uniform3f(uLight, c[0][0] / 255, c[0][1] / 255, c[0][2] / 255);
        gl.uniform3f(uDark, c[1][0] / 255, c[1][1] / 255, c[1][2] / 255);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      return draw;
    }

    function script() { // Floyd-Steinberg, in JavaScript
      var x = canvas.getContext('2d');
      var src = document.createElement('canvas');
      src.width = W; src.height = VH;
      var sx = src.getContext('2d', { willReadFrequently: true });
      var out = x.createImageData(W, H), err = new Float32Array(W * H);
      return function draw() {
        if (video.readyState < 2) return;
        var c = colours(), light = c[0], dark = c[1];
        sx.drawImage(video, 0, 0, W, VH);
        var px, d = out.data, i, n = W * H;
        try { px = sx.getImageData(0, 0, W, VH).data; } catch (e) { plain(); return; }
        for (i = 0; i < n; i++) err[i] = i < W * VH ? 0.15 + 0.85 * Math.min(1, px[i * 4] / 255 / 1.15) : 1;
        for (i = 0; i < n; i++) {
          var v = err[i], on = v >= 0.5, e = v - (on ? 1 : 0), col = i % W, k = on ? light : dark;
          if (col < W - 1) err[i + 1] += e * 7 / 16;
          if (i + W < n) {
            if (col > 0) err[i + W - 1] += e * 3 / 16;
            err[i + W] += e * 5 / 16;
            if (col < W - 1) err[i + W + 1] += e / 16;
          }
          d[i * 4] = k[0]; d[i * 4 + 1] = k[1]; d[i * 4 + 2] = k[2]; d[i * 4 + 3] = 255;
        }
        x.putImageData(out, 0, 0);
      };
    }

    var draw = webgl() || script();
    if (video.requestVideoFrameCallback) {
      video.requestVideoFrameCallback(function frame() { draw(); video.requestVideoFrameCallback(frame); });
    } else {
      setInterval(function () { if (!video.paused) draw(); }, 100);
    }
    video.addEventListener('loadeddata', draw);
    video.addEventListener('seeked', draw);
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

  // Email signup: sends the address to the Google Sheet's script without leaving the page.
  // The script answers without CORS headers, so the reply can't be read: a sent request counts as done.
  (function () {
    var form = document.querySelector('.signup');
    if (!form || !window.fetch || !window.URLSearchParams) return; // otherwise the form posts normally
    var msg = form.querySelector('.signup-msg');
    var button = form.querySelector('button');
    var opened = Date.now(); // the sheet's script drops signups sent within seconds of the page opening
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (button.disabled) return;
      wake().then(function () { note(196.00); }, function () {});
      button.disabled = true;
      form.classList.add('sending'); // hides the field and button while it sends
      msg.innerHTML = 'Sending<span class="dots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>';
      fetch(form.action, {
        method: 'POST',
        mode: 'no-cors',
        body: new URLSearchParams({
          email: form.email.value,
          website: form.website.value,
          page: location.href,
          t: String(Date.now() - opened)
        })
      }).then(function () {
        form.classList.remove('sending');
        form.classList.add('done');
        msg.textContent = 'Thanks! You’re on the list ♥';
      }, function () {
        button.disabled = false;
        form.classList.remove('sending');
        msg.textContent = 'That didn’t go through. Try again?';
      });
    });
  })();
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
