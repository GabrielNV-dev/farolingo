(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useCallback, useEffect, useState } = React;
  const {
    Brain,
    CalendarDays,
    Cloud,
    Compass,
    Crown,
    FileCode2,
    Flame,
    FolderOpen,
    Gamepad2,
    Library,
    Play,
    Settings2,
    Sparkles,
    Star,
    Stethoscope,
    Target,
    Trash2,
    Wand2,
  } = window.Icons;
  const {
    ArenaView,
    AutoGeneratorView,
    DecksAndApkgView,
    GuidedSessionPlayer,
    HtmlStudioView,
    OnboardingModal,
    RichMathText,
    SyncAndMobileModal,
    autoPullAndMergeFromCloudOnBoot,
    captureOAuthHashIfPresent,
    formatFolderBreadcrumb,
    formatFutureDueHuman,
    getDeckLeafName,
    getDeckParentFolder,
    scheduleBackgroundCloudPush,
    subscribeCloudSyncStatus,
    ThemeToggle,
    UserMenu,
  } = AG;

  function App() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('trail'); // trail | autogen | htmlstudio | arena | decks
    const [activeSession, setActiveSession] = useState(null);
    const [showOnboarding, setShowOnboarding] = useState(false);
    const [showSyncModal, setShowSyncModal] = useState(false);
    const [confirmDeleteTrailDeckId, setConfirmDeleteTrailDeckId] = useState(null);
    const [cloudStatus, setCloudStatus] = useState({
      connected: false,
      syncing: false,
      lastSyncedAt: null,
    });
    const loadBootstrap = useCallback(async () => {
      try {
        const res = await fetch('/api/bootstrap');
        const json = await res.json();
        setData(json);
      } catch (err) {
        console.error('Erro ao carregar bootstrap:', err);
      } finally {
        setLoading(false);
      }
    }, []);
    useEffect(() => {
      const unsub = subscribeCloudSyncStatus(setCloudStatus);
      const oauthSession = captureOAuthHashIfPresent();
      if (oauthSession) {
        setShowSyncModal(true);
      }
      loadBootstrap().then(() => {
        autoPullAndMergeFromCloudOnBoot().then((pulled) => {
          if (pulled) loadBootstrap();
        });
      });
      // Quando a nuvem traz progresso novo (ex.: estudou em outro aparelho), recarrega a tela.
      const onPulled = () => loadBootstrap();
      window.addEventListener(AG.CLOUD_PULLED_EVENT, onPulled);
      return () => {
        unsub();
        window.removeEventListener(AG.CLOUD_PULLED_EVENT, onPulled);
      };
    }, [loadBootstrap]);
    async function startGuidedSession({
      deckId = null,
      deckIds = [],
      folderPrefix = '',
      blindExam = false,
      weakOnly = false,
      category = '',
      tags = [],
      order = 'fsrs',
      limit = null,
      mode = 'guided',
    } = {}) {
      const params = new URLSearchParams();
      if (deckId) params.set('deckId', String(deckId));
      if (deckIds && deckIds.length > 0) params.set('deckIds', deckIds.join(','));
      if (folderPrefix) params.set('folderPrefix', folderPrefix);
      if (blindExam) params.set('blindExam', '1');
      if (weakOnly) params.set('weakOnly', '1');
      if (category) params.set('category', category);
      if (tags && tags.length > 0) params.set('tags', tags.join(','));
      if (order) params.set('order', order);
      if (limit) params.set('limit', String(limit));
      if (mode) params.set('mode', mode);
      const res = await fetch(`/api/session?${params.toString()}`);
      const sessionJson = await res.json();
      if (sessionJson.steps && sessionJson.steps.length > 0) {
        setActiveSession(sessionJson);
      }
    }
    if (loading || !data) {
      return jsx`<div
  className="min-h-screen flex items-center justify-center bg-slate-50">
  <div
    className="text-center space-y-3">
    <div className="ag-logo-mark mx-auto" style=${{ width: "3rem", height: "3rem" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg></div>
    <div
      className="font-extrabold text-slate-800">
      Carregando seus dados...
    </div>
  </div>
</div>`;
    }
    const { profile, mentor, decks, templates, stats } = data;
    const pendingDecks = decks.filter((d) => Number(d.newCount || 0) + Number(d.dueCount || 0) > 0);
    const reviewedDecksCount = decks.filter((d) => d.isFullyReviewed).length;
    const dailyPct = Math.min(
      100,
      Math.round(((profile.xp_today || 0) / Math.max(1, profile.daily_xp_goal || 60)) * 100),
    );
    const navItems = [
      {
        id: 'trail',
        label: 'Minha Jornada',
        icon: Compass,
        badge: pendingDecks.length > 0 ? `${pendingDecks.length}` : '✓',
      },
      {
        id: 'autogen',
        label: 'Importar',
        icon: Wand2,
        badge: null,
      },
      {
        id: 'htmlstudio',
        label: 'HTML/CSS Interativo',
        icon: FileCode2,
        badge: `${stats.totalHtmlCards}`,
      },
      {
        id: 'arena',
        label: 'Modos de Estudo',
        icon: Gamepad2,
        badge: null,
      },
      {
        id: 'decks',
        label: 'Baralhos & .apkg',
        icon: Library,
        badge: `${decks.length}`,
      },
    ];
    return jsx`<div
  className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
  <aside
    className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 px-4 py-6 justify-between">
    <div
      className="space-y-6">
      <div
        className="px-3 flex items-center gap-3">
        <div className="ag-logo-mark"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg></div>
        <div>
          <div
            className="font-black text-xl tracking-tight text-slate-900">
            Farolingo
          </div>
          <div
            className="text-[11px] font-medium text-slate-500">
            Repetição espaçada · FSRS-5
          </div>
        </div>
      </div>
      <nav
        className="space-y-1.5">
        ${navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return jsx`<button
  key=${item.id}
  type="button"
  onClick=${() => setActiveTab(item.id)}
  className=${`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-extrabold transition cursor-pointer ${isActive ? 'bg-indigo-50 text-indigo-700 border-2 border-indigo-200' : 'text-slate-600 hover:bg-slate-100 border-2 border-transparent'}`}>
  <span
    className="flex items-center gap-3">
    <${Icon}
      className=${`w-5 h-5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
    ${item.label}
  </span>
  ${
    item.badge &&
    jsx`<span
  className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-[10px] font-extrabold">
  ${item.badge}
</span>`
  }
</button>`;
        })}
      </nav>
    </div>
    <div
      className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
      <div
        className="flex items-center justify-between text-xs font-extrabold text-slate-700">
        <span>
          Meta Diária (
          ${profile.daily_minutes}
          ${' min)'}
        </span>
        <span
          className="text-emerald-600">
          ${profile.xp_today}
          /
          ${profile.daily_xp_goal}
          ${' XP'}
        </span>
      </div>
      <div
        className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
          style=${{
            width: `${dailyPct}%`,
          }} />
      </div>
      <button
        type="button"
        onClick=${() => setShowOnboarding(true)}
        className="w-full pt-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center justify-center gap-1.5 cursor-pointer">
        <${Settings2}
          className="w-3.5 h-3.5" />
        Ajustar ritmo de estudo
      </button>
    </div>
  </aside>
  <div
    className="flex-1 lg:pl-68 flex flex-col min-h-screen pb-20 lg:pb-8">
    <header
      className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div
        className="flex items-center gap-2.5 lg:hidden">
        <span className="ag-logo-mark" style=${{ width: "1.75rem", height: "1.75rem" }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg></span>
        <span
          className="font-black text-lg text-slate-900">
          Farolingo
        </span>
      </div>
      <div
        className="hidden lg:flex items-center gap-2 text-xs font-bold text-slate-500">
        <${Sparkles}
          className="w-4 h-4 text-indigo-500" />
        <span>
          ${'Olá, '}
          <strong
            className="text-slate-800">
            ${profile.name}
          </strong>
          ${' · Foco: '}
          ${profile.study_goal}
        </span>
      </div>
      <div
        className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div
          title="Dias seguidos estudando (Ofensiva)"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200 text-orange-700 font-semibold text-xs sm:text-sm">
          <${Flame}
            className=${`w-4 h-4 ${profile.streak_days > 0 ? 'fill-orange-500 text-orange-600' : 'text-slate-400'}`} />
          ${profile.streak_days}
          ${' '}
          ${profile.streak_days === 1 ? 'dia' : 'dias'}
        </div>
        <div
          title="Experiência acumulada"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-semibold text-xs sm:text-sm">
          <${Star}
            className="w-4 h-4 fill-amber-400 text-amber-500" />
          ${profile.xp_total}
          ${' XP'}
        </div>
        <button
          type="button"
          onClick=${() => setShowSyncModal(true)}
          title="Backup e uso em outros aparelhos"
          className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition">
          <${Cloud}
            className="w-3.5 h-3.5" />
          <span
            className="hidden sm:inline">
            Backup
          </span>
        </button>
        <button
          type="button"
          onClick=${() => setShowOnboarding(true)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
          <${Settings2}
            className="w-3.5 h-3.5" />
          <span
            className="hidden sm:inline">
            Preferências
          </span>
        </button>
        <${ThemeToggle} />
        <span
          title=${cloudStatus.error || 'Seu progresso é salvo na sua conta Farolingo'}
          className=${`hidden md:inline text-[11px] font-semibold ${cloudStatus.error ? 'text-rose-600' : 'text-slate-500'}`}>
          ${cloudStatus.error
            ? 'Não sincronizado'
            : cloudStatus.syncing
              ? 'Salvando...'
              : cloudStatus.lastSyncedAt
                ? 'Salvo na nuvem'
                : ''}
        </span>
        <${UserMenu} />
      </div>
    </header>
    <main
      className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 flex-1">
      ${
        activeTab === 'trail' &&
        jsx`<div
  className="grid grid-cols-1 xl:grid-cols-3 gap-7 animate-pop">
  <div
    className="xl:col-span-2 space-y-6">
    <div
      className="ag-hero rounded-2xl p-6 sm:p-8 relative overflow-hidden">
      <div
        className="relative z-10 space-y-4">
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold uppercase tracking-wider">
          <${Sparkles}
            className="w-3.5 h-3.5 text-emerald-300" />
          Plano de hoje
        </div>
        <h1
          className="text-2xl sm:text-3xl font-extrabold leading-tight">
          ${mentor.headline}
        </h1>
        <p
          className="text-indigo-100 text-sm sm:text-base leading-relaxed max-w-2xl">
          ${mentor.body}
        </p>
        ${
          mentor.allReviewed &&
          mentor.nextScheduledDueMs &&
          jsx`<div
  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/15 border border-white/20 text-xs sm:text-sm font-extrabold text-emerald-200">
  <${CalendarDays}
    className="w-4 h-4 text-emerald-300 shrink-0" />
  <span>
    Próxima revisão agendada:
    ${' '}
    <strong
      className="text-white">
      ${getDeckLeafName(mentor.nextScheduledDeckTitle || 'Baralho')}
    </strong>
    ${' '}
    (
    ${formatFutureDueHuman(mentor.nextScheduledDueMs)}
    )
  </span>
</div>`
        }
        <div
          className="flex flex-wrap items-center gap-3 pt-2">
          ${
            mentor.recommendedDeckId
              ? jsx`<button
  type="button"
  onClick=${() =>
    startGuidedSession({
      deckId: mentor.recommendedDeckId,
      mode: 'guided',
    })}
  className="px-7 py-4 rounded-2xl btn-duo-green font-extrabold text-base inline-flex items-center gap-2.5 cursor-pointer shadow-lg">
  <${Play}
    className="w-5 h-5 fill-current" />
  ${mentor.ctaLabel}
</button>`
              : jsx`<${React.Fragment}>
  <button
    type="button"
    onClick=${() => setActiveTab('decks')}
    className="px-6 py-4 rounded-2xl btn-duo-green font-extrabold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer shadow-lg">
    <${Library}
      className="w-5 h-5" />
    Ver Baralhos Revisados (
    ${reviewedDecksCount}
    )
  </button>
  <button
    type="button"
    onClick=${() => setActiveTab('autogen')}
    className="px-5 py-4 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer">
    <${Wand2}
      className="w-4 h-4" />
    Importar Novo Baralho
  </button>
<//>`
          }
          ${
            stats.weakCardsCount > 0 &&
            jsx`<button
  type="button"
  onClick=${() =>
    startGuidedSession({
      weakOnly: true,
      mode: 'guided',
      limit: 8,
    })}
  className="px-5 py-4 rounded-2xl bg-rose-500/90 hover:bg-rose-600 text-white font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer shadow-md border border-rose-300/40">
  <${Stethoscope}
    className="w-4 h-4" />
  Caderno de Erros (
  ${stats.weakCardsCount}
  )
</button>`
          }
          ${
            !profile.onboarding_completed &&
            jsx`<button
  type="button"
  onClick=${() => setShowOnboarding(true)}
  className="px-5 py-4 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm cursor-pointer">
  Personalizar
</button>`
          }
        </div>
      </div>
    </div>
    <div
      className="space-y-4">
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h2
          className="text-lg font-extrabold text-slate-900">
          Baralhos pendentes
        </h2>
        <span
          className="text-xs font-semibold text-slate-500">
          ${pendingDecks.length > 0 ? `${pendingDecks.length} pendente(s) · Ao concluir 100%, o baralho vai para a aba Baralhos` : `${reviewedDecksCount} baralho(s) 100% revisado(s) na aba Baralhos`}
        </span>
      </div>
      ${
        pendingDecks.length === 0
          ? jsx`<div
  className="rounded-3xl bg-white border-2 border-emerald-200 p-7 sm:p-9 text-center space-y-4 shadow-sm">
  <div className="w-12 h-12 mx-auto rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg></div>
  <div
    className="space-y-1.5 max-w-lg mx-auto">
    <h3
      className="text-xl font-extrabold text-slate-900">
      ${decks.length === 0 ? 'Você ainda não tem baralhos' : 'Nenhum baralho pendente'}
    </h3>
    <p
      className="text-xs sm:text-sm text-slate-600 leading-relaxed">
      ${decks.length === 0
        ? 'Crie seu primeiro baralho na aba do gerador ou importe um arquivo .apkg. Seu progresso é salvo na sua conta e acompanha você em qualquer aparelho.'
        : jsx`Você concluiu 100% das revisões pendentes. Seus <strong>${decks.length} baralho(s)</strong> estão guardados na aba <strong>Baralhos & .apkg</strong> com a data da próxima revisão FSRS e voltarão para cá automaticamente no horário ideal!`}
    </p>
  </div>
  ${
    mentor.nextScheduledDueMs &&
    jsx`<div
  className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-sky-50 border border-sky-200 text-xs sm:text-sm font-extrabold text-sky-900">
  <${CalendarDays}
    className="w-4 h-4 text-sky-600" />
  <span>
    Próximo retorno à fila:
    ${' '}
    <strong>
      ${getDeckLeafName(mentor.nextScheduledDeckTitle || '')}
    </strong>
    ${' ·'}
    ${' '}
    ${formatFutureDueHuman(mentor.nextScheduledDueMs)}
  </span>
</div>`
  }
  <div
    className="flex flex-wrap items-center justify-center gap-3 pt-2">
    <button
      type="button"
      onClick=${() => setActiveTab('decks')}
      className="px-5 py-3 rounded-2xl btn-duo-neutral text-xs sm:text-sm font-extrabold text-slate-800 inline-flex items-center gap-2 cursor-pointer">
      <${Library}
        className="w-4 h-4 text-indigo-600" />
      Abrir Aba Baralhos & .apkg
    </button>
    <button
      type="button"
      onClick=${() => setActiveTab('autogen')}
      className="px-5 py-3 rounded-2xl btn-duo-primary text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer">
      <${Wand2}
        className="w-4 h-4" />
      Adicionar Novo Baralho (100% na 1ª vez)
    </button>
  </div>
</div>`
          : jsx`<div
  className="relative space-y-5">
  ${pendingDecks.map((unit, idx) => {
    const isRecommended = unit.id === mentor.recommendedDeckId;
    const isBrandNew = unit.newCount === unit.totalCards && unit.totalCards > 0;
    const pendingCardsCount = Number(unit.newCount || 0) + Number(unit.dueCount || 0);
    return jsx`<div
  key=${unit.id}
  className=${`rounded-3xl bg-white p-5 sm:p-6 transition-all shadow-sm ${isRecommended ? 'border-2 border-indigo-500 ring-4 ring-indigo-100' : 'border-2 border-slate-200 hover:border-slate-300'}`}>
  <div
    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div
      className="flex items-start gap-4">
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0 text-white shadow-md"
        style=${{
          backgroundColor: unit.color || '#6366f1',
        }}>
        ${unit.icon || '📚'}
      </div>
      <div
        className="space-y-1">
        <div
          className="flex flex-wrap items-center gap-2">
          <span
            className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Fila #
            ${idx + 1}
          </span>
          ${
            isRecommended &&
            jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-extrabold">
  Recomendado 
</span>`
          }
          ${
            isBrandNew
              ? jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
  Novo · Fazer 100% (
  ${unit.totalCards}
  ${' cartões)'}
</span>`
              : jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold">
  ${''}
  ${unit.dueCount > 0 ? `${unit.dueCount} p/ revisar` : ''}
  ${unit.dueCount > 0 && unit.newCount > 0 ? ' + ' : ''}
  ${unit.newCount > 0 ? `${unit.newCount} novo(s)` : ''}
</span>`
          }
          ${
            unit.htmlCount > 0 &&
            jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-700 text-[11px] font-extrabold">
  Inclui HTML/CSS Interativo
</span>`
          }
          ${
            unit.exam_mode &&
            jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold inline-flex items-center gap-1">
  <${Target}
    className="w-3 h-3" />
  Prova 95%
</span>`
          }
        </div>
        ${
          getDeckParentFolder(unit.title) &&
          jsx`<div
  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-600 mt-1">
  <${FolderOpen}
    className="w-3.5 h-3.5" />
  ${formatFolderBreadcrumb(getDeckParentFolder(unit.title))}
</div>`
        }
        <h3
          className="text-lg font-extrabold text-slate-900">
          <${RichMathText}
            text=${getDeckLeafName(unit.title)} />
        </h3>
        <p
          className="text-xs sm:text-sm text-slate-600">
          <${RichMathText}
            text=${unit.description} />
        </p>
        <div
          className="pt-2 flex flex-wrap items-center gap-3">
          <div
            className="flex-1 max-w-48 h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style=${{
                width: `${Math.max(8, unit.masteryPercent)}%`,
                backgroundColor: unit.color || '#22c55e',
              }} />
          </div>
          <span
            className="text-xs font-extrabold text-slate-700">
            ${unit.studiedCount || 0}
            /
            ${unit.totalCards}
            ${' vistos · '}
            ${unit.masteryPercent}
            % domínio
          </span>
          <span
            className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-600">
            <${Crown}
              className="w-4 h-4 fill-amber-400 text-amber-500" />
            ${unit.crowns}
            /3
          </span>
        </div>
      </div>
    </div>
    <div
      className="flex sm:flex-col gap-2 shrink-0">
      <button
        type="button"
        onClick=${() =>
          startGuidedSession({
            deckId: unit.id,
            mode: 'guided',
          })}
        className="flex-1 sm:w-44 py-3 px-4 rounded-2xl btn-duo-primary text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer">
        <${Play}
          className="w-4 h-4 fill-current" />
        ${isBrandNew ? `Estudar 100% (${unit.totalCards})` : `Revisar (${pendingCardsCount})`}
      </button>
      ${
        unit.htmlCount > 0 &&
        jsx`<button
  type="button"
  onClick=${() =>
    startGuidedSession({
      deckId: unit.id,
      mode: 'html_only',
    })}
  className="py-2 px-3 rounded-xl btn-duo-neutral text-xs font-bold text-pink-700 cursor-pointer">
  Abrir Lab HTML
</button>`
      }
      ${
        confirmDeleteTrailDeckId === unit.id
          ? jsx`<div
  className="flex items-center gap-1 justify-end">
  <button
    type="button"
    onClick=${async () => {
      await fetch(`/api/decks/${unit.id}`, {
        method: 'DELETE',
      });
      setConfirmDeleteTrailDeckId(null);
      scheduleBackgroundCloudPush();
      await loadBootstrap();
    }}
    className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-extrabold cursor-pointer">
    Confirmar Excluir
  </button>
  <button
    type="button"
    onClick=${() => setConfirmDeleteTrailDeckId(null)}
    className="px-2 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer">
    Não
  </button>
</div>`
          : jsx`<button
  type="button"
  onClick=${() => setConfirmDeleteTrailDeckId(unit.id)}
  className="py-1.5 px-3 rounded-xl text-[11px] font-bold text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center gap-1 cursor-pointer">
  <${Trash2}
    className="w-3.5 h-3.5" />
  Excluir Baralho
</button>`
      }
    </div>
  </div>
</div>`;
  })}
</div>`
      }
    </div>
  </div>
  <div
    className="space-y-5">
    <div
      className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
      <div
        className="flex items-center gap-2.5">
        <div
          className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-700">
          <${Brain}
            className="w-5 h-5" />
        </div>
        <div>
          <h3
            className="font-extrabold text-slate-900 text-base">
            Mapa da Sua Memória
          </h3>
          <p
            className="text-xs text-slate-500">
            Calculado pelo FSRS-5 do Anki
          </p>
        </div>
      </div>
      <div
        className="grid grid-cols-2 gap-2.5">
        <div
          className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
          <div
            className="text-[11px] font-bold text-slate-500">
            Novos a descobrir
          </div>
          <div
            className="text-xl font-black text-slate-800">
            ${stats.memoryBuckets.novo}
          </div>
        </div>
        <div
          className="rounded-2xl bg-amber-50 border border-amber-200 p-3">
          <div
            className="text-[11px] font-bold text-amber-700">
            Em aquecimento
          </div>
          <div
            className="text-xl font-black text-amber-700">
            ${stats.memoryBuckets.aprendendo}
          </div>
        </div>
        <div
          className="rounded-2xl bg-indigo-50 border border-indigo-200 p-3">
          <div
            className="text-[11px] font-bold text-indigo-700">
            Memória Jovem
          </div>
          <div
            className="text-xl font-black text-indigo-700">
            ${stats.memoryBuckets.jovem}
          </div>
        </div>
        <div
          className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
          <div
            className="text-[11px] font-bold text-emerald-700">
            Memória Blindada
          </div>
          <div
            className="text-xl font-black text-emerald-700">
            ${stats.memoryBuckets.maduro}
          </div>
        </div>
      </div>
      ${
        Array.isArray(stats.forecast7Days) &&
        stats.forecast7Days.length > 0 &&
        jsx`<div
  className="pt-2 border-t border-slate-100 space-y-2">
  <div
    className="flex items-center justify-between text-xs font-bold text-slate-700">
    <span
      className="inline-flex items-center gap-1.5">
      <${CalendarDays}
        className="w-3.5 h-3.5 text-indigo-600" />
      Previsão Próximos 7 Dias
    </span>
    <span
      className="text-[10px] font-semibold text-slate-400">
      Carga FSRS
    </span>
  </div>
  <div
    className="grid grid-cols-7 gap-1 text-center">
    ${stats.forecast7Days.map(
      (f, idx) => jsx`<div
  key=${f.date}
  title=${`${f.label}: ${f.dueCount} revisões (~${f.estimatedMinutes} min)`}
  className=${`rounded-xl py-1.5 px-1 border ${idx === 0 && f.dueCount > 0 ? 'bg-indigo-50 border-indigo-300 text-indigo-900' : 'bg-slate-50 border-slate-200/80 text-slate-700'}`}>
  <div
    className="text-[9px] font-bold uppercase opacity-75 truncate">
    ${f.label.slice(0, 3)}
  </div>
  <div
    className="text-xs font-black">
    ${f.dueCount}
  </div>
  <div
    className="text-[9px] text-slate-400 font-semibold">
    ${f.estimatedMinutes}
    m
  </div>
</div>`,
    )}
  </div>
</div>`
      }
      ${
        Array.isArray(stats.activityHeatmap) &&
        stats.activityHeatmap.length > 0 &&
        jsx`<div
  className="pt-2 border-t border-slate-100 space-y-2">
  <div
    className="flex items-center justify-between text-xs font-bold text-slate-700">
    <span>
      Constância (28 dias)
    </span>
    <span
      className="text-[10px] text-emerald-600 font-extrabold">
      ${stats.activityHeatmap.filter((d) => d.reviews > 0).length}
      ${' dias ativos'}
    </span>
  </div>
  <div
    className="grid grid-cols-7 gap-1.5 bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
    ${stats.activityHeatmap.map((day) => {
      const intensity =
        day.reviews === 0
          ? 'bg-slate-200/70 text-slate-400'
          : day.reviews < 5
            ? 'bg-emerald-200 text-emerald-900'
            : day.reviews < 15
              ? 'bg-emerald-400 text-white'
              : 'bg-emerald-600 text-white';
      return jsx`<div
  key=${day.date}
  title=${`${day.date}: ${day.reviews} revisões · +${day.xp} XP`}
  className=${`h-6 rounded-md flex items-center justify-center text-[9px] font-extrabold transition ${intensity}`}>
  ${day.dayNumber}
</div>`;
    })}
  </div>
</div>`
      }
      <div
        className="pt-2">
        <div
          className="text-xs font-bold text-slate-600 mb-2">
          XP nos últimos 7 dias
        </div>
        <div
          className="flex items-end justify-between gap-1.5 h-24 px-2 pt-4 bg-slate-50 rounded-2xl border border-slate-100 pb-2">
          ${stats.last7Days.map((day) => {
            const hPct = Math.min(100, Math.max(10, Math.round((day.xp / 80) * 100)));
            return jsx`<div
  key=${day.date}
  className="flex-1 flex flex-col items-center gap-1">
  <div
    className="w-full h-14 flex items-end justify-center">
    <div
      title=${`${day.xp} XP`}
      style=${{
        height: `${day.xp > 0 ? hPct : 10}%`,
      }}
      className=${`w-full max-w-6 rounded-t-lg transition-all ${day.xp > 0 ? 'bg-indigo-500' : 'bg-slate-200'}`} />
  </div>
  <span
    className="text-[10px] font-bold text-slate-500 uppercase">
    ${day.label}
  </span>
</div>`;
          })}
        </div>
      </div>
    </div>
    <div
      className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-3">
      <h3
        className="font-extrabold text-slate-900 text-sm">
        Quer adicionar seus próprios estudos?
      </h3>
      <button
        type="button"
        onClick=${() => setActiveTab('autogen')}
        className="w-full p-3.5 rounded-2xl btn-duo-neutral text-left flex items-center gap-3 cursor-pointer">
        <${Wand2}
          className="w-5 h-5 text-indigo-600 shrink-0" />
        <div>
          <div
            className="text-xs font-extrabold text-slate-900">
            Copiar Prompt Mestre → Importar da IA
          </div>
          <div
            className="text-[11px] text-slate-500">
            100% cobertura + Mapas Mentais + Imagens
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick=${() => setActiveTab('htmlstudio')}
        className="w-full p-3.5 rounded-2xl btn-duo-neutral text-left flex items-center gap-3 cursor-pointer">
        <${FileCode2}
          className="w-5 h-5 text-pink-600 shrink-0" />
        <div>
          <div
            className="text-xs font-extrabold text-slate-900">
            Importar Arquivo .HTML / .CSS
          </div>
          <div
            className="text-[11px] text-slate-500">
            Transforme telas interativas em cartões
          </div>
        </div>
      </button>
    </div>
  </div>
</div>`
      }
      ${
        activeTab === 'autogen' &&
        jsx`<${AutoGeneratorView}
  decks=${decks}
  onRefresh=${loadBootstrap}
  onCreatedAndStart=${(newDeckId) => {
    setActiveTab('trail');
    startGuidedSession({
      deckId: newDeckId,
      mode: 'guided',
    });
  }} />`
      }
      ${
        activeTab === 'htmlstudio' &&
        jsx`<${HtmlStudioView}
  decks=${decks}
  templates=${templates}
  onRefresh=${loadBootstrap}
  onSavedAndPractice=${(arg1, arg2) => {
    const resolvedDeckId = typeof arg1 === 'number' ? arg1 : arg2;
    startGuidedSession({
      deckId: resolvedDeckId,
      mode: 'html_only',
    });
  }} />`
      }
      ${
        activeTab === 'arena' &&
        jsx`<${ArenaView}
  decks=${decks}
  arenaMeta=${data.arenaMeta}
  onStartArenaSession=${(opts) => startGuidedSession(opts)} />`
      }
      ${
        activeTab === 'decks' &&
        jsx`<${DecksAndApkgView}
  decks=${decks}
  onRefresh=${loadBootstrap}
  onStartDeck=${(id) =>
    startGuidedSession({
      deckId: id,
      mode: 'guided',
    })}
  onStartDeckIds=${(ids) =>
    startGuidedSession({
      deckIds: ids,
      mode: 'guided',
    })}
  onStartBlindExamFolder=${(folderPath) =>
    startGuidedSession({
      folderPrefix: folderPath,
      blindExam: true,
      mode: 'guided',
      limit: 10,
    })} />`
      }
    </main>
  </div>
  <nav
    style=${{
      paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
    }}
    className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1.5 pt-2 flex justify-around">
    ${navItems.map((item) => {
      const Icon = item.icon;
      const isActive = activeTab === item.id;
      return jsx`<button
  key=${item.id}
  type="button"
  onClick=${() => setActiveTab(item.id)}
  className=${`flex flex-col items-center gap-1 px-2 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${isActive ? 'text-indigo-600' : 'text-slate-500'}`}>
  <${Icon}
    className="w-5 h-5" />
  <span>
    ${item.label.split(' ')[0]}
  </span>
</button>`;
    })}
  </nav>
  ${
    activeSession &&
    jsx`<${GuidedSessionPlayer}
  sessionData=${activeSession}
  profile=${profile}
  decks=${decks || []}
  onClose=${() => {
    setActiveSession(null);
    loadBootstrap();
  }}
  onSessionFinished=${() => {
    loadBootstrap();
  }} />`
  }
  ${
    showOnboarding &&
    jsx`<${OnboardingModal}
  profile=${profile}
  onClose=${() => setShowOnboarding(false)}
  onSaved=${loadBootstrap} />`
  }
  ${
    showSyncModal &&
    jsx`<${SyncAndMobileModal}
  onClose=${() => setShowSyncModal(false)}
  onSynced=${loadBootstrap} />`
  }
</div>`;
  }

  Object.assign(AG, { App });
})((window.AG = window.AG || {}));
