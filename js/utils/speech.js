(function (AG) {
  'use strict';

  const { stripLatexToPlainMath } = AG;

  function speakText(text, lang = 'pt-BR') {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const spoken = stripLatexToPlainMath(String(text));
      const utter = new SpeechSynthesisUtterance(spoken || String(text));
      utter.lang = lang;
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  Object.assign(AG, { speakText });
})((window.AG = window.AG || {}));
