/* Stands in for the phone app when the light version runs as an ordinary web page (iPad, any phone). */
(function () {
  'use strict';
  var s = window.speechSynthesis, cur = '';
  function voice(l) { var v = s ? s.getVoices() : [], i; for (i = 0; i < v.length; i++) if (v[i].lang.replace('_', '-').toLowerCase().indexOf(l) === 0) return v[i]; return null; }
  if (s) s.getVoices();
  window.Native = {
    ready: function () { document.documentElement.setAttribute('data-web', '1'); },
    say: function (t, l, i) {
      cur = i;
      if (!s) { setTimeout(function () { nativeDone(i); }, 50); return; }
      s.cancel();
      var parts = t.match(/[^।.!?\n]+[।.!?\n]*/g) || [t], n = 0; // short pieces: long ones get cut off in some browsers
      (function next() {
        if (cur !== i) return;
        if (n >= parts.length) { nativeDone(i); return; }
        var u = new SpeechSynthesisUtterance(parts[n++]), v = voice(l === 'en' ? 'en-in' : 'hi') || (l === 'en' ? voice('en') : null);
        u.lang = l === 'en' ? 'en-IN' : 'hi-IN'; if (v) u.voice = v; u.rate = 0.85;
        u.onend = u.onerror = next;
        window._u = u; // keep it alive until it ends
        s.speak(u);
      })();
    },
    stop: function () { cur = ''; if (s) s.cancel(); },
    messages: function () { return '[]'; }, playMessage: function () {}, openMac: function () {}, installVoice: function () {}, recordStart: function () {}, recordStop: function () {}, keep: function () {}
  };
})();
