(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useMemo, useState } = React;
  const {
    Brain,
    CalendarClock,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Download,
    Eye,
    FileCode2,
    Folder,
    FolderInput,
    FolderOpen,
    FolderPlus,
    ImagePlus,
    Package,
    PauseCircle,
    Pencil,
    Play,
    PlayCircle,
    RotateCcw,
    Search,
    Shuffle,
    Target,
    Trash2,
    Upload,
    X,
  } = window.Icons;
  const {
    CardEditorModal,
    RichMathText,
    buildDeckHierarchyTree,
    extractAllFolderPaths,
    fileToCompactImageDataUri,
    formatFolderBreadcrumb,
    formatFutureDueHuman,
    formatLastReviewedHuman,
    getDeckLeafName,
    getDeckParentFolder,
    normalizeFolderPath,
    scheduleBackgroundCloudPush,
  } = AG;

  function DecksAndApkgView({
    decks,
    onStartDeck,
    onStartDeckIds,
    onStartBlindExamFolder,
    onRefresh,
  }) {
    const [selectedDeckId, setSelectedDeckId] = useState(null);
    const [deckCards, setDeckCards] = useState([]);
    const [loadingCards, setLoadingCards] = useState(false);
    const [importing, setImporting] = useState(false);
    const [notice, setNotice] = useState('');

    // Expansão de pastas/subpastas (aberto por padrão)
    const [collapsedPaths, setCollapsedPaths] = useState({});

    // Confirmação rápida de exclusão de baralho ou pasta
    const [confirmDeleteKey, setConfirmDeleteKey] = useState(null); // ex: 'deck-3' | 'folder-Exatas::Física'

    // Modal Criar / Mover / Renomear Pasta ou Baralho
    const [folderModal, setFolderModal] = useState(null);
    // folderModal: { mode: 'create' | 'edit_deck' | 'move_folder', parentPath, leafName, deck, oldPrefix, icon, color }

    // Busca Global & Filtro de Cartões
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchResults, setSearchResults] = useState(null);
    const [searching, setSearching] = useState(false);

    // Modal de edição completa de cartão
    const [editingCard, setEditingCard] = useState(null);
    const tree = useMemo(() => buildDeckHierarchyTree(decks), [decks]);
    const allFolderPaths = useMemo(() => extractAllFolderPaths(decks), [decks]);
    const isGlobalSearchActive = searchQuery.trim().length > 0 || statusFilter !== 'all';
    useEffect(() => {
      if (!isGlobalSearchActive) {
        setSearchResults(null);
        return;
      }
      let cancelled = false;
      setSearching(true);
      const t = setTimeout(async () => {
        try {
          const params = new URLSearchParams();
          if (searchQuery.trim()) params.set('q', searchQuery.trim());
          if (statusFilter !== 'all') params.set('filter', statusFilter);
          const res = await fetch(`/api/cards/search?${params.toString()}`);
          const data = await res.json();
          if (!cancelled) setSearchResults(data);
        } finally {
          if (!cancelled) setSearching(false);
        }
      }, 180);
      return () => {
        cancelled = true;
        clearTimeout(t);
      };
    }, [searchQuery, statusFilter, isGlobalSearchActive]);
    function toggleCollapse(fullPath) {
      setCollapsedPaths((prev) => ({
        ...prev,
        [fullPath]: !prev[fullPath],
      }));
    }
    async function reloadCurrentLists() {
      await onRefresh?.();
      if (selectedDeckId) {
        const res = await fetch(`/api/decks/${selectedDeckId}/cards`);
        if (res.ok) {
          const data = await res.json();
          setDeckCards(data.cards || []);
        } else {
          setSelectedDeckId(null);
        }
      }
      if (isGlobalSearchActive) {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (statusFilter !== 'all') params.set('filter', statusFilter);
        const res = await fetch(`/api/cards/search?${params.toString()}`);
        const data = await res.json();
        setSearchResults(data);
      }
    }
    async function inspectDeck(deckId) {
      if (selectedDeckId === deckId) {
        setSelectedDeckId(null);
        return;
      }
      setSelectedDeckId(deckId);
      setLoadingCards(true);
      try {
        const res = await fetch(`/api/decks/${deckId}/cards`);
        const data = await res.json();
        setDeckCards(data.cards || []);
      } finally {
        setLoadingCards(false);
      }
    }
    async function handleApkgUpload(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      setImporting(true);
      setNotice('');
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/import/apkg', {
          method: 'POST',
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Falha ao ler .apkg');
        scheduleBackgroundCloudPush();
        setNotice(
          `🎉 Pacote "${data.title}" importado com ${data.importedCount} cartões! Iniciando 1ª revisão 100% completa...`,
        );
        await onRefresh?.();
        if (data.deckId) {
          onStartDeck?.(data.deckId);
        }
      } catch (err) {
        setNotice(`⚠️ ${err.message}`);
      } finally {
        setImporting(false);
        e.target.value = '';
      }
    }
    async function handleDeleteCard(cardId) {
      await fetch(`/api/cards/${cardId}`, {
        method: 'DELETE',
      });
      scheduleBackgroundCloudPush();
      await reloadCurrentLists();
    }
    async function handleToggleSuspend(cardId) {
      await fetch(`/api/cards/${cardId}/suspend`, {
        method: 'POST',
      });
      scheduleBackgroundCloudPush();
      await reloadCurrentLists();
    }
    async function handleUpdateCardImage(cardId, file) {
      if (!file) return;
      const dataUri = await fileToCompactImageDataUri(file);
      await fetch(`/api/cards/${cardId}/image`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image_url: dataUri,
          image_caption: file.name.replace(/\.[^.]+$/, ''),
        }),
      });
      scheduleBackgroundCloudPush();
      await reloadCurrentLists();
    }
    async function handleDeleteDeckConfirmed(deck) {
      const key = `deck-${deck.id}`;
      if (confirmDeleteKey !== key) {
        setConfirmDeleteKey(key);
        return;
      }
      await fetch(`/api/decks/${deck.id}`, {
        method: 'DELETE',
      });
      setConfirmDeleteKey(null);
      if (selectedDeckId === deck.id) setSelectedDeckId(null);
      scheduleBackgroundCloudPush();
      setNotice(`🗑️ Baralho "${formatFolderBreadcrumb(deck.title)}" excluído com sucesso.`);
      await onRefresh?.();
    }
    async function handleDeleteFolderConfirmed(prefix) {
      const key = `folder-${prefix}`;
      if (confirmDeleteKey !== key) {
        setConfirmDeleteKey(key);
        return;
      }
      await fetch('/api/decks/delete-folder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prefix,
        }),
      });
      setConfirmDeleteKey(null);
      setSelectedDeckId(null);
      scheduleBackgroundCloudPush();
      setNotice(
        `🗑️ Pasta "${formatFolderBreadcrumb(prefix)}" e todas as suas subpastas foram excluídas.`,
      );
      await onRefresh?.();
    }
    async function handleSaveFolderModal(e) {
      e.preventDefault();
      if (!folderModal) return;
      const parentClean = normalizeFolderPath(folderModal.parentPath || '');
      const leafClean = normalizeFolderPath(folderModal.leafName || '');
      if (!leafClean) return;
      const fullTitle = parentClean ? `${parentClean}::${leafClean}` : leafClean;
      if (folderModal.mode === 'create') {
        await fetch('/api/decks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: fullTitle,
            icon: folderModal.icon || '📁',
            color: folderModal.color || '#6366f1',
          }),
        });
        setNotice(`📁 Pasta / Baralho "${formatFolderBreadcrumb(fullTitle)}" criado!`);
      } else if (folderModal.mode === 'edit_deck' && folderModal.deck) {
        await fetch(`/api/decks/${folderModal.deck.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: fullTitle,
            icon: folderModal.icon || folderModal.deck.icon || '📚',
            color: folderModal.color || folderModal.deck.color || '#6366f1',
          }),
        });
        setNotice(`📂 Movido/renomeado para "${formatFolderBreadcrumb(fullTitle)}"!`);
      } else if (folderModal.mode === 'move_folder' && folderModal.oldPrefix) {
        await fetch('/api/decks/move-folder', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            oldPrefix: folderModal.oldPrefix,
            newPrefix: fullTitle,
          }),
        });
        setNotice(`📂 Pasta movida/renomeada para "${formatFolderBreadcrumb(fullTitle)}"!`);
      }
      scheduleBackgroundCloudPush();
      setFolderModal(null);
      await reloadCurrentLists();
    }
    function renderCardRow(c, showDeckBadge = false) {
      return jsx`<div
  key=${c.id}
  className=${`rounded-2xl bg-white border p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition ${c.suspended ? 'border-amber-300 bg-amber-50/40 opacity-80' : 'border-slate-200'}`}>
  <div
    className="flex items-center gap-3 min-w-0">
    ${
      c.image_url &&
      jsx`<img
  src=${c.image_url}
  alt=${c.title}
  className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-50" />`
    }
    <div
      className="space-y-0.5 min-w-0">
      <div
        className="flex flex-wrap items-center gap-2">
        ${
          showDeckBadge &&
          c.deck_title &&
          jsx`<span
  className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-extrabold">
  ${c.deck_icon}
  ${' '}
  ${formatFolderBreadcrumb(c.deck_title)}
</span>`
        }
        ${
          c.suspended &&
          jsx`<span
  className="px-2 py-0.5 rounded-md bg-amber-200 text-amber-900 text-[10px] font-extrabold">
  ⏸️ Suspenso
</span>`
        }
        <span
          className="font-bold text-sm text-slate-900">
          <${RichMathText}
            text=${c.title || c.front}
            inline />
        </span>
        ${
          c.card_type === 'html_interactive' &&
          jsx`<span
  className="px-2 py-0.5 rounded-md bg-pink-100 text-pink-700 text-[10px] font-extrabold">
  HTML/Visual
</span>`
        }
        ${
          c.molecule_3d &&
          jsx`<span
  className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
  🧪 Química 3D
</span>`
        }
        ${
          c.mindmap?.branches?.length > 0 &&
          jsx`<span
  className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-800 text-[10px] font-extrabold">
  🕸️ Mapa Lacuna
</span>`
        }
        ${
          c.variants?.length > 0 &&
          jsx`<span
  className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
  ${'🎲 '}
  ${c.variants.length + 1}
  ${' Variantes'}
</span>`
        }
      </div>
      <div
        className="text-xs text-slate-500 truncate max-w-xl">
        <${RichMathText}
          text=${c.back}
          inline />
      </div>
    </div>
  </div>
  <div
    className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold shrink-0">
    <button
      type="button"
      onClick=${() => setEditingCard(c)}
      title="Editar texto, fórmulas LaTeX, alternativas ou mover de pasta/baralho"
      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 inline-flex items-center gap-1 cursor-pointer">
      <${Pencil}
        className="w-3.5 h-3.5" />
      Editar
    </button>
    <button
      type="button"
      onClick=${() => handleToggleSuspend(c.id)}
      className=${`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer ${c.suspended ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800' : 'bg-amber-50 hover:bg-amber-100 text-amber-800'}`}>
      ${
        c.suspended
          ? jsx`<${React.Fragment}>
  <${PlayCircle}
    className="w-3.5 h-3.5" />
  Reativar
<//>`
          : jsx`<${React.Fragment}>
  <${PauseCircle}
    className="w-3.5 h-3.5" />
  Suspender
<//>`
      }
    </button>
    <label
      title="Anexar ou trocar imagem deste cartão"
      className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 inline-flex items-center gap-1 cursor-pointer">
      <${ImagePlus}
        className="w-3.5 h-3.5" />
      ${c.image_url ? 'Img' : '+ Img'}
      <input
        type="file"
        accept="image/*"
        onChange=${(e) => {
          const f = e.target.files?.[0];
          if (f) handleUpdateCardImage(c.id, f);
          e.target.value = '';
        }}
        className="hidden" />
    </label>
    <span
      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
      ${'S: '}
      ${c.stability}
      ${'d · D: '}
      ${c.difficulty}
    </span>
    <button
      type="button"
      onClick=${() => handleDeleteCard(c.id)}
      title="Excluir cartão"
      className="p-1.5 rounded-lg hover:bg-rose-100 text-slate-400 hover:text-rose-600 cursor-pointer">
      <${Trash2}
        className="w-4 h-4" />
    </button>
  </div>
</div>`;
    }
    function renderTreeNode(node) {
      const isCollapsed = Boolean(collapsedPaths[node.fullPath]);
      const hasSubItems = node.children && node.children.length > 0;
      const directDeck = node.deck;
      const isInspectingThisDeck = directDeck && selectedDeckId === directDeck.id;
      const indentPx = node.depth * 22;
      const delKey = hasSubItems
        ? `folder-${node.fullPath}`
        : directDeck
          ? `deck-${directDeck.id}`
          : '';
      const isConfirmingDelete = delKey && confirmDeleteKey === delKey;
      return jsx`<div
  key=${node.fullPath}
  className="space-y-2.5">
  <div
    style=${{
      marginLeft: `${indentPx}px`,
    }}
    className=${`rounded-3xl bg-white border shadow-sm overflow-hidden transition ${hasSubItems ? 'border-indigo-200/90' : 'border-slate-200'}`}>
    <div
      className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
      <div
        className="flex items-start gap-3.5 min-w-0">
        ${
          hasSubItems
            ? jsx`<button
  type="button"
  onClick=${() => toggleCollapse(node.fullPath)}
  className="mt-1 p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 shrink-0 cursor-pointer"
  title=${isCollapsed ? 'Expandir subpastas' : 'Recolher subpastas'}>
  ${
    isCollapsed
      ? jsx`<${ChevronRight}
  className="w-4 h-4" />`
      : jsx`<${ChevronDown}
  className="w-4 h-4" />`
  }
</button>`
            : null
        }
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 shadow-sm text-white"
          style=${{
            backgroundColor: directDeck?.color || (hasSubItems ? '#4f46e5' : '#6366f1'),
          }}>
          ${
            hasSubItems
              ? isCollapsed
                ? jsx`<${Folder}
  className="w-6 h-6" />`
                : jsx`<${FolderOpen}
  className="w-6 h-6" />`
              : directDeck?.icon || '📚'
          }
        </div>
        <div
          className="min-w-0">
          <div
            className="flex flex-wrap items-center gap-2">
            ${
              node.depth > 0 &&
              jsx`<span
  className="text-[11px] font-bold text-slate-400">
  ${formatFolderBreadcrumb(getDeckParentFolder(node.fullPath))}
  ${' ›'}
</span>`
            }
            <h3
              className="text-base sm:text-lg font-extrabold text-slate-900">
              ${node.name}
            </h3>
            ${
              node.isFullyReviewed &&
              jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold inline-flex items-center gap-1">
  <${CheckCircle2}
    className="w-3 h-3 text-emerald-600" />
  Revisado (100%)
</span>`
            }
            ${
              !node.isFullyReviewed &&
              node.dueCount > 0 &&
              jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-extrabold">
  ${'⏰ '}
  ${node.dueCount}
  ${' p/ revisar agora'}
</span>`
            }
            ${
              !node.isFullyReviewed &&
              node.dueCount === 0 &&
              node.newCount > 0 &&
              jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-extrabold">
  ${(node.studiedCount || 0) === 0 ? `🆕 Novo (${node.newCount} cards)` : `⏳ ${node.studiedCount}/${node.totalCards} vistos`}
</span>`
            }
            ${
              hasSubItems &&
              jsx`<span
  className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold">
  ${node.children.length}
  ${' subpasta(s)'}
</span>`
            }
            ${
              node.htmlCount > 0 &&
              jsx`<span
  className="px-2 py-0.5 rounded-full bg-pink-100 text-pink-800 text-[10px] font-extrabold inline-flex items-center gap-1">
  <${FileCode2}
    className="w-3 h-3" />
  ${node.htmlCount}
  ${' HTML'}
</span>`
            }
            ${
              node.suspendedCount > 0 &&
              jsx`<span
  className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
  ${node.suspendedCount}
  ${' suspenso(s)'}
</span>`
            }
          </div>
          ${
            directDeck?.description &&
            !hasSubItems &&
            jsx`<p
  className="text-xs text-slate-500 mt-0.5 line-clamp-1">
  <${RichMathText}
    text=${directDeck.description}
    inline />
</p>`
          }
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5 text-xs font-bold">
            <span
              className="text-slate-600">
              ${node.totalCards}
              ${' cartões'}
            </span>
            <span
              className="text-indigo-600">
              ${node.newCount}
              ${' novos'}
            </span>
            <span
              className="text-amber-600">
              ${node.dueCount}
              ${' p/ revisar'}
            </span>
            <span
              className="text-emerald-600">
              ${'Domínio: '}
              ${node.masteryPercent}
              %
            </span>
            ${
              node.lastReviewMs > 0 &&
              jsx`<span
  className="text-slate-500 font-semibold">
  ${'· '}
  ${formatLastReviewedHuman(node.lastReviewMs)}
</span>`
            }
            ${
              node.isFullyReviewed &&
              node.nextDueMs &&
              jsx`<span
  className="px-2.5 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-extrabold inline-flex items-center gap-1">
  <${CalendarClock}
    className="w-3.5 h-3.5 text-sky-600" />
  ${'Próxima revisão: '}
  ${formatFutureDueHuman(node.nextDueMs)}
</span>`
            }
          </div>
        </div>
      </div>
      <div
        className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick=${() =>
            setFolderModal({
              mode: 'create',
              parentPath: node.fullPath,
              leafName: '',
              icon: '📂',
              color: directDeck?.color || '#6366f1',
            })}
          title="Criar subpasta ou sub-subpasta aqui dentro"
          className="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer">
          <${FolderPlus}
            className="w-3.5 h-3.5" />
          + Subpasta
        </button>
        <button
          type="button"
          onClick=${() => {
            if (hasSubItems) {
              setFolderModal({
                mode: 'move_folder',
                oldPrefix: node.fullPath,
                parentPath: getDeckParentFolder(node.fullPath),
                leafName: node.name,
                icon: '📁',
                color: '#4f46e5',
              });
            } else if (directDeck) {
              setFolderModal({
                mode: 'edit_deck',
                deck: directDeck,
                parentPath: getDeckParentFolder(directDeck.title),
                leafName: getDeckLeafName(directDeck.title),
                icon: directDeck.icon || '📚',
                color: directDeck.color || '#6366f1',
              });
            }
          }}
          title="Mover para outra pasta/subpasta ou renomear"
          className="px-2.5 py-2 rounded-xl btn-duo-neutral text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer">
          <${FolderInput}
            className="w-3.5 h-3.5 text-indigo-600" />
          Mover / Nome
        </button>
        ${
          directDeck &&
          jsx`<${React.Fragment}>
  <button
    type="button"
    onClick=${() => inspectDeck(directDeck.id)}
    className="px-2.5 py-2 rounded-xl btn-duo-neutral text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer">
    <${Eye}
      className="w-3.5 h-3.5" />
    ${isInspectingThisDeck ? 'Ocultar' : 'Cartões'}
  </button>
  <button
    type="button"
    onClick=${async () => {
      try {
        const res = await fetch(`/api/export/apkg/${directDeck.id}`);
        if (!res.ok) throw new Error('Falha ao exportar .apkg');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const safeName =
          String(directDeck.title || 'baralho')
            .replace(/[^a-zA-Z0-9À-ÿ_\-]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'baralho';
        a.href = url;
        a.download = `${safeName}.apkg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } catch (err) {
        setNotice(err.message || 'Erro ao exportar .apkg');
      }
    }}
    title="Exportar .apkg compatível com Anki"
    className="px-2.5 py-2 rounded-xl btn-duo-neutral text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer">
    <${Download}
      className="w-3.5 h-3.5 text-sky-600" />
    .apkg
  </button>
<//>`
        }
        ${
          isConfirmingDelete
            ? jsx`<div
  className="inline-flex items-center gap-1 bg-rose-50 border border-rose-300 rounded-xl px-2 py-1">
  <button
    type="button"
    onClick=${() => (hasSubItems ? handleDeleteFolderConfirmed(node.fullPath) : directDeck && handleDeleteDeckConfirmed(directDeck))}
    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer">
    Confirmar Excluir!
  </button>
  <button
    type="button"
    onClick=${() => setConfirmDeleteKey(null)}
    className="px-2 py-1 rounded-lg text-xs font-bold text-slate-600 hover:bg-white cursor-pointer">
    Cancelar
  </button>
</div>`
            : jsx`<button
  type="button"
  onClick=${() => (hasSubItems ? handleDeleteFolderConfirmed(node.fullPath) : directDeck && handleDeleteDeckConfirmed(directDeck))}
  title=${hasSubItems ? 'Excluir pasta e subbaralhos' : 'Excluir baralho'}
  className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">
  <${Trash2}
    className="w-4 h-4" />
</button>`
        }
        <button
          type="button"
          onClick=${async () => {
            if (hasSubItems) {
              await fetch('/api/decks/folder-exam-mode', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  prefix: node.fullPath,
                }),
              });
            } else if (directDeck) {
              await fetch(`/api/decks/${directDeck.id}/exam-mode`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
              });
            }
            scheduleBackgroundCloudPush();
            await onRefresh?.();
          }}
          title="Ativar Retenção 95% FSRS (encurta intervalos antes de provas!)"
          className=${`px-2.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer border transition ${directDeck?.exam_mode ? 'bg-rose-600 text-white border-rose-700 shadow-xs' : 'bg-rose-50/70 hover:bg-rose-100 text-rose-700 border-rose-200'}`}>
          <${Target}
            className="w-3.5 h-3.5" />
          ${directDeck?.exam_mode ? 'Prova 95% ON' : 'Prova 95%'}
        </button>
        ${
          hasSubItems &&
          node.totalCards > 0 &&
          jsx`<button
  type="button"
  onClick=${() => onStartBlindExamFolder?.(node.fullPath)}
  title="Embaralha todos os subbaralhos ocultando o nome da subpasta até você responder!"
  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
  <${Shuffle}
    className="w-3.5 h-3.5" />
  Prova Misturada
</button>`
        }
        <button
          type="button"
          disabled=${node.totalCards === 0}
          onClick=${() => {
            if (hasSubItems && node.allDeckIds.length > 0) {
              onStartDeckIds?.(node.allDeckIds);
            } else if (directDeck) {
              onStartDeck?.(directDeck.id);
            }
          }}
          title=${node.isFullyReviewed ? 'Este baralho já está em dia! Clique caso queira fazer um treino extra antecipado.' : 'Revisar todos os cartões pendentes/novos deste baralho'}
          className=${`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 ${node.totalCards === 0 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : node.isFullyReviewed ? 'btn-duo-neutral text-indigo-700 cursor-pointer' : 'btn-duo-green cursor-pointer'}`}>
          ${
            node.isFullyReviewed
              ? jsx`<${React.Fragment}>
  <${RotateCcw}
    className="w-3.5 h-3.5" />
  ${hasSubItems ? 'Rever Pasta' : 'Rever Extra'}
<//>`
              : jsx`<${React.Fragment}>
  <${Play}
    className="w-3.5 h-3.5 fill-current" />
  ${hasSubItems ? `Revisar Pasta (${node.newCount + node.dueCount})` : node.newCount === node.totalCards ? `Estudar 100% (${node.totalCards})` : `Revisar (${node.newCount + node.dueCount})`}
<//>`
          }
        </button>
      </div>
    </div>
    ${
      isInspectingThisDeck &&
      jsx`<div
  className="border-t border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-3">
  <div
    className="text-xs font-extrabold uppercase text-slate-500 flex items-center gap-1.5">
    <${Brain}
      className="w-4 h-4 text-indigo-600" />
    Cartões de "
    ${formatFolderBreadcrumb(directDeck.title)}
    "
  </div>
  ${
    loadingCards
      ? jsx`<div
  className="text-sm text-slate-500 py-4">
  Carregando cartões...
</div>`
      : deckCards.length === 0
        ? jsx`<div
  className="text-xs text-slate-500 py-3">
  Esta pasta/baralho ainda está vazia. Gere cartões na aba Prompt & Importar, Estúdio HTML ou crie subpastas!
</div>`
        : jsx`<div
  className="space-y-2">
  ${deckCards.map((c) => renderCardRow(c, false))}
</div>`
  }
</div>`
    }
  </div>
  ${
    hasSubItems &&
    !isCollapsed &&
    jsx`<div
  className="space-y-2.5">
  ${node.children.map((child) => renderTreeNode(child))}
</div>`
  }
</div>`;
    }
    return jsx`<div
  className="space-y-6 animate-pop">
  <div
    className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
    <div
      className="space-y-1.5 max-w-2xl">
      <div
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold uppercase">
        <${Package}
          className="w-3.5 h-3.5" />
        Pastas, Subpastas e Sub-subpastas Estilo Anki + Pacotes .apkg
      </div>
      <h1
        className="text-2xl font-extrabold text-slate-900">
        Organizador de Pastas, Editor Global & .apkg
      </h1>
      <p
        className="text-sm text-slate-600 leading-relaxed">
        ${'Organize em quantos níveis quiser (ex.: '}
        <strong>
          Exatas › Física › Cinemática
        </strong>
        ), estude uma pasta inteira de uma vez, mova baralhos, edite fórmulas LaTeX ou exclua baralhos.
      </p>
    </div>
    <div
      className="flex flex-wrap items-center gap-2.5 shrink-0">
      <button
        type="button"
        onClick=${() =>
          setFolderModal({
            mode: 'create',
            parentPath: '',
            leafName: '',
            icon: '📁',
            color: '#6366f1',
          })}
        className="px-4 py-3 rounded-2xl btn-duo-neutral font-extrabold text-xs sm:text-sm text-indigo-700 inline-flex items-center gap-2 cursor-pointer">
        <${FolderPlus}
          className="w-4 h-4" />
        Nova Pasta / Subpasta
      </button>
      <label
        className="px-4 py-3 rounded-2xl btn-duo-primary font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer">
        <${Upload}
          className="w-4 h-4" />
        ${importing ? 'Lendo .apkg...' : 'Importar .apkg'}
        <input
          type="file"
          accept=".apkg"
          onChange=${handleApkgUpload}
          disabled=${importing}
          className="hidden" />
      </label>
    </div>
  </div>
  <div
    className="rounded-3xl bg-white border-2 border-indigo-100 p-4 sm:p-5 shadow-sm space-y-3">
    <div
      className="flex flex-col sm:flex-row gap-3">
      <div
        className="relative flex-1">
        <${Search}
          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value=${searchQuery}
          onChange=${(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar em todas as pastas por pergunta, resposta, fórmula ou #tag..."
          className="w-full pl-10 pr-9 py-2.5 rounded-2xl border border-slate-300 focus:border-indigo-500 focus:outline-none text-xs sm:text-sm font-semibold" />
        ${
          searchQuery &&
          jsx`<button
  type="button"
  onClick=${() => setSearchQuery('')}
  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
  <${X}
    className="w-4 h-4" />
</button>`
        }
      </div>
      <div
        className="flex flex-wrap gap-1.5">
        ${[
          {
            id: 'all',
            label: 'Todos',
          },
          {
            id: 'active',
            label: 'Ativos',
          },
          {
            id: 'suspended',
            label: '⏸️ Suspensos',
          },
          {
            id: 'images',
            label: '🖼️ Com Imagem',
          },
          {
            id: 'html',
            label: '🧩 HTML/Oclusão',
          },
        ].map(
          (f) => jsx`<button
  key=${f.id}
  type="button"
  onClick=${() => setStatusFilter(f.id)}
  className=${`px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${statusFilter === f.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
  ${f.label}
</button>`,
        )}
      </div>
    </div>
    ${
      isGlobalSearchActive &&
      jsx`<div
  className="pt-2 border-t border-slate-100 space-y-2.5">
  <div
    className="flex items-center justify-between text-xs font-extrabold text-indigo-700">
    <span>
      ${searching ? 'Buscando na coleção...' : `🔍 ${searchResults?.totalFound ?? 0} cartão(ões) encontrado(s)`}
    </span>
    <button
      type="button"
      onClick=${() => {
        setSearchQuery('');
        setStatusFilter('all');
      }}
      className="text-slate-500 hover:text-slate-800 cursor-pointer">
      Fechar busca
    </button>
  </div>
  <div
    className="space-y-2 max-h-96 overflow-y-auto pr-1">
    ${(searchResults?.cards || []).map((c) => renderCardRow(c, true))}
  </div>
</div>`
    }
  </div>
  ${
    notice &&
    jsx`<div
  className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-bold text-emerald-900 flex items-center justify-between gap-2">
  <div
    className="flex items-center gap-2">
    <${CheckCircle2}
      className="w-5 h-5 text-emerald-600 shrink-0" />
    <span>
      ${notice}
    </span>
  </div>
  <button
    type="button"
    onClick=${() => setNotice('')}
    className="text-emerald-700 hover:text-emerald-950 text-xs font-bold cursor-pointer">
    Fechar
  </button>
</div>`
  }
  <div
    className="space-y-3">
    ${tree.map((node) => renderTreeNode(node))}
  </div>
  ${
    folderModal &&
    jsx`<div
  className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
  <form
    onSubmit=${handleSaveFolderModal}
    className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-indigo-100 space-y-4 animate-pop">
    <div
      className="flex items-start justify-between gap-3">
      <div>
        <span
          className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-extrabold uppercase">
          Hierarquia Estilo Anki
        </span>
        <h2
          className="text-lg font-extrabold text-slate-900 mt-1">
          ${folderModal.mode === 'create' ? 'Criar Pasta, Subpasta ou Baralho' : 'Mover para Pasta / Renomear'}
        </h2>
      </div>
      <button
        type="button"
        onClick=${() => setFolderModal(null)}
        className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer">
        <${X}
          className="w-5 h-5" />
      </button>
    </div>
    <div>
      <label
        className="block text-xs font-bold text-slate-700 mb-1">
        Pasta Pai (deixe na Raiz ou escolha qualquer pasta/subpasta):
      </label>
      <select
        value=${folderModal.parentPath}
        onChange=${(e) =>
          setFolderModal({
            ...folderModal,
            parentPath: e.target.value,
          })}
        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white">
        <option
          value="">
          🏠 Raiz Principal (sem pasta pai)
        </option>
        ${allFolderPaths
          .filter(
            (p) =>
              folderModal.mode !== 'move_folder' ||
              (p !== folderModal.oldPrefix && !p.startsWith(`${folderModal.oldPrefix}::`)),
          )
          .map(
            (p) => jsx`<option
  key=${p}
  value=${p}>
  ${'📁 '}
  ${formatFolderBreadcrumb(p)}
</option>`,
          )}
      </select>
    </div>
    <div>
      <label
        className="block text-xs font-bold text-slate-700 mb-1">
        ${'Nome (dica: você também pode usar '}
        <code>
          ::
        </code>
        ${' para criar subníveis de uma vez, ex:'}
        ${' '}
        <code>
          Física::Cinemática
        </code>
        )
      </label>
      <input
        type="text"
        autoFocus
        required
        value=${folderModal.leafName}
        onChange=${(e) =>
          setFolderModal({
            ...folderModal,
            leafName: e.target.value,
          })}
        placeholder="Ex: Exatas::Física::Cinemática"
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
    </div>
    <div
      className="p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900">
      <strong>
        Caminho final:
      </strong>
      ${' '}
      ${formatFolderBreadcrumb(folderModal.parentPath ? `${folderModal.parentPath}::${folderModal.leafName || '...'}` : folderModal.leafName || '...')}
    </div>
    <div
      className="flex justify-end gap-2 pt-1">
      <button
        type="button"
        onClick=${() => setFolderModal(null)}
        className="px-4 py-2.5 rounded-xl btn-duo-neutral text-xs font-bold cursor-pointer">
        Cancelar
      </button>
      <button
        type="submit"
        className="px-5 py-2.5 rounded-xl btn-duo-green text-xs font-extrabold cursor-pointer">
        Salvar Pasta / Baralho
      </button>
    </div>
  </form>
</div>`
  }
  ${
    editingCard &&
    jsx`<${CardEditorModal}
  card=${editingCard}
  decks=${decks}
  onClose=${() => setEditingCard(null)}
  onSaved=${reloadCurrentLists} />`
  }
</div>`;
  }

  Object.assign(AG, { DecksAndApkgView });
})((window.AG = window.AG || {}));
