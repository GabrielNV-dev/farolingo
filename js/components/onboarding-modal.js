(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useState } = React;
  const { CheckCircle2, Heart, RotateCcw, ShieldCheck, Sparkles, X } = window.Icons;
  const { scheduleBackgroundCloudPush } = AG;

  function OnboardingModal({ profile, onClose, onSaved }) {
    const [name, setName] = useState(profile?.name || 'Explorador');
    const [studyGoal, setStudyGoal] = useState(
      profile?.study_goal || 'Aprender rápido com constância e sem estresse',
    );
    const [dailyMinutes, setDailyMinutes] = useState(profile?.daily_minutes || 10);
    const [relaxedMode, setRelaxedMode] = useState(profile?.relaxed_mode ?? true);
    const [teachBeforeTest, setTeachBeforeTest] = useState(profile?.teach_before_test ?? true);
    const [cognitiveProgression, setCognitiveProgression] = useState(
      profile?.cognitive_progression ?? true,
    );
    const [saving, setSaving] = useState(false);
    const [confirmResetXp, setConfirmResetXp] = useState(false);
    const [resetDoneMsg, setResetDoneMsg] = useState('');
    async function handleResetXpAndStreak() {
      if (!confirmResetXp) {
        setConfirmResetXp(true);
        return;
      }
      setSaving(true);
      try {
        await fetch('/api/profile/reset-progress', {
          method: 'POST',
        });
        scheduleBackgroundCloudPush();
        setConfirmResetXp(false);
        setResetDoneMsg('✅ XP e Ofensiva (Streak) foram zerados com sucesso!');
        await onSaved?.();
      } finally {
        setSaving(false);
      }
    }
    async function handleSubmit(e) {
      e.preventDefault();
      setSaving(true);
      try {
        await fetch('/api/profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name,
            study_goal: studyGoal,
            daily_minutes: dailyMinutes,
            relaxed_mode: relaxedMode,
            teach_before_test: teachBeforeTest,
            cognitive_progression: cognitiveProgression,
            auto_grade_enabled: true,
            onboarding_completed: true,
          }),
        });
        await onSaved?.();
        onClose?.();
      } finally {
        setSaving(false);
      }
    }
    return jsx`<div
  className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
  <form
    onSubmit=${handleSubmit}
    className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border-2 border-indigo-100 space-y-5 animate-pop max-h-[92vh] overflow-y-auto">
    <div
      className="flex items-start justify-between gap-3">
      <div>
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold uppercase">
          <${Sparkles}
            className="w-3.5 h-3.5" />
          Configuração Assistida · 30 Segundos
        </span>
        <h2
          className="text-2xl font-extrabold text-slate-900 mt-2">
          Como você prefere que eu guie seus estudos?
        </h2>
        <p
          className="text-sm text-slate-600 mt-1">
          Eu cuido de todos os cálculos matemáticos do Anki (FSRS-5) nos bastidores para você focar só em aprender!
        </p>
      </div>
      <button
        type="button"
        onClick=${onClose}
        className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer">
        <${X}
          className="w-5 h-5" />
      </button>
    </div>
    <div
      className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label
          className="block text-xs font-bold text-slate-700 mb-1">
          Como posso te chamar?
        </label>
        <input
          type="text"
          value=${name}
          onChange=${(e) => setName(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
      </div>
      <div>
        <label
          className="block text-xs font-bold text-slate-700 mb-1">
          Seu foco principal
        </label>
        <input
          type="text"
          value=${studyGoal}
          onChange=${(e) => setStudyGoal(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
      </div>
    </div>
    <div>
      <label
        className="block text-xs font-bold text-slate-700 mb-2">
        1. Quantos minutos por dia você quer dedicar?
      </label>
      <div
        className="grid grid-cols-3 gap-2.5">
        ${[
          {
            min: 5,
            label: '5 min/dia',
            sub: 'Leve & Constante',
          },
          {
            min: 10,
            label: '10 min/dia',
            sub: 'Ritmo Ideal ✨',
          },
          {
            min: 20,
            label: '20 min/dia',
            sub: 'Intensivo',
          },
        ].map(
          (opt) => jsx`<button
  key=${opt.min}
  type="button"
  onClick=${() => setDailyMinutes(opt.min)}
  className=${`p-3 rounded-2xl border-2 text-left cursor-pointer transition ${dailyMinutes === opt.min ? 'border-indigo-600 bg-indigo-50 text-indigo-950' : 'border-slate-200 hover:border-slate-300'}`}>
  <div
    className="font-extrabold text-sm">
    ${opt.label}
  </div>
  <div
    className="text-[11px] text-slate-500">
    ${opt.sub}
  </div>
