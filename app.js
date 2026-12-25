/* Written in old-style JavaScript on purpose, so an old iPad can run it. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var page = document.body.getAttribute('data-page');
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null;
  function T(t) { return window.LITE ? LITE.t(t) : t; } // English when the light version is switched to English
  function say(t) { $('status').textContent = T(t); }

  function post(url, body, type, done) {
    if (window.LITE) { LITE.post(url, body, type, done); return; } // inside the phone app
    var x = new XMLHttpRequest();
    x.open('POST', url);
    x.timeout = 90000;
    if (type) x.setRequestHeader('Content-Type', type);
    x.onload = function () {
      var d = null;
      try { d = JSON.parse(x.responseText); } catch (e) {}
      done(x.status, d);
    };
    x.onerror = x.ontimeout = function () { done(0, null); };
    x.send(body);
  }

  // Must be called straight from a tap, or iPads keep the sound off
  function wake() {
    if (!AC || window.LITE) return;
    if (!ctx) ctx = new AC();
    if (ctx.state !== 'running' && ctx.resume) ctx.resume();
    var b = ctx.createBufferSource();
    b.buffer = ctx.createBuffer(1, 1, 22050);
    b.connect(ctx.destination);
    b.start(0);
  }

  function getMic(ok, fail) {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia || !AC) { fail('none'); return; }
    md.getUserMedia({ audio: true }).then(ok, function (e) { fail(e && e.name); });
  }

  function toWav(chunks, rate) {
    var n = 0, i, j;
    for (i = 0; i < chunks.length; i++) n += chunks[i].length;
    var all = new Float32Array(n), at = 0;
    for (i = 0; i < chunks.length; i++) { all.set(chunks[i], at); at += chunks[i].length; }
    var step = rate / 16000, len = Math.floor(n / step), v = new DataView(new ArrayBuffer(44 + len * 2));
    function s(o, t) { for (var k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); }
    s(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, len * 2, true);
    for (i = 0; i < len; i++) {
      var a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step)), sum = 0;
      for (j = a; j < b && j < n; j++) sum += all[j];
      var x = Math.max(-1, Math.min(1, sum / (b - a)));
      v.setInt16(44 + i * 2, x * 32767, true);
    }
    return v.buffer;
  }

  // Records until the person goes quiet, taps again, or 25 seconds pass
  function record(stream, finished, level) {
    var src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1);
    var chunks = [], heard = false, quiet = 0, total = 0, peak = 0, floor = 0.01, over = false;
    function stop() {
      if (over) return;
      over = true;
      node.disconnect(); src.disconnect();
      stream.getTracks().forEach(function (t) { t.stop(); });
      finished(toWav(chunks, ctx.sampleRate), peak, heard);
    }
    node.onaudioprocess = function (e) {
      if (over) return;
      var d = e.inputBuffer.getChannelData(0), sum = 0, i, secs = d.length / ctx.sampleRate;
      for (i = 0; i < d.length; i++) sum += d[i] * d[i];
      var loud = Math.sqrt(sum / d.length);
      chunks.push(new Float32Array(d));
      total += secs;
      if (level) level(loud);
      if (loud > peak) peak = loud;
      if (total < 0.4) floor = Math.min(0.03, Math.max(0.006, loud));
      if (loud > floor * 2) { heard = true; quiet = 0; } else quiet += secs;
      if ((heard && quiet > 1.8) || (!heard && total > 9) || total > 25) stop();
    };
    src.connect(node); node.connect(ctx.destination);
    return stop;
  }

  if (page === 'login') {
    $('login').onsubmit = function (e) {
      e.preventDefault();
      post('/login', $('code').value, 'text/plain', function (st) {
        if (st === 200) location.reload();
        else say(st === 429 ? 'Too many tries. Wait 10 minutes.' : st === 401 ? 'Wrong code. Try again.' : 'Cannot reach the Mac.');
      });
    };
    return;
  }

  if (page === 'check') {
    var ua = navigator.userAgent, ver = (/Version\/([\d.]+)/.exec(ua) || [])[1] || 'unknown';
    var report = {
      'Safari version': ver,
      'Secure page': window.isSecureContext === false ? 'No' : 'Yes',
      'Can use microphone': navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? 'Yes' : 'No - use typing',
      'Can play sound': AC ? 'Yes' : 'No',
      'Screen': screen.width + ' x ' + screen.height,
      'Microphone test': 'Not tested yet'
    };
    var show = function () {
      var t = $('results'), k, r;
      t.textContent = '';
      for (k in report) { r = t.insertRow(-1); r.insertCell(0).textContent = k; r.insertCell(1).textContent = report[k]; }
      post('/report', JSON.stringify(report), 'application/json', function () {});
    };
    show();
    $('run').onclick = function () {
      wake();
      say('Say something...');
      getMic(function (stream) {
        record(stream, function (wav, peak) {
          report['Microphone test'] = peak > 0.01 ? 'Works' : 'Too quiet';
          show();
          say('You should hear yourself now.');
          ctx.decodeAudioData(wav, function (b) { var s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); }, function () { say('Sound did not play.'); });
        });
      }, function (why) { report['Microphone test'] = 'Failed: ' + why; show(); say(why === 'NotAllowedError' ? 'Tap Allow when it asks for the microphone.' : 'The microphone does not work here.'); });
    };
    $('cityform').onsubmit = function (e) {
      e.preventDefault();
      post('/city', JSON.stringify({ city: $('city').value }), 'application/json', function (st, d) { say(st === 200 ? 'Saved: ' + (d.city || 'no city') : 'Could not save.'); });
    };
    return;
  }

  // ----- talking page -----
  var btn = $('talk'), state = 'idle', stopRec = null, playing = null, last = null, turn = 0, asking = false, screen_ = 'home';
  var VEN = { idle: 'Tap the circle to speak', listening: 'Listening…', thinking: 'Translating…' }, VHI = { idle: 'गोला दबाकर बोलिए', listening: 'मैं सुन रहा हूँ…', thinking: 'अनुवाद कर रहा हूँ…' };
  var trFrom = ''; // set while the voice screen is being used to translate
  var MORE = { translate: 'अनुवाद · Translate', weather: 'पूरा मौसम देखिए', games: 'खेल चुनिए', joke: 'एक और चुटकुला' };
  var voiceOn = false, call = 0, meter = null, micLevel = 0;
  var VOICE = { idle: 'गोला दबाकर बोलिए', listening: 'मैं सुन रहा हूँ…', thinking: 'सोच रहा हूँ…', speaking: 'साथी बोल रहा है' };
  var LABEL = { idle: 'बोलिए', listening: 'सुन रहा हूँ', thinking: 'रुकिए', speaking: 'बंद करें' };
  var HINT = { idle: 'बटन दबाकर बोलिए', listening: 'अब अपना सवाल बोलिए', thinking: 'सोच रहा हूँ', speaking: 'आवाज़ रोकने के लिए दबाइए' };
  function set(s, hint) { state = s; btn.className = s; btn.textContent = T(LABEL[s]); say(hint || HINT[s]); if (voiceOn) $('vstate').textContent = hint || (trFrom === 'en' ? VEN : trFrom ? VHI : VOICE)[s] || ''; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = T(text); if (tag === 'button') e.type = 'button'; return e; }
  function remember(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  var muted = remember('mute') === '1';
  function showMute() { $('mute').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.500L12 18.500v-13L7.500 9.500z"/>' + (muted ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>') + '</svg>'; }
  showMute();
  $('mute').onclick = function () { muted = !muted; remember('mute', muted ? '1' : '0'); showMute(); if (muted && state === 'speaking') hush(); };
  var sizes = ['', 'big', 'huge'], size = +(remember('size') || 1);
  function showSize() { document.documentElement.className = sizes[size]; }
  showSize();
  $('bigger').onclick = function () { size = (size + 1) % 3; remember('size', size); showSize(); };
  function tick() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes();
    $('clock').textContent = (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m;
    $('hello').textContent = T(h >= 4 && h < 12 ? 'सुप्रभात' : 'नमस्ते');
  }
  tick(); setInterval(tick, 10000);

  function go(name) {
    screen_ = name;
    ['home', 'chat', 'weather', 'games', 'play', 'translate', 'msg'].forEach(function (n) { $('s-' + n).hidden = n !== name; });
    $('home').hidden = name === 'home';
    $('lang').hidden = !window.LITE || name !== 'home';
    $('foot').hidden = name === 'games' || name === 'play' || name === 'translate'; // nothing in the way of a game
    document.body.className = name === 'home' || name === 'chat' ? 'app' : 'app compact';
    window.scrollTo(0, 0);
  }
  $('home').onclick = function () { if (state === 'speaking') hush(); go('home'); };

  function play(audio) {
    if (window.LITE) {
      if (!audio || (muted && !audio.m)) { set('idle'); return; }
      var me = ++turn; set('speaking');
      LITE.speak(audio, function () { if (me === turn) set('idle'); });
      return;
    }
    if (!audio || !ctx || muted) { if (state !== 'listening') set('idle'); return; }
    if (playing) { try { playing.stop(0); } catch (e) {} playing = null; }
    var bin = atob(audio), a = new Uint8Array(bin.length), i, mine = ++turn;
    for (i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    set('speaking');
    ctx.decodeAudioData(a.buffer, function (b) {
      if (mine !== turn) return;
      playing = ctx.createBufferSource();
      playing.buffer = b;
      if (!meter && ctx.createAnalyser) { meter = ctx.createAnalyser(); meter.fftSize = 512; meter.connect(ctx.destination); }
      playing.connect(meter || ctx.destination);
      playing.onended = function () { if (mine === turn) { playing = null; set('idle'); spoken(); } };
      playing.start(0);
    }, function () { if (mine === turn) set('idle'); });
  }
  function hush() { turn++; if (window.LITE) LITE.stop(); if (playing) { try { playing.stop(0); } catch (e) {} playing = null; } set('idle'); }
  // Read something on the screen aloud
  function tell(text) {
    if (muted || state === 'listening' || state === 'thinking') return;
    if (state === 'speaking') hush();
    var mine = ++turn;
    post('/say', JSON.stringify({ text: T(text) }), 'application/json', function (st, d) {
      if (mine === turn && st === 200 && state === 'idle') play(d.audio);
    });
  }

  function bubble(who, text) {
    var b = el('div', 'bub ' + who, text), c = $('chat');
    c.appendChild(b);
    while (c.children.length > 20) c.removeChild(c.firstChild);
    return b;
  }
  function toEnd() { window.scrollTo(0, document.body.scrollHeight); }

  // ----- full-screen voice -----
  function openVoice(from) {
    trFrom = from || ''; $('vclose').textContent = trFrom ? 'बंद करें · Close' : 'बंद करें';
    voiceOn = true; call++;
    $('voice').hidden = false;
    document.documentElement.style.overflow = 'hidden';
    $('vq').textContent = $('va').textContent = ''; $('vmore').hidden = true;
    set('idle', ' ');
    orb();
    listenNow();
  }
  function closeVoice() {
    voiceOn = false; call++; asking = false; trFrom = '';
    $('voice').hidden = true;
    document.documentElement.style.overflow = '';
    if (stopRec) { var f = stopRec; stopRec = null; f(); }
    if (state !== 'thinking') hush();
  }
  function listenNow() {
    var mine = call;
    if (state !== 'idle' || asking) return;
    turn++; asking = true;
    getMic(function (stream) {
      if (mine !== call) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      asking = false;
      set('listening');
      stopRec = record(stream, function (wav, peak, heard) {
        stopRec = null; micLevel = 0;
        if (mine !== call) return;
        if (!heard) { set('idle'); return; } // nobody spoke: wait quietly for a tap
        if (trFrom) translate(wav, 'audio/wav', trFrom); else ask(wav, 'audio/wav');
      }, function (l) { micLevel = Math.min(1, l * 9); });
    }, function (why) {
      if (mine !== call) return;
      asking = false;
      $('typeform').hidden = false; // typing is ready behind this screen
      if (trFrom) { closeVoice(); $('trmsg').textContent = 'माइक बंद है, यहाँ लिखिए · The microphone is off, type here'; return; }
      set('idle', 'माइक बंद है');
      $('va').textContent = why === 'NotAllowedError' ? 'माइक की इजाज़त दीजिए। या “बंद करें” दबाकर, लिखकर पूछिए।' : 'यहाँ माइक नहीं चल रहा। “बंद करें” दबाकर, लिखकर पूछिए।';
    });
  }
  // After an answer, listen again so it feels like a conversation
  function spoken() { var mine = call; if (voiceOn) setTimeout(function () { if (voiceOn && mine === call) listenNow(); }, 500); }
  $('orbbtn').onclick = function () {
    wake();
    if (state === 'speaking') { hush(); listenNow(); } else if (state === 'listening') { if (stopRec) stopRec(); } else listenNow();
  };
  $('vclose').onclick = closeVoice;
  document.addEventListener('visibilitychange', function () { if (document.hidden && voiceOn) closeVoice(); });

  function orb() {
    var c = $('orb'), g = c.getContext('2d'), size = c.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1);
    var t = 0, level = 0, then = 0, data = new Uint8Array(256), mine = call;
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    c.width = c.height = size * dpr;
    function blob(R, wob, phase) {
      g.beginPath();
      for (var i = 0; i <= 72; i++) {
        var a = i / 72 * Math.PI * 2;
        var d = R * (1 + wob * (Math.sin(a * 3 + phase) * 0.5 + Math.sin(a * 2 - phase * 1.4) * 0.35 + Math.sin(a * 5 + phase * 0.7) * 0.15));
        g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
      }
      g.closePath();
    }
    function light(x, y, r, colour) {
      var f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, 'rgba(' + colour + ',0.95)'); f.addColorStop(1, 'rgba(' + colour + ',0)');
      g.fillStyle = f; g.fillRect(-size, -size, size * 2, size * 2);
    }
    function frame(now) {
      if (!voiceOn || mine !== call) return;
      requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - then) / 1000 || 0), want = 0, i, sum = 0;
      then = now;
      if (state === 'listening') want = micLevel;
      else if (state === 'speaking' && meter) {
        meter.getByteTimeDomainData(data);
        for (i = 0; i < 256; i++) sum += Math.abs(data[i] - 128);
        want = Math.min(1, sum / 256 / 22);
      } else if (state === 'thinking') want = 0.25 + 0.15 * Math.sin(now / 260);
      level += (want - level) * (want > level ? 0.35 : 0.1);
      t += dt * (calm ? 0.3 : state === 'thinking' ? 2.6 : 0.8 + level * 2.5);
      var R = size * 0.32 * (1 + 0.02 * Math.sin(now / 1100) + level * 0.2), wob = calm ? 0.01 : 0.025 + level * 0.09;
      g.setTransform(dpr, 0, 0, dpr, size / 2 * dpr, size / 2 * dpr);
      g.clearRect(-size, -size, size * 2, size * 2);
      var halo = g.createRadialGradient(0, 0, R * 0.8, 0, 0, size * 0.5);
      halo.addColorStop(0, 'rgba(77,148,255,' + (0.35 + level * 0.35) + ')'); halo.addColorStop(1, 'rgba(77,148,255,0)');
      g.fillStyle = halo; g.fillRect(-size / 2, -size / 2, size, size);
      g.fillStyle = 'rgba(125,180,255,0.22)'; blob(R * (1.07 + level * 0.06), wob * 1.6, -t * 1.2); g.fill();
      g.save();
      blob(R, wob, t); g.clip();
      g.fillStyle = '#1550c4'; g.fillRect(-size, -size, size * 2, size * 2);
      light(Math.cos(t) * R * 0.5, Math.sin(t * 1.2) * R * 0.5, R * 1.2, '94,190,255');
      light(Math.cos(t * 0.8 + 2.4) * R * 0.6, Math.sin(t + 2) * R * 0.6, R * 0.95, '235,246,255');
      light(Math.cos(t * 1.1 + 4.2) * R * 0.7, Math.sin(t * 0.7 + 4) * R * 0.7, R, '30,70,190');
      g.restore();
    }
    requestAnimationFrame(frame);
  }

  function ask(body, type, shown) {
    var voice = voiceOn ? call : 0;
    set('thinking');
    var mine;
    if (shown) { go('chat'); mine = bubble('me', shown); toEnd(); }
    $('again').hidden = true;
    post('/ask', body, type, function (st, d) {
      if (st === 401) { location.reload(); return; }
      go('chat');
      if (st !== 200 || !d) { bubble('ai', 'मैक से बात नहीं हो पा रही। थोड़ी देर बाद कोशिश कीजिए।'); if (voiceOn) $('va').textContent = 'मैक से बात नहीं हो पा रही। थोड़ी देर बाद कोशिश कीजिए।'; set('idle'); toEnd(); return; }
      if (!mine && d.question) bubble('me', d.question);
      var b = bubble('ai', d.answer), more;
      var en = el('button', 'plain', 'English');
      en.onclick = function () { // show this answer in English under the Hindi
        en.disabled = true; en.textContent = '…';
        post('/translate/hi', JSON.stringify({ text: d.answer }), 'application/json', function (st2, t) {
          if (st2 !== 200 || !t.result) { en.disabled = false; en.textContent = 'English'; return; }
          b.replaceChild(el('p', 'eng', t.result), en); toEnd();
        });
      };
      b.appendChild(en);
      if (d.show) {
        more = el('button', '', MORE[d.show]);
        more.onclick = function () { wake(); if (state === 'speaking') hush(); if (d.show === 'weather') weather(d.city); else if (d.show === 'translate') go('translate'); else if (d.show === 'joke') askText('एक और चुटकुला सुनाओ'); else go('games'); };
        b.appendChild(more);
      }
      last = d.audio;
      $('again').hidden = !last;
      set('idle');
      toEnd();
      if (voice && voice !== call) return; // they closed the voice screen while waiting
      if (voice) {
        $('vq').textContent = d.question ? 'आपने कहा: ' + d.question : '';
        $('va').textContent = d.answer;
        $('vtext').scrollTop = 0;
        $('vmore').hidden = !d.show;
        if (d.show) {
          $('vmore').textContent = MORE[d.show];
          $('vmore').onclick = d.show === 'joke' ? function () { // next joke, still in voice mode
            wake(); if (state === 'listening' && stopRec) { var f = stopRec; stopRec = null; call++; voice = call; orb(); f(); set('idle'); } else if (state === 'speaking') hush();
            if (state === 'idle') { asking = false; turn++; ask(JSON.stringify({ text: 'एक और चुटकुला सुनाओ' }), 'application/json'); }
          } : function () { closeVoice(); more.onclick(); };
        }
      }
      play(last);
    });
  }

  btn.onclick = function () {
    if (window.LITE) { hush(); LITE.ask(); return; }
    if (state === 'speaking') { hush(); return; }
    if (state !== 'idle' || asking) return;
    wake();
    openVoice();
  };
  $('again').onclick = function () { if (state === 'idle') { wake(); play(last); } };
  $('showtype').onclick = function () { $('typeform').hidden = false; $('text').focus(); };
  function askText(t) { if (state === 'speaking') hush(); if (state !== 'idle') return; wake(); ask(JSON.stringify({ text: t }), 'application/json', t); }
  $('typeform').onsubmit = function (e) {
    e.preventDefault();
    var t = $('text').value.replace(/^\s+|\s+$/g, '');
    if (!t || state === 'listening' || state === 'thinking') return;
    $('text').blur(); $('text').value = '';
    askText(t);
  };
  $('t-story').onclick = function () { askText(['एक छोटी सी अच्छी कहानी सुनाओ', 'एक राजा की छोटी कहानी सुनाओ', 'एक जानवर की छोटी कहानी सुनाओ', 'एक मज़ेदार छोटी कहानी सुनाओ'][Math.floor(Math.random() * 4)]); };
  $('t-time').onclick = function () { askText('आज कौन सा दिन है और क्या समय है?'); };
  $('t-games').onclick = function () { wake(); go('games'); tell('कौन सा खेल खेलेंगे?'); };

  // ----- translate -----
  var trAudio = null;
  function translate(body, type, from) {
    var mine = call, viaVoice = voiceOn;
    set('thinking');
    $('trout').hidden = true;
    $('trmsg').textContent = 'अनुवाद कर रहा हूँ · Translating…';
    post('/translate/' + from, body, type, function (st, d) {
      if (st === 401) { location.reload(); return; }
      set('idle');
      if (viaVoice && mine !== call) { $('trmsg').textContent = ''; return; } // closed while waiting
      if (viaVoice) closeVoice();
      if (st !== 200 || !d) { $('trmsg').textContent = 'नहीं हो पाया, फिर कोशिश कीजिए · That did not work, try again'; return; }
      if (!d.result) { $('trmsg').textContent = 'सुनाई नहीं दिया, फिर बोलिए · I did not hear you, try again'; return; }
      $('trmsg').textContent = '';
      $('trl1').textContent = from === 'hi' ? 'हिंदी · Hindi' : 'English · अंग्रेज़ी';
      $('trl2').textContent = from === 'hi' ? 'English · अंग्रेज़ी' : 'हिंदी · Hindi';
      $('trt1').textContent = d.text; $('trt2').textContent = d.result;
      trAudio = d.audio; $('trout').hidden = false;
      if (screen_ === 'translate') play(trAudio);
    });
  }
  function trStart(from) { return function () { if (state === 'speaking') hush(); if (state !== 'idle' || asking) return; wake(); $('trmsg').textContent = ''; openVoice(from); }; }
  $('tr-hi').onclick = trStart('hi');
  $('tr-en').onclick = trStart('en');
  $('trplay').onclick = function () { wake(); if (state === 'speaking') hush(); else if (state === 'idle') play(trAudio); };
  $('trform').onsubmit = function (e) {
    e.preventDefault();
    var t = $('trtext').value.replace(/^\s+|\s+$/g, '');
    if (state === 'speaking') hush();
    if (!t || state !== 'idle') return;
    wake(); $('trtext').blur(); $('trtext').value = '';
    translate(JSON.stringify({ text: t }), 'application/json', /[\u0900-\u097F]/.test(t) ? 'hi' : 'en');
  };
  $('t-tr').onclick = function () { wake(); go('translate'); };
  $('t-joke').onclick = function () { $('g-joke').onclick(); };

  // ----- weather -----
  function face(code, day) {
    if (code >= 95) return '⛈';
    if (code >= 71 && code <= 77) return '❄️';
    if (code >= 51) return '🌧';
    if (code >= 45) return '🌫';
    if (code === 3) return '☁️';
    if (code === 2) return day === 0 ? '☁️' : '⛅';
    return day === 0 ? '🌙' : '☀️';
  }
  function chooseCity(title) {
    var w = $('wx'), box = el('div', 'cities');
    w.textContent = '';
    w.appendChild(el('h1', '', title || 'आप किस शहर में हैं?'));
    [['दिल्ली', 'Delhi'], ['मुंबई', 'Mumbai'], ['जयपुर', 'Jaipur'], ['लखनऊ', 'Lucknow'], ['चंडीगढ़', 'Chandigarh'], ['भोपाल', 'Bhopal'], ['पटना', 'Patna'], ['अहमदाबाद', 'Ahmedabad'], ['कोलकाता', 'Kolkata'], ['पुणे', 'Pune']].forEach(function (c) {
      var b = el('button', '', c[0]);
      b.onclick = function () { wake(); weather(c[1], true); };
      box.appendChild(b);
    });
    w.appendChild(box);
    var f = el('form'), i = el('input'), ok = el('button', 'small', 'ठीक है');
    f.style.marginTop = '20px';
    i.type = 'text'; i.maxLength = 60; i.placeholder = T('दूसरा शहर लिखिए'); ok.type = 'submit';
    f.appendChild(i); f.appendChild(ok); w.appendChild(f);
    f.onsubmit = function (e) { e.preventDefault(); if (i.value) { wake(); weather(i.value, true); } };
  }
  function weather(city, keep) {
    var w = $('wx');
    go('weather');
    w.textContent = '';
    w.appendChild(el('h1', '', 'मौसम देख रहा हूँ…'));
    post('/weather', JSON.stringify({ city: city || '' }), 'application/json', function (st, d) {
      if (st === 401) { location.reload(); return; }
      if (st !== 200 || !d || d.need === 'retry') { w.firstChild.textContent = T('अभी मौसम नहीं मिल रहा। थोड़ी देर बाद देखिए।'); return; }
      if (d.need) { chooseCity(city ? 'यह शहर नहीं मिला। फिर से चुनिए।' : ''); return; }
      if (keep) post('/city', JSON.stringify({ city: d.city }), 'application/json', function () {});
      drawWeather(d);
      if (screen_ === 'weather') tell(d.say);
    });
  }
  function drawWeather(d) {
    var w = $('wx'), now = el('div'), strip = el('div', 'strip'), rows = [];
    w.textContent = '';
    w.appendChild(el('h1', '', d.place));
    w.appendChild(now);
    function pick(i, speak) {
      var x = d.days[i];
      now.className = 'now';
      now.textContent = '';
      now.appendChild(el('div', 'face', i ? face(x.code) : face(d.code, d.day)));
      now.appendChild(el('div', 'deg', (i ? x.high : d.now) + '°'));
      now.appendChild(el('p', '', i ? x.name + ': ' + x.text : T('अभी') + ' ' + d.text));
      now.appendChild(el('p', '', T('दिन') + ' ' + x.high + '°   ' + T('रात') + ' ' + x.low + '°   ' + T('बारिश') + ' ' + x.rain + '%'));
      now.appendChild(el('p', '', x.advice));
      rows.forEach(function (r, k) { r.className = 'dayrow' + (k === i ? ' on' : ''); });
      if (speak) { wake(); window.scrollTo(0, 0); tell(i ? x.say : d.say); }
    }
    now.onclick = function () { wake(); for (var k = 0; k < rows.length; k++) if (/ on$/.test(rows[k].className)) tell(k ? d.days[k].say : d.say); };
    d.hours.forEach(function (h) {
      var c = el('div', 'hr', h.time);
      c.appendChild(document.createElement('br'));
      c.appendChild(el('i', '', face(h.code, h.day)));
      c.appendChild(el('b', '', h.temp + '°'));
      strip.appendChild(c);
    });
    w.appendChild(strip);
    d.days.forEach(function (x, i) {
      var r = el('button', 'dayrow');
      r.appendChild(el('i', '', face(x.code)));
      r.appendChild(el('span', '', x.name));
      r.appendChild(el('b', '', x.high + '°' + ''));
      r.onclick = function () { pick(i, true); };
      rows.push(r); w.appendChild(r);
    });
    var other = el('button', 'wide', 'दूसरा शहर');
    other.onclick = function () { if (state === 'speaking') hush(); chooseCity(); window.scrollTo(0, 0); };
    w.appendChild(other);
    pick(0, false);
  }
  $('t-weather').onclick = function () { wake(); weather(''); };

  // ----- games -----
  var restart = null, round = 0;
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function msg(t, quiet) { $('gmsg').textContent = T(t); if (!quiet) tell(t); }
  function start(title, fn) { wake(); restart = fn; $('gtitle').textContent = T(title); go('play'); fresh(); }
  function noJoke() { $('joke').hidden = $('gjoke').hidden = true; }
  function offerJoke() { $('gjoke').hidden = false; } // a treat after each game
  function tellJoke() {
    if (state === 'speaking') hush();
    wake();
    var mine = ++turn, r = round;
    post('/joke', '{}', 'application/json', function (st, d) {
      if (r !== round || st !== 200) return;
      $('joke').textContent = d.text; $('joke').hidden = false;
      if (mine === turn && state === 'idle') play(d.audio);
    });
  }
  $('gjoke').onclick = tellJoke;
  $('g-joke').onclick = function () { start('चुटकुला', function () { $('gmsg').textContent = ''; $('gnew').hidden = true; offerJoke(); tellJoke(); }); };
  function fresh() { round++; noJoke(); $('board').textContent = ''; $('gnew').hidden = false; restart(round); window.scrollTo(0, 0); }
  $('gnew').onclick = function () { wake(); fresh(); };

  $('g-pairs').onclick = function () { start('जोड़ी मिलाओ', pairs); };
  function pairs(id) {
    var pics = shuffle(['🌹', '🐘', '🍎', '🌙', '🚲', '🐟', '🌻', '🐄']).slice(0, 3), open = [], left = 3, busy = false;
    msg('दो एक जैसी तस्वीरें ढूँढिए');
    shuffle(pics.concat(pics)).forEach(function (p) {
      var c = el('button', 'card', '?');
      c.onclick = function () {
        if (busy || c.className !== 'card') return;
        wake();
        c.className = 'card up'; c.textContent = p; open.push(c);
        if (open.length < 2) return;
        if (open[0].textContent === open[1].textContent) {
          open[0].className = open[1].className = 'card done'; open = []; left--;
          if (!left) offerJoke();
          msg(left ? 'शाबाश! जोड़ी मिल गई' : 'बहुत बढ़िया! आप जीत गए');
        } else {
          busy = true;
          msg('कोई बात नहीं, फिर से', true);
          setTimeout(function () { if (id !== round) return; open.forEach(function (o) { o.className = 'card'; o.textContent = '?'; }); open = []; busy = false; }, 1800);
        }
      };
      $('board').appendChild(c);
    });
  }

  // first answer is the right one; they are shuffled when shown
  var QUIZ = [['भारत की राजधानी क्या है?', 'नई दिल्ली', 'मुंबई', 'कोलकाता'], ['हमारा राष्ट्रीय पक्षी कौन सा है?', 'मोर', 'तोता', 'कबूतर'],
    ['हमारा राष्ट्रीय पशु कौन सा है?', 'बाघ', 'हाथी', 'घोड़ा'], ['ताजमहल किस शहर में है?', 'आगरा', 'जयपुर', 'लखनऊ'],
    ['एक साल में कितने महीने होते हैं?', 'बारह', 'दस', 'चौदह'], ['हमारा राष्ट्रगान किसने लिखा?', 'रवींद्रनाथ टैगोर', 'प्रेमचंद', 'कबीर'],
    ['सूरज किस दिशा से उगता है?', 'पूरब', 'पश्चिम', 'दक्षिण'], ['गुलाबी शहर किसे कहते हैं?', 'जयपुर', 'भोपाल', 'पटना'],
    ['स्वतंत्रता दिवस कब होता है?', '15 अगस्त', '26 जनवरी', '2 अक्टूबर'], ['गांधी जयंती कब होती है?', '2 अक्टूबर', '14 नवंबर', '15 अगस्त']];
  $('g-quiz').onclick = function () { start('सवाल-जवाब', quiz); };
  function quiz(id) {
    var qs = shuffle(QUIZ.slice()).slice(0, 5), n = 0, score = 0;
    $('gnew').hidden = true;
    function next() {
      if (id !== round) return;
      $('board').textContent = '';
      if (n === qs.length) { $('gnew').hidden = false; offerJoke(); msg(T('खेल पूरा हुआ!') + ' ' + score + ' ' + T('सही जवाब')); return; }
      var q = qs[n++], done = false, btns = [], opts = shuffle(q.slice(1));
      $('gmsg').textContent = T(q[0]);
      tell(T(q[0]) + ' ' + opts.map(T).join(T('। या ')) + '?');
      opts.forEach(function (o) {
        var b = el('button', 'opt', o);
        b.onclick = function () {
          if (done) return;
          done = true; wake();
          btns.forEach(function (x) { if (x.textContent === T(q[1])) x.className = 'opt right'; });
          if (o === q[1]) { score++; msg('शाबाश! सही जवाब'); } else { b.className = 'opt wrong'; msg(T('सही जवाब है') + ' ' + T(q[1])); }
          var nx = el('button', 'wide go', n === qs.length ? 'पूरा हुआ' : 'अगला सवाल');
          nx.onclick = function () { wake(); next(); };
          $('board').appendChild(nx);
        };
        btns.push(b); $('board').appendChild(b);
      });
    }
    next();
  }

  $('g-xo').onclick = function () { start('शून्य-काटा', xo); };
  function xo(id) {
    var c = [], over = false, yours = true, LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    msg('आप गोला हैं। कोई खाना दबाइए');
    function mark(i) { return c[i].textContent; }
    function free() { return c.filter(function (b) { return !b.textContent; }); }
    function won(m) { return LINES.some(function (l) { return l.every(function (i) { return mark(i) === m; }); }); }
    function gap(m) { // the square that finishes a line for m
      for (var k = 0; k < LINES.length; k++) {
        var e = LINES[k].filter(function (i) { return !mark(i); });
        if (e.length === 1 && LINES[k].filter(function (i) { return mark(i) === m; }).length === 2) return c[e[0]];
      }
      return null;
    }
    function ended() {
      if (won('O')) msg('वाह! आप जीत गए'); else if (won('X')) msg('इस बार मैं जीता। फिर से खेलिए'); else if (!free().length) msg('बराबरी! बहुत अच्छा खेले'); else return false;
      over = true; offerJoke(); return true;
    }
    for (var i = 0; i < 9; i++) (function () {
      var b = el('button', 'xo', '');
      b.onclick = function () {
        if (over || !yours || b.textContent) return;
        wake(); b.textContent = 'O'; yours = false;
        if (ended()) return;
        msg('मेरी बारी…', true);
        setTimeout(function () {
          if (id !== round) return;
          var f = free(), m = gap('X') || (Math.random() < 0.6 && gap('O')) || f[Math.floor(Math.random() * f.length)]; // sometimes misses, so it can be beaten
          m.textContent = 'X';
          if (!ended()) { yours = true; msg('आपकी बारी', true); }
        }, 900);
      };
      c.push(b); $('board').appendChild(b);
    })();
  }
  go('home');
  if (window.LITE) liteReady({ go: go, play: play, hush: hush, tick: tick });
})();
