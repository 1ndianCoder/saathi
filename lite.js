/* Runs Saathi inside the phone app with no Mac. Same screens, answers from here. Old-style JavaScript for old phones. */
(function () {
  'use strict';
  var N = window.Native, root = document.documentElement, done = null, id = 0;
  root.setAttribute('data-lite', '1');
  function $(i) { return document.getElementById(i); }
  function pile(list) { var p = []; return function () { if (!p.length) p = list.slice().sort(function () { return Math.random() - 0.5; }); return p.pop(); }; }
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var STORIES = [
    'प्यासा कौआ। गर्मी के दिन थे। एक कौआ बहुत प्यासा था। उसे एक घड़ा मिला, पर पानी बहुत नीचे था। कौए ने एक-एक करके कंकड़ घड़े में डाले। पानी ऊपर आ गया और कौए ने पेट भरकर पानी पिया। सीख: सोच-समझकर काम करो, तो रास्ता मिल ही जाता है।',
    'शेर और चूहा। एक चूहा सोते हुए शेर पर चढ़ गया। शेर ने उसे पकड़ लिया। चूहे ने कहा, मुझे छोड़ दीजिए, एक दिन मैं आपके काम आऊँगा। शेर हँसा और उसे छोड़ दिया। कुछ दिन बाद शेर जाल में फँस गया। चूहे ने जाल काटकर उसे बचा लिया। सीख: छोटा दोस्त भी बड़े काम आता है।',
    'लालची कुत्ता। एक कुत्ते को रोटी मिली। वह पुल से जा रहा था। नीचे पानी में उसे अपनी परछाईं दिखी। उसने सोचा, यह दूसरा कुत्ता है और इसकी रोटी भी ले लूँ। वह भौंका, और उसकी अपनी रोटी पानी में गिर गई। सीख: लालच बुरी बला है।',
    'कछुआ और खरगोश। खरगोश को अपनी तेज़ चाल पर बहुत घमंड था। कछुए ने उससे दौड़ लगाई। खरगोश आगे निकलकर पेड़ के नीचे सो गया। कछुआ धीरे-धीरे चलता रहा और जीत गया। सीख: जो लगातार चलता है, वही जीतता है।',
    'लकड़ी का गट्ठर। एक किसान के बेटे हमेशा झगड़ते थे। किसान ने उन्हें लकड़ियों का गट्ठर दिया और कहा, इसे तोड़ो। कोई नहीं तोड़ पाया। फिर उसने एक-एक लकड़ी दी, और सब झट से टूट गईं। बेटे समझ गए। सीख: एकता में बल है।',
    'ईमानदार लकड़हारा। एक लकड़हारे की कुल्हाड़ी नदी में गिर गई। नदी से एक देवी निकलीं और सोने की कुल्हाड़ी दिखाई। लकड़हारे ने कहा, यह मेरी नहीं है। चाँदी वाली पर भी उसने मना किया। फिर लोहे की कुल्हाड़ी देखकर बोला, हाँ, यही मेरी है। देवी ने खुश होकर तीनों दे दीं। सीख: ईमानदारी का फल मीठा होता है।',
    'अंगूर खट्टे हैं। एक भूखी लोमड़ी ने ऊँची बेल पर अंगूर देखे। वह बार-बार उछली, पर अंगूर तक नहीं पहुँची। थककर बोली, रहने दो, ये अंगूर तो खट्टे हैं। और चली गई। सीख: जो न मिले, उसे बुरा कहना ठीक नहीं।'];
  var PHRASES = [['नमस्ते', 'Hello'], ['आप कैसे हैं?', 'How are you?'], ['मैं ठीक हूँ', 'I am fine'], ['धन्यवाद', 'Thank you'], ['कृपया', 'Please'], ['माफ़ कीजिए', 'Sorry'], ['हाँ', 'Yes'], ['नहीं', 'No'],
    ['मुझे पानी चाहिए', 'I want water'], ['क्या आप चाय पिएँगे?', 'Would you like tea?'], ['खाना तैयार है', 'The food is ready'], ['मुझे भूख लगी है', 'I am hungry'], ['मैं थक गई हूँ', 'I am tired'], ['धीरे बोलिए', 'Please speak slowly'],
    ['मुझे समझ नहीं आया', 'I did not understand'], ['यह कितने का है?', 'How much is this?'], ['शौचालय कहाँ है?', 'Where is the toilet?'], ['मेरी मदद कीजिए', 'Please help me'], ['मुझे दर्द हो रहा है', 'I am in pain'], ['डॉक्टर को बुलाइए', 'Please call a doctor'],
    ['मुझे तुम पर गर्व है', 'I am proud of you'], ['मैं तुमसे प्यार करती हूँ', 'I love you'], ['शुभ रात्रि', 'Good night'], ['फिर मिलेंगे', 'See you again']];
  var CODES = { 0: 'आसमान साफ़', 1: 'आसमान लगभग साफ़', 2: 'थोड़े बादल', 3: 'बादल', 45: 'कोहरा', 48: 'कोहरा', 51: 'हल्की बूँदाबाँदी', 53: 'बूँदाबाँदी', 55: 'बूँदाबाँदी', 61: 'हल्की बारिश', 63: 'बारिश', 65: 'तेज़ बारिश', 71: 'बर्फ़बारी', 73: 'बर्फ़बारी', 75: 'बर्फ़बारी', 80: 'बौछारें', 81: 'बौछारें', 82: 'तेज़ बौछारें', 95: 'आँधी-तूफ़ान', 96: 'ओलों के साथ तूफ़ान', 99: 'ओलों के साथ तूफ़ान' };
  var DAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
  var MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  var E = window.ENGLISH, en = get('lang') === 'en';
  function T(t) { return en && E.words.hasOwnProperty(t) ? E.words[t] : t; }
  function pair(a, b) { return a.map(function (x, i) { return [x, b[i]]; }); } // the same joke or story in both languages
  var nextJoke = pile(pair(window.JOKES, E.jokes)), nextStory = pile(pair(STORIES, E.stories));
  function joke() { return nextJoke()[en ? 1 : 0]; }
  function story() { return nextStory()[en ? 1 : 0]; }
  function hi(t) { return { t: t, l: en ? 'en' : 'hi' }; } // speak in the chosen language
  function word(c) { return en ? E.weather[c] || 'normal weather' : CODES[c] || 'मौसम सामान्य'; }
  function part(h) { return h >= 4 && h < 12 ? 'सुबह' : h >= 12 && h < 16 ? 'दोपहर' : h >= 16 && h < 20 ? 'शाम' : 'रात'; }
  function json(url, ok, bad) {
    var x = new XMLHttpRequest();
    x.open('GET', url); x.timeout = 20000;
    x.onload = function () { var d; try { d = JSON.parse(x.responseText); } catch (e) { bad(); return; } if (x.status === 200) ok(d); else bad(); };
    x.onerror = x.ontimeout = bad;
    x.send();
  }
  function advice(rain, low, high) {
    if (en) return rain >= 50 ? 'Take an umbrella if you go out.' : high >= 38 ? 'It is very hot. Stay out of the sun and keep drinking water.' : low <= 12 ? 'It is cold. Wear warm clothes.' : 'The weather is nice.';
    return rain >= 50 ? 'बाहर जाएँ तो छाता साथ रखिए।' : high >= 38 ? 'बहुत गर्मी है। धूप से बचिए और पानी पीते रहिए।' : low <= 12 ? 'ठंड है। गर्म कपड़े पहनिए।' : 'मौसम अच्छा है।'; }
  function weather(city, reply) {
    function bad() { reply(200, { need: 'retry' }); }
    json('https://geocoding-api.open-meteo.com/v1/search?count=10&countryCode=IN&language=' + (en ? 'en' : 'hi') + '&name=' + encodeURIComponent(city), function (g) {
      var r = (g.results || []).sort(function (a, b) { return (b.population || 0) - (a.population || 0); })[0];
      if (!r) { reply(200, { need: 'city' }); return; }
      json('https://api.open-meteo.com/v1/forecast?latitude=' + r.latitude + '&longitude=' + r.longitude + '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=7', function (f) {
        var c = f.current, d = f.daily, h = f.hourly, days, hours = [], i, n, start = 0;
        days = d.time.map(function (t, k) {
          var p = t.split('-'), name = k === 0 ? (en ? 'Today' : 'आज') : k === 1 ? (en ? 'Tomorrow' : 'कल') : (en ? E.days : DAYS)[new Date(+p[0], p[1] - 1, +p[2]).getDay()];
          var hiT = Math.round(d.temperature_2m_max[k]), lo = Math.round(d.temperature_2m_min[k]), rain = d.precipitation_probability_max[k] || 0, a = advice(rain, lo, hiT), w = word(d.weather_code[k]);
          return { name: name, high: hiT, low: lo, rain: rain, code: d.weather_code[k], text: w, advice: a, say: en ? name + ', ' + w + '. High of ' + hiT + ' and low of ' + lo + ' degrees. Chance of rain ' + rain + ' percent. ' + a : name + ' ' + w + '। सबसे ज़्यादा ' + hiT + ' और सबसे कम ' + lo + ' डिग्री। बारिश की संभावना ' + rain + ' प्रतिशत। ' + a };
        });
        for (i = 0; i < h.time.length; i++) if (h.time[i].slice(0, 13) >= c.time.slice(0, 13)) { start = i; break; }
        for (i = start; i < start + 18 && i < h.time.length; i += 3) { n = +h.time[i].slice(11, 13); hours.push({ time: en ? (n % 12 || 12) + (n < 12 ? ' AM' : ' PM') : part(n) + ' ' + (n % 12 || 12) + ' बजे', temp: Math.round(h.temperature_2m[i]), code: h.weather_code[i], day: h.is_day[i] }); }
        n = Math.round(c.temperature_2m);
        reply(200, { place: r.name, city: city, now: n, code: c.weather_code, day: c.is_day, text: word(c.weather_code), days: days, hours: hours, say: en ? 'In ' + r.name + ' it is ' + n + ' degrees now, ' + word(c.weather_code) + '. ' + days[0].say : r.name + ' में अभी ' + n + ' डिग्री है, ' + word(c.weather_code) + '। ' + days[0].say });
      }, bad);
    }, bad);
  }
  function now() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes();
    if (en) return 'Today is ' + E.days[d.getDay()] + ', ' + d.getDate() + ' ' + E.months[d.getMonth()] + '. The time is ' + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM.' : ' PM.');
    return 'आज ' + DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' है। ' + part(h) + ' के ' + (h % 12 || 12) + ' बजकर ' + d.getMinutes() + ' मिनट हुए हैं।'; }

  window.LITE = {
    t: T,
    post: function (url, body, type, reply) {
      var b = {}, t;
      try { b = JSON.parse(body); } catch (e) {}
      setTimeout(function () {
        if (url === '/say') reply(200, { audio: hi(b.text) });
        else if (url === '/joke') { t = joke(); reply(200, { text: t, audio: hi(t) }); }
        else if (url === '/city') { put('city', b.city); reply(200, { city: b.city }); }
        else if (url === '/weather') { t = b.city || get('city'); if (t) weather(t, reply); else reply(200, { need: 'city' }); }
        else if (url === '/ask') { t = /समय/.test(b.text) ? now() : story(); reply(200, { question: b.text, answer: t, audio: hi(t) }); }
        else reply(404, null);
      }, 30);
    },
    speak: function (a, end) { done = end; if (a.m) N.playMessage(a.m, String(++id)); else N.say(a.t, a.l, String(++id)); },
    stop: function () { done = null; id++; N.stop(); },
    ask: function () { N.openMac(); }
  };
  // called by the app
  window.nativeDone = function (i) { if (i === String(id) && done) { var f = done; done = null; f(); } };
  window.macFound = function () { root.setAttribute('data-lite', 'mac'); $('talk').textContent = T('कुछ भी पूछिए'); $('status').textContent = ''; };
  window.noVoice = function () { $('voicehelp').hidden = false; };

  window.liteReady = function (api) { // api: go, play, hush, state from the main script
    var fixed = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false), nd, lab = document.querySelectorAll('[aria-label]'), n;
    while ((nd = walk.nextNode())) { n = nd.nodeValue.replace(/^\s+|\s+$/g, ''); if (E.words.hasOwnProperty(n) && nd.parentNode.id !== 'hello') fixed.push([nd, n]); }
    var names = [].map.call(lab, function (x) { return [x, x.getAttribute('aria-label')]; });
    function paint() {
      root.lang = en ? 'en' : 'hi';
      $('lang').textContent = en ? 'हिंदी' : 'English'; $('lang').lang = en ? 'hi' : 'en';
      fixed.forEach(function (f) { f[0].nodeValue = T(f[1]); });
      names.forEach(function (f) { f[0].setAttribute('aria-label', T(f[1])); });
      if (root.getAttribute('data-lite') === 'mac') { $('talk').textContent = T('कुछ भी पूछिए'); $('status').textContent = ''; }
      api.tick();
    }
    $('lang').onclick = function () { // swap every word and the voice
      api.hush(); en = !en; put('lang', en ? 'en' : 'hi');
      $('chat').textContent = ''; $('again').hidden = true; // old answers were in the other language
      paint(); api.play(hi(en ? 'English' : 'हिंदी'));
    };
    paint();
    var box = $('phrases');
    PHRASES.forEach(function (p) {
      var b = document.createElement('div'); b.className = 'phrase';
      [['hi', p[0]], ['en', p[1]]].forEach(function (x) { // each language is its own button
        var k = document.createElement('button'); k.type = 'button'; k.lang = x[0]; k.textContent = '🔊 ' + x[1];
        k.onclick = function () { api.hush(); api.play({ t: x[1], l: x[0] }); };
        b.appendChild(k);
      });
      box.appendChild(b);
    });
    $('t-msg').hidden = false;
    $('voicehelp').onclick = function () { N.installVoice(); };
    function list() {
      var m = $('msgs'), n = JSON.parse(N.messages());
      m.textContent = '';
      $('nomsg').hidden = n.length > 0;
      n.forEach(function (f, k) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'wide go'; b.textContent = '▶ ' + T('संदेश') + ' ' + (k + 1);
        b.onclick = function () { api.hush(); api.play({ m: f }); };
        m.appendChild(b);
      });
    }
    $('t-msg').onclick = function () { api.go('msg'); list(); };
    var on = false;
    window.recordState = function (s) { on = s === 'on'; $('rec').textContent = on ? '■ Stop' : 'Ryan: record a message'; if (s === 'done') { if (confirm('Keep this message?')) N.keep(true); else N.keep(false); list(); } if (s === 'failed') alert('Could not record. Allow the microphone and try again.'); };
    $('rec').onclick = function () { if (on) N.recordStop(); else if (confirm('Ryan: start recording now?')) { api.hush(); N.recordStart(); } };
    N.ready();
  };
})();