</button>`,
        )}
      </div>
    </div>
    <div>
      <label
        className="block text-xs font-bold text-slate-700 mb-2">
        2. Estilo de Gamificação durante os exercícios:
      </label>
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick=${() => setRelaxedMode(true)}
          className=${`p-3.5 rounded-2xl border-2 text-left flex items-start gap-2.5 cursor-pointer ${relaxedMode ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'}`}>
          <${ShieldCheck}
            className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <div
              className="font-extrabold text-sm text-slate-900">
              Modo Acolhedor (Sem Vidas)
            </div>
            <div
              className="text-xs text-slate-600">
              Errou? Eu explico com calma sem descontar corações!
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick=${() => setRelaxedMode(false)}
          className=${`p-3.5 rounded-2xl border-2 text-left flex items-start gap-2.5 cursor-pointer ${!relaxedMode ? 'border-rose-500 bg-rose-50' : 'border-slate-200'}`}>
          <${Heart}
            className="w-5 h-5 text-rose-500 fill-rose-500 shrink-0 mt-0.5" />
          <div>
            <div
              className="font-extrabold text-sm text-slate-900">
              Desafio Clássico (5 Vidas)
            </div>
            <div
              className="text-xs text-slate-600">
              Emoção extra estilo Duolingo clássico!
            </div>
          </div>
        </button>
      </div>
    </div>
    <label
      className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
      <div>
        <div
          className="font-extrabold text-sm text-slate-900">
          🌱 Ensinar cada conceito novo antes de cobrar no quiz
        </div>
        <div
          className="text-xs text-slate-600">
          Mostra uma micro-lição com explicação passo a passo e dica mnemônica antes do 1º teste!
        </div>
      </div>
      <input
        type="checkbox"
        checked=${teachBeforeTest}
        onChange=${(e) => setTeachBeforeTest(e.target.checked)}
        className="w-5 h-5 accent-indigo-600 rounded" />
    </label>
    <label
      className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 cursor-pointer">
      <div>
        <div
          className="font-extrabold text-sm text-indigo-950">
          🧠 Progressão Cognitiva Científica (Frente → Verso + Modos Interativos)
        </div>
        <div
          className="text-xs text-indigo-800/90">
          Na Lição Guiada, aborda sempre Card Teórico → Frente e Verso → Outros Modos (e relança o Teórico se errar 2–3 vezes)!
        </div>
      </div>
      <input
        type="checkbox"
        checked=${cognitiveProgression}
        onChange=${(e) => setCognitiveProgression(e.target.checked)}
        className="w-5 h-5 accent-indigo-600 rounded" />
    </label>
    <div
      className="rounded-2xl bg-rose-50/70 border border-rose-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div
          className="font-extrabold text-xs sm:text-sm text-rose-950">
          🔄 Zerar XP e Ofensiva (Streak)
        </div>
        <div
          className="text-xs text-rose-800/80">
          ${'Volta o contador para '}
          <strong>
            0 dias
          </strong>
          ${' e '}
          <strong>
            0 XP
          </strong>
          ${' sem apagar seus baralhos ou cartões.'}
        </div>
        ${
          resetDoneMsg &&
          jsx`<div
  className="text-xs font-extrabold text-emerald-700 mt-1">
  ${resetDoneMsg}
</div>`
        }
      </div>
      <div
        className="flex items-center gap-2 shrink-0">
        ${
          confirmResetXp &&
          jsx`<button
  type="button"
  onClick=${() => setConfirmResetXp(false)}
  className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-600 cursor-pointer">
  Cancelar
</button>`
        }
        <button
          type="button"
          disabled=${saving}
          onClick=${handleResetXpAndStreak}
          className=${`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition ${confirmResetXp ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm' : 'bg-white hover:bg-rose-100 border border-rose-300 text-rose-700'}`}>
          <${RotateCcw}
            className="w-3.5 h-3.5" />
          ${confirmResetXp ? 'Confirmar Zerar Agora!' : 'Zerar XP & Streak'}
        </button>
      </div>
    </div>
    <button
      type="submit"
      disabled=${saving}
      className="w-full py-4 rounded-2xl btn-duo-green font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer">
      <${CheckCircle2}
        className="w-5 h-5" />
      Salvar Meu Plano Guiado!
    </button>
  </form>
</div>`;
  }

  Object.assign(AG, { OnboardingModal });
})((window.AG = window.AG || {}));
