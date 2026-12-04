(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useMemo, useRef, useState } = React;
  const {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Clock,
    Dices,
    Flame,
    FolderOpen,
    Heart,
    Keyboard,
    Lightbulb,
    PenTool,
    Pencil,
    RotateCcw,
    RotateCw,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    Trophy,
    Volume2,
    X,
  } = window.Icons;
  const {
    CardEditorModal,
    HtmlSandboxRunner,
    MindMapClozePlayer,
    Molecule3DViewer,
    RichMathText,
    ScratchpadDrawer,
    buildCleanClozeDistractors,
    buildCompleteWordBankBlocks,
    deriveCardSmartHint,
    extractCoreAnswerOnly,
    extractQuizAnswerSummary,
    hasInteractiveHtmlControls,
    mergeBrokenMathBlocks,
    parseClozeSegments,
    repairCorruptedLatexControlChars,
    scheduleBackgroundCloudPush,
    shuffleArray,
    similarityRatio,
    speakText,
    splitPreservingMath,
    stripLatexToPlainMath,
    unwrapAllClozeText,
  } = AG;

  function GuidedSessionPlayer({ sessionData, profile, decks = [], onClose, onSessionFinished }) {
    const [steps, setSteps] = useState(() => sessionData?.steps || []);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [combo, setCombo] = useState(0);
    const [maxCombo, setMaxCombo] = useState(1);
    const [sessionXp, setSessionXp] = useState(0);
    const [correctCount, setCorrectCount] = useState(0);
    const [hintsUsed, setHintsUsed] = useState(0);
    const [showHintBanner, setShowHintBanner] = useState('');
    const [feedback, setFeedback] = useState(null);
    const [showManualIntervals, setShowManualIntervals] = useState(false);
    const [finished, setFinished] = useState(false);
    const [editingCard, setEditingCard] = useState(null);
    const [stepResetNonce, setStepResetNonce] = useState(0);
    const [liveElapsedMs, setLiveElapsedMs] = useState(0);

    // Estados específicos por tipo de exercício
    const [selectedQuizOption, setSelectedQuizOption] = useState(null);
    const [pickedWordIndices, setPickedWordIndices] = useState([]);
    const [typedValue, setTypedValue] = useState('');
    const [selectedLeftPair, setSelectedLeftPair] = useState(null);
    const [selectedRightPair, setSelectedRightPair] = useState(null);
    const [matchedCardIds, setMatchedCardIds] = useState([]);
    const [pairMistakeFlash, setPairMistakeFlash] = useState(false);
    const [zoomedImageUrl, setZoomedImageUrl] = useState('');
    const [isFlashcardFlipped, setIsFlashcardFlipped] = useState(false);
    const [mentalDraft, setMentalDraft] = useState('');
    const [showScratchpad, setShowScratchpad] = useState(false);
    const [variantOffset, setVariantOffset] = useState(0);
    const [stepHintLevel, setStepHintLevel] = useState(0);
    const [eliminatedOptions, setEliminatedOptions] = useState([]);
    const [hintedPairCardId, setHintedPairCardId] = useState(null);
    const [mindmapHintTrigger, setMindmapHintTrigger] = useState(0);
    const accumulatedMsRef = useRef(0);
    const lastTickMsRef = useRef(Date.now());
    const errorCountsRef = useRef({});
    const rescuedCardsRef = useRef(new Set());
    // Histórico por stepId para suportar "← Voltar" / "↺ Refazer" e estatísticas finais de tempo médio
    const stepRecordsRef = useRef({});
    const isBlindExam = Boolean(sessionData?.blindExam);
    const currentStep = steps[currentIndex] || null;
    const rawCard = currentStep?.card || null;

    // Rotaciona valores numéricos automaticamente em Questões Práticas com `variants` (anti-decoreba de gabarito!)
    const card = useMemo(() => {
      if (!rawCard) return null;
      const variants = Array.isArray(rawCard.variants) ? rawCard.variants : [];
      if (variants.length === 0) return rawCard;
      const pool = [
        {
          front: rawCard.front,
          back: rawCard.back,
          distractors: rawCard.distractors || [],
        },
        ...variants,
      ];
      const idx = (Number(rawCard.reps || 0) + variantOffset) % pool.length;
      if (idx === 0) {
        return {
          ...rawCard,
          _variantIdx: 0,
          _variantTotal: pool.length,
        };
      }
      const chosen = pool[idx];
      return {
        ...rawCard,
        front: chosen.front || rawCard.front,
        back: chosen.back || rawCard.back,
        distractors: chosen.distractors?.length ? chosen.distractors : rawCard.distractors,
        _variantIdx: idx,
        _variantTotal: pool.length,
      };
    }, [rawCard, variantOffset]);
    useEffect(() => {
      setVariantOffset(0);
    }, [currentIndex, currentStep?.stepId]);
    useEffect(() => {
      accumulatedMsRef.current = 0;
      lastTickMsRef.current = Date.now();
      setLiveElapsedMs(0);
      setHintsUsed(0);
      setShowHintBanner('');
      setFeedback(null);
      setShowManualIntervals(false);
      setSelectedQuizOption(null);
      setPickedWordIndices([]);
      setTypedValue('');
      setSelectedLeftPair(null);
      setSelectedRightPair(null);
      setMatchedCardIds([]);
      setIsFlashcardFlipped(false);
      setMentalDraft('');
      setStepHintLevel(0);
      setEliminatedOptions([]);
      setHintedPairCardId(null);
      setMindmapHintTrigger(0);
    }, [currentIndex, currentStep?.stepId, stepResetNonce]);

    // Cronômetro discreto por card (pausa automaticamente durante feedback, editor de card ou zoom de imagem)
    const isTimerPaused = Boolean(
      finished ||
      feedback ||
      editingCard ||
      zoomedImageUrl ||
      !currentStep ||
      currentStep.stepType === 'teach',
    );
    useEffect(() => {
      lastTickMsRef.current = Date.now();
      if (isTimerPaused) return undefined;
      const id = setInterval(() => {
        const now = Date.now();
        const delta = Math.max(0, Math.min(2000, now - lastTickMsRef.current));
        lastTickMsRef.current = now;
        accumulatedMsRef.current += delta;
        setLiveElapsedMs(accumulatedMsRef.current);
      }, 250);
      return () => clearInterval(id);
    }, [isTimerPaused, currentIndex, currentStep?.stepId, stepResetNonce]);

    // Resumo conciso para o botão do Quiz (evita entregar gabarito quando `back` tem passo a passo de várias linhas!)
    const quizCorrectDisplay = useMemo(() => {
      if (!card) return '';
      return extractQuizAnswerSummary(card.back, card.distractors || []);
    }, [card]);

    // Opções embaralhadas para Quiz e Cloze
    const quizOptions = useMemo(() => {
      if (!card) return [];
      const raw = [quizCorrectDisplay, ...(card.distractors || []).slice(0, 3)].map((item) =>
        unwrapAllClozeText(item),
      );
      return shuffleArray(Array.from(new Set(raw)));
    }, [card, quizCorrectDisplay, currentStep?.stepId, stepResetNonce]);
    const clozeParsed = useMemo(() => {
      if (!card)
        return {
          segments: [],
          target: '',
        };
      const fallbackTarget = unwrapAllClozeText(card.cloze_target || card.back).trim();
      const rawSentence = card.cloze_sentence || `${card.front}: {{c1::${fallbackTarget}}}`;
      let segments = parseClozeSegments(rawSentence);
      let firstCloze = segments.find((s) => s.type === 'cloze');
      if (!firstCloze) {
        const cleanSentence = unwrapAllClozeText(rawSentence);
        const pos = fallbackTarget ? cleanSentence.indexOf(fallbackTarget) : -1;
        if (pos !== -1 && fallbackTarget) {
          segments = [
            ...(pos > 0
              ? [
                  {
                    type: 'text',
                    value: cleanSentence.slice(0, pos),
                  },
                ]
              : []),
            {
              type: 'cloze',
              clozeNum: 1,
              answer: fallbackTarget,
              hint: '',
            },
            ...(pos + fallbackTarget.length < cleanSentence.length
              ? [
                  {
                    type: 'text',
                    value: cleanSentence.slice(pos + fallbackTarget.length),
                  },
                ]
              : []),
          ];
        } else {
          segments = [
            {
              type: 'text',
              value: `${unwrapAllClozeText(card.front)}: `,
            },
            {
              type: 'cloze',
              clozeNum: 1,
              answer: fallbackTarget,
              hint: '',
            },
          ];
        }
        firstCloze = segments.find((s) => s.type === 'cloze');
      }
      return {
        segments,
        target: firstCloze?.answer || fallbackTarget,
      };
    }, [card]);
    const clozeOptions = useMemo(() => {
      if (!card) return [];
      const target = clozeParsed.target || unwrapAllClozeText(card.cloze_target || card.back);
      const cleanDistractors = buildCleanClozeDistractors(target, card.distractors || []);
      return shuffleArray([target, ...cleanDistractors]);
    }, [card, clozeParsed, currentStep?.stepId]);
    const wordBankTargetBlocks = useMemo(() => {
      if (!card) return [];
      const completeFromBack = buildCompleteWordBankBlocks(card.back, 9);
      if (card.word_bank?.correctBlocks?.length) {
        const hasCorruptedNewlines = card.word_bank.correctBlocks.some((b) => {
          const s = String(b || '');
          return repairCorruptedLatexControlChars(s) !== s || /\n|<br/i.test(s);
        });
        if (!hasCorruptedNewlines && card.word_bank.correctBlocks.length <= 10) {
          const saved = mergeBrokenMathBlocks(card.word_bank.correctBlocks);
          const savedPlain = stripLatexToPlainMath(saved.join(' '));
          const fullPlain = stripLatexToPlainMath(extractCoreAnswerOnly(card.back));
          // Se os blocos salvos cobrem 100% da resposta sem truncamento nem \n literal, usa-os!
          if (saved.length > 0 && savedPlain.length >= fullPlain.length * 0.88) {
            return saved;
          }
        }
      }
      return completeFromBack.length > 0 ? completeFromBack : splitPreservingMath(card.back);
    }, [card]);
    const wordBankPool = useMemo(() => {
      if (!card) return [];
      const distractors = mergeBrokenMathBlocks(
        card.word_bank?.distractorBlocks || ['nunca', 'inverso'],
      );
      return shuffleArray(
        [...wordBankTargetBlocks, ...distractors].map((text, idx) => ({
          id: `${idx}-${text}`,
          text,
        })),
      );
    }, [card, wordBankTargetBlocks, currentStep?.stepId]);
    const shuffledRightPairs = useMemo(() => {
      if (currentStep?.stepType !== 'match_pairs') return [];
      return shuffleArray(currentStep.pairs || []);
    }, [currentStep]);
    async function submitCardReview({
      correct,
      accuracy = null,
      almostNote = '',
      manualRating = null,
    }) {
      if (!card) return;
      if (!isTimerPaused) {
        accumulatedMsRef.current += Math.max(0, Date.now() - lastTickMsRef.current);
        lastTickMsRef.current = Date.now();
      }
      const elapsed = Math.max(800, accumulatedMsRef.current);
      setLiveElapsedMs(elapsed);
      let spawnedStepIds = [];
      try {
        const res = await fetch('/api/review', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            cardId: card.id,
            correct,
            accuracy,
            responseTimeMs: elapsed,
            hintsUsed,
            attempts: 1,
            manualRating,
            exerciseMode: currentStep.stepType,
            consolidationOnly: Boolean(currentStep?.consolidationOnly),
          }),
        });
        const data = await res.json();
        if (correct) {
          setCombo((c) => {
            const next = c + 1;
            setMaxCombo((m) => Math.max(m, next));
            return next;
          });
          setCorrectCount((c) => c + 1);
        } else {
          setCombo(0);
          const nextErrs = (errorCountsRef.current[card.id] || 0) + 1;
          errorCountsRef.current[card.id] = nextErrs;
          const updatedCardObj = data.card || card;
          const totalLapses = Number(updatedCardObj.lapses || 0);

          // Se o usuário errar 2-3 vezes (na sessão ou acumulado), lança automaticamente um Card Teórico de Resgate + Frente e Verso!
          if (
            (nextErrs >= 2 || totalLapses >= 2) &&
            !rescuedCardsRef.current.has(`${card.id}-${nextErrs}`)
          ) {
            rescuedCardsRef.current.add(`${card.id}-${nextErrs}`);
            const rescueTeachId = `rescue-teach-${card.id}-${Date.now()}`;
            const rescueFlashId = `rescue-flash-${card.id}-${Date.now() + 1}`;
            spawnedStepIds = [rescueTeachId, rescueFlashId];
            setSteps((prev) => {
              const copy = [...prev];
              copy.splice(
                currentIndex + 1,
                0,
                {
                  stepId: rescueTeachId,
                  stepType: 'teach',
                  isRetry: true,
                  instructionBanner:
                    '🆘 Card Teórico de Resgate: você teve dificuldades neste ponto — releia com calma a resolução antes de tentarmos de novo!',
                  card: updatedCardObj,
                },
                {
                  stepId: rescueFlashId,
                  stepType: 'flashcard',
                  isRetry: true,
                  instructionBanner:
                    '🃏 Agora que revisou o Card Teórico, puxe pela memória no Frente → Verso:',
                  card: updatedCardObj,
                },
              );
              return copy;
            });
          } else if (!currentStep.isRetry) {
            // 1º erro: agenda repetição ao final da sessão começando pelo Frente -> Verso!
            const retryFlashId = `retry-flash-${card.id}-${Date.now()}`;
            spawnedStepIds = [retryFlashId];
            setSteps((prev) => [
              ...prev,
              {
                stepId: retryFlashId,
                stepType: 'flashcard',
                isRetry: true,
                instructionBanner:
                  '🔁 Segunda chance guiada (Frente → Verso)! Vamos fixar esse conceito:',
                card: updatedCardObj,
              },
            ]);
          }
        }
        const earnedXp = data.evaluation?.xpAwarded || (correct ? 12 : 5);
        setSessionXp((x) => x + earnedXp);
        scheduleBackgroundCloudPush();
        stepRecordsRef.current[currentStep.stepId] = {
          stepId: currentStep.stepId,
          cardId: card.id,
          prevSnapshot: data.prevSnapshot || null,
          elapsedMs: elapsed,
          masteryScore: data.evaluation?.masteryScore ?? (correct ? 85 : 25),
          correct: Boolean(correct),
          xpEarned: earnedXp,
          spawnedStepIds,
        };
        setFeedback({
          correct,
          almostNote,
          label: data.evaluation?.label || (correct ? 'Mandou bem!' : 'Vamos reforçar!'),
          coachMessage: data.evaluation?.coachMessage || '',
          understandingDiag: data.evaluation?.understandingDiag || '',
          masteryScore: data.evaluation?.masteryScore ?? null,
          responseTimeSec: data.evaluation?.responseTimeSec ?? Math.round(elapsed / 100) / 10,
          humanInterval: data.scheduled?.humanInterval || 'amanhã',
          retrievability: data.scheduled?.retrievability
            ? Math.round(data.scheduled.retrievability * 100)
            : 92,
          xp: earnedXp,
          updatedCard: data.card || card,
        });
      } catch {
        stepRecordsRef.current[currentStep.stepId] = {
          stepId: currentStep.stepId,
          cardId: card.id,
          prevSnapshot: null,
          elapsedMs: elapsed,
          masteryScore: correct ? 82 : 25,
          correct: Boolean(correct),
          xpEarned: correct ? 12 : 5,
          spawnedStepIds: [],
        };
        setFeedback({
          correct,
          almostNote,
          label: correct ? 'Excelente!' : 'Vamos revisar juntos',
          coachMessage: card.explanation || '',
          understandingDiag: '',
          masteryScore: correct ? 82 : 25,
          responseTimeSec: Math.round(elapsed / 100) / 10,
          humanInterval: correct ? '3 dias' : '5 minutos',
          retrievability: correct ? 94 : 65,
          xp: correct ? 12 : 5,
          updatedCard: card,
        });
      }
    }
    async function undoRecordedStep(stepObj) {
      if (!stepObj) return;
      const rec = stepRecordsRef.current[stepObj.stepId];
      if (!rec) return;
      delete stepRecordsRef.current[stepObj.stepId];
      if (rec.xpEarned) {
        setSessionXp((x) => Math.max(0, x - rec.xpEarned));
      }
      if (rec.correct) {
        setCorrectCount((c) => Math.max(0, c - 1));
      }
      if (rec.spawnedStepIds?.length) {
        const toRemove = new Set(rec.spawnedStepIds);
        setSteps((prev) => prev.filter((s) => !toRemove.has(s.stepId)));
      }
      if (rec.cardId && rec.prevSnapshot) {
        try {
          const res = await fetch('/api/review/undo', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              cardId: rec.cardId,
              prevSnapshot: rec.prevSnapshot,
            }),
          });
          const data = await res.json();
          if (data?.card) {
            setSteps((prev) =>
              prev.map((s) =>
                s.card?.id === data.card.id
                  ? {
                      ...s,
                      card: data.card,
                    }
                  : s,
              ),
            );
          }
          scheduleBackgroundCloudPush();
        } catch {
          // Ignora erro offline silencioso
        }
      }
    }
    async function handleRedoCurrentStep() {
      if (!currentStep) return;
      await undoRecordedStep(currentStep);
      setStepResetNonce((n) => n + 1);
    }
    async function handleGoBackStep() {
      // Se respondeu o card atual e clicou em "← Voltar": desfaz o atual e recua para o card anterior (se houver), resetando a resposta dele!
      if (feedback && currentStep) {
        await undoRecordedStep(currentStep);
      }
      if (currentIndex <= 0) {
        setStepResetNonce((n) => n + 1);
        return;
      }
      const prevStep = steps[currentIndex - 1];
      await undoRecordedStep(prevStep);
      setCurrentIndex((i) => Math.max(0, i - 1));
    }
    function handleInlineCardSaved(updatedCard) {
      if (!updatedCard?.id) return;
      setSteps((prev) =>
        prev.map((s) =>
          s.card?.id === updatedCard.id
            ? {
                ...s,
                card: {
                  ...s.card,
                  ...updatedCard,
                },
              }
            : s,
        ),
      );
    }
    async function handleManualIntervalOverride(rating) {
      if (!card) return;
      // Se já houve revisão neste passo, desfaz antes de gravar o intervalo forçado manualmente
      const existingRec = stepRecordsRef.current[currentStep?.stepId];
      if (existingRec?.prevSnapshot) {
        await fetch('/api/review/undo', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            cardId: card.id,
            prevSnapshot: existingRec.prevSnapshot,
          }),
        }).catch(() => {});
      }
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cardId: card.id,
          correct: rating >= 2,
          manualRating: rating,
          forceManualRating: true,
          responseTimeMs: existingRec?.elapsedMs || liveElapsedMs || 6000,
          exerciseMode: currentStep.stepType,
        }),
      });
      const data = await res.json();
      if (data.scheduled) {
        if (existingRec && data.prevSnapshot) {
          existingRec.prevSnapshot = data.prevSnapshot;
        }
        setFeedback((prev) => ({
          ...prev,
          humanInterval: data.scheduled.humanInterval,
          coachMessage: `Intervalo ajustado manualmente! Próxima revisão agendada para ${data.scheduled.humanInterval}.`,
        }));
        setShowManualIntervals(false);
      }
    }
    async function handleCompleteTeachStep() {
      if (card?.id) {
        await fetch(`/api/cards/${card.id}/taught`, {
          method: 'POST',
        }).catch(() => {});
        scheduleBackgroundCloudPush();
      }
      setSessionXp((x) => x + 4);
      advanceNext();
    }
    function advanceNext() {
      if (currentIndex + 1 >= steps.length) {
        setFinished(true);
        confetti({
          particleCount: 90,
          spread: 70,
          origin: {
            y: 0.6,
          },
        });
        onSessionFinished?.();
      } else {
        setCurrentIndex((i) => i + 1);
      }
    }
    function handleUseHint() {
      const nextLevel = stepHintLevel + 1;
      setStepHintLevel(nextLevel);
      setHintsUsed((h) => h + 1);
      const stepType = currentStep?.stepType;

      // 1) Combinar Pares (`match_pairs`): seleciona um item restante e destaca seu par exato em dourado!
      if (stepType === 'match_pairs') {
        const unmatched = (currentStep?.pairs || []).filter(
          (p) => !matchedCardIds.includes(p.cardId),
        );
        if (unmatched.length === 0) return;
        const targetPair = unmatched.find((p) => p.cardId === selectedLeftPair) || unmatched[0];
        setSelectedLeftPair(targetPair.cardId);
        setHintedPairCardId(targetPair.cardId);
        setShowHintBanner(
          `💡 Dica: Conecte "${targetPair.left}" ao par destacado em dourado na coluna da direita!`,
        );
        return;
      }
      if (!card) return;
      const baseClue = deriveCardSmartHint(card, nextLevel);

      // 2) Múltipla Escolha (`quiz`): elimina 1 alternativa incorreta a cada dica (até restarem 2) + exibe pista!
      if (stepType === 'quiz') {
        const wrongCandidates = quizOptions.filter(
          (opt) =>
            !eliminatedOptions.includes(opt) &&
            similarityRatio(opt, quizCorrectDisplay) < 0.98 &&
            similarityRatio(opt, card.back) < 0.98,
        );
        if (
          wrongCandidates.length > 1 ||
          (wrongCandidates.length === 1 && quizOptions.length > 2 && eliminatedOptions.length === 0)
        ) {
          const toEliminate = wrongCandidates[0];
          setEliminatedOptions((prev) => [...prev, toEliminate]);
          if (selectedQuizOption === toEliminate) {
            setSelectedQuizOption(null);
          }
          setShowHintBanner(`${baseClue} · (Eliminamos 1 alternativa incorreta!)`);
        } else {
          setShowHintBanner(deriveCardSmartHint(card, nextLevel + 1));
        }
        return;
      }

      // 3) Ordenar Blocos (`word_bank`): encaixa automaticamente o próximo bloco correto na bandeja!
      if (stepType === 'word_bank' && wordBankTargetBlocks.length > 0) {
        let validPrefix = 0;
        while (
          validPrefix < pickedWordIndices.length &&
          validPrefix < wordBankTargetBlocks.length &&
          wordBankPool[pickedWordIndices[validPrefix]]?.text === wordBankTargetBlocks[validPrefix]
        ) {
          validPrefix += 1;
        }
        const cleanPicked = pickedWordIndices.slice(0, validPrefix);
        if (validPrefix < wordBankTargetBlocks.length) {
          const neededText = wordBankTargetBlocks[validPrefix];
          const poolIdx = wordBankPool.findIndex(
            (item, idx) => !cleanPicked.includes(idx) && item.text === neededText,
          );
          if (poolIdx !== -1) {
            setPickedWordIndices([...cleanPicked, poolIdx]);
            setShowHintBanner(
              `🧱 Encaixamos o bloco #${validPrefix + 1} ("${neededText}")! ${baseClue}`,
            );
            return;
          }
        }
        setShowHintBanner(baseClue);
        return;
      }

      // 4) Cloze (`cloze`): elimina sugestão errada e, no 2º clique, inicia o preenchimento!
      if (stepType === 'cloze') {
        const target = clozeParsed.target || card.cloze_target || extractCoreAnswerOnly(card.back);
        const wrongOpts = clozeOptions.filter(
          (opt) => !eliminatedOptions.includes(opt) && similarityRatio(opt, target) < 0.85,
        );
        if (wrongOpts.length > 1) {
          setEliminatedOptions((prev) => [...prev, wrongOpts[0]]);
          setShowHintBanner(`${baseClue} · (1 sugestão incorreta removida!)`);
        } else {
          const plainTarget = stripLatexToPlainMath(target);
          if (plainTarget && !typedValue) {
            setTypedValue(plainTarget.slice(0, Math.max(2, Math.ceil(plainTarget.length * 0.4))));
          }
          setShowHintBanner(deriveCardSmartHint(card, nextLevel + 1));
        }
        return;
      }

      // 5) Mapa Mental com Lacunas (`mindmap_cloze`): 1º clique dá pista, 2º+ preenche 1 lacuna aberta!
      if (stepType === 'mindmap_cloze') {
        if (nextLevel >= 2) {
          setMindmapHintTrigger((t) => t + 1);
          setShowHintBanner(
            `🕸️ Dica Nível ${nextLevel}: Preenchemos automaticamente uma lacuna do mapa mental! ${baseClue}`,
          );
        } else {
          setShowHintBanner(baseClue);
        }
        return;
      }

      // 6) Digitação (`typing`): 1º clique mostra pista, 2º+ revela início no campo de texto!
      if (stepType === 'typing') {
        if (nextLevel >= 2) {
          const plainAns = stripLatexToPlainMath(extractCoreAnswerOnly(card.back));
          const revealChars = Math.min(
            plainAns.length,
            Math.max(2, Math.ceil((plainAns.length * Math.min(nextLevel - 1, 2)) / 3)),
          );
          setTypedValue(plainAns.slice(0, revealChars));
          setShowHintBanner(
            `⌨️ Preenchemos o início da resposta (${revealChars}/${plainAns.length} caracteres)!`,
          );
        } else {
          setShowHintBanner(baseClue);
        }
        return;
      }

      // 7) Flashcard / Oclusão / HTML Interativo: dicas progressivas Nível 1 -> Nível 2+
      setShowHintBanner(
        nextLevel > 1 ? `[Dica ${nextLevel}] ${deriveCardSmartHint(card, nextLevel)}` : baseClue,
      );
    }
    function checkQuizSelection() {
      if (!selectedQuizOption || !card) return;
      const isCorrect =
        similarityRatio(selectedQuizOption, quizCorrectDisplay) >= 0.98 ||
        similarityRatio(selectedQuizOption, card.back) >= 0.98;
      submitCardReview({
        correct: isCorrect,
      });
    }
    function checkWordBank() {
      if (!card) return;
      const builtSentence = pickedWordIndices.map((idx) => wordBankPool[idx]?.text).join(' ');
      const targetSentence = wordBankTargetBlocks.join(' ');
      const sim = similarityRatio(builtSentence, targetSentence);
      submitCardReview({
        correct: sim >= 0.9,
        accuracy: sim,
        almostNote:
          sim >= 0.9 && sim < 1 ? `Pequena variação aceita! Forma ideal: ${targetSentence}` : '',
      });
    }
    function checkClozeAnswer(val) {
      const chosen = val ?? typedValue;
      if (!chosen || !card) return;
      const target = clozeParsed.target || card.cloze_target || card.back;
      const sim = similarityRatio(chosen, target);
      submitCardReview({
        correct: sim >= 0.85,
        accuracy: sim,
        almostNote:
          sim >= 0.85 && chosen.trim() !== target.trim()
            ? `Quase idêntico! Forma ideal: ${target}`
            : '',
      });
    }
    function checkTypingAnswer(e) {
      e?.preventDefault();
      if (!typedValue.trim() || !card) return;
      const coreTarget = extractCoreAnswerOnly(card.back);
      const simFull = similarityRatio(typedValue, card.back);
      const simCore = similarityRatio(typedValue, coreTarget);
      const sim = Math.max(simFull, simCore);
      const isCorrect = sim >= 0.82;
      submitCardReview({
        correct: isCorrect,
        accuracy: sim,
        almostNote:
          isCorrect && typedValue.trim().toLowerCase() !== coreTarget.trim().toLowerCase()
            ? `Aceito com tolerância inteligente! Grafia completa: "${coreTarget}"`
            : '',
      });
    }

    // Lógica Combinar Pares (Match Pairs)
    useEffect(() => {
      if (selectedLeftPair !== null && selectedRightPair !== null) {
        if (selectedLeftPair === selectedRightPair) {
          const nextMatched = [...matchedCardIds, selectedLeftPair];
          setMatchedCardIds(nextMatched);
          if (hintedPairCardId === selectedLeftPair) {
            setHintedPairCardId(null);
          }
          setSelectedLeftPair(null);
          setSelectedRightPair(null);
          if (nextMatched.length >= (currentStep?.pairs?.length || 0)) {
            fetch('/api/bonus-xp', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                xp: 20,
              }),
            }).catch(() => {});
            setSessionXp((x) => x + 20);
            setCombo((c) => c + 1);
            setFeedback({
              correct: true,
              label: 'Todos os pares conectados! ⚡',
              coachMessage:
                'Excelente velocidade de associação! Você conectou todos os conceitos sem hesitar.',
              humanInterval: 'Memória consolidada',
              retrievability: 97,
              xp: 20,
              isPairsBonus: true,
            });
          }
        } else {
          setPairMistakeFlash(true);
          setTimeout(() => {
            setPairMistakeFlash(false);
            setSelectedLeftPair(null);
            setSelectedRightPair(null);
          }, 450);
        }
      }
    }, [selectedLeftPair, selectedRightPair, matchedCardIds, currentStep]);

    // Atalhos de teclado 100% completos: Espaço/Enter, 1-4, H (Dica), E (Editar card), Seta Esq (Voltar), R (Refazer)
    useEffect(() => {
      function onKeyDown(e) {
        if (finished || editingCard || zoomedImageUrl) return;
        const isScratchFullscreen = Boolean(
          document.querySelector('[data-scratchpad-fullscreen="true"]'),
        );
        const activeEl = document.activeElement;
        const activeTag = activeEl?.tagName?.toLowerCase() || '';
        const isTypingField =
          activeTag === 'input' || activeTag === 'textarea' || activeEl?.isContentEditable;
        if (e.metaKey || e.ctrlKey || e.altKey) return;

        // Se a lousa infinita estiver em Tela Cheia, reserva Espaço/M/Esc para a lousa (permitindo apenas S fechar)
        if (isScratchFullscreen && e.key !== 's' && e.key !== 'S') return;

        // Tecla E: abrir editor do card ativo durante a sessão
        if (!isTypingField && (e.key === 'e' || e.key === 'E') && rawCard) {
          e.preventDefault();
          setEditingCard(rawCard);
          return;
        }

        // Tecla S: abrir/fechar Mini-Rascunho Rápido na tela
        if (!isTypingField && (e.key === 's' || e.key === 'S')) {
          e.preventDefault();
          setShowScratchpad((v) => !v);
          return;
        }

        // Tecla H: pedir dica rápida (funciona em todos os modos práticos, incluindo Combinar Pares!)
        if (
          !isTypingField &&
          !feedback &&
          (e.key === 'h' || e.key === 'H') &&
          currentStep?.stepType !== 'teach'
        ) {
          e.preventDefault();
          handleUseHint();
          return;
        }

        // Seta Esquerda: voltar um card e resetar resposta
        if (!isTypingField && e.key === 'ArrowLeft' && (currentIndex > 0 || feedback)) {
          e.preventDefault();
          handleGoBackStep();
          return;
        }

        // Tecla R quando feedback está aberto: refazer resposta deste mesmo card
        if (!isTypingField && feedback && (e.key === 'r' || e.key === 'R')) {
          e.preventDefault();
          handleRedoCurrentStep();
          return;
        }

        // Quando a gaveta de feedback já está aberta: Espaço ou Enter avança!
        if (feedback && !isTypingField && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          advanceNext();
          return;
        }

        // Card Teórico (teach): Espaço ou Enter avança para a prática!
        if (
          !feedback &&
          !isTypingField &&
          currentStep?.stepType === 'teach' &&
          (e.key === 'Enter' || e.key === ' ')
        ) {
          e.preventDefault();
          handleCompleteTeachStep();
          return;
        }

        // Múltipla Escolha (quiz): 1-4 seleciona alternativa, Espaço/Enter confirma
        if (!feedback && !isTypingField && currentStep?.stepType === 'quiz') {
          const num = Number(e.key);
          if (num >= 1 && num <= quizOptions.length) {
            e.preventDefault();
            setSelectedQuizOption(quizOptions[num - 1]);
          } else if ((e.key === 'Enter' || e.key === ' ') && selectedQuizOption) {
            e.preventDefault();
            checkQuizSelection();
          }
          return;
        }

        // Completar Lacuna (cloze): 1-4 escolhe sugestão rápida quando fora do campo de texto
        if (!feedback && !isTypingField && currentStep?.stepType === 'cloze') {
          const num = Number(e.key);
          if (num >= 1 && num <= clozeOptions.length) {
            e.preventDefault();
            const chosen = clozeOptions[num - 1];
            setTypedValue(chosen);
            checkClozeAnswer(chosen);
          }
          return;
        }

        // Ordenar Blocos (word_bank): Enter/Espaço confirma sequência montada
        if (
          !feedback &&
          !isTypingField &&
          currentStep?.stepType === 'word_bank' &&
          pickedWordIndices.length > 0 &&
          (e.key === 'Enter' || e.key === ' ')
        ) {
          e.preventDefault();
          checkWordBank();
          return;
        }

        // Frente → Verso (flashcard): Espaço/Enter vira, 1-4 avalia
        if (!feedback && currentStep?.stepType === 'flashcard') {
          if (!isFlashcardFlipped && !isTypingField && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault();
            setIsFlashcardFlipped(true);
          } else if (isFlashcardFlipped && !isTypingField && ['1', '2', '3', '4'].includes(e.key)) {
            e.preventDefault();
            const r = Number(e.key);
            submitCardReview({
              correct: r >= 2,
              manualRating: r,
            });
          }
        }
      }
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    });
    if (finished) {
      const answeredRecords = Object.values(stepRecordsRef.current);
      const avgTimeSec =
        answeredRecords.length > 0
          ? Math.round(
              answeredRecords.reduce((acc, r) => acc + (r.elapsedMs || 0), 0) /
                answeredRecords.length /
                100,
            ) / 10
          : 0;
      const avgMasteryPct =
        answeredRecords.length > 0
          ? Math.round(
              answeredRecords.reduce((acc, r) => acc + (r.masteryScore ?? 80), 0) /
                answeredRecords.length,
            )
          : 90;
      return jsx`<div
  className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
  <div
    className="bg-white rounded-3xl max-w-lg w-full p-8 text-center shadow-2xl border-2 border-indigo-100 animate-pop">
    <div
      className="w-20 h-20 mx-auto rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center mb-5 shadow-inner">
      <${Trophy}
        className="w-11 h-11" />
    </div>
    <h2
      className="text-3xl font-extrabold text-slate-900">
      Lição Guiada Concluída! 🎉
    </h2>
    <p
      className="text-slate-600 mt-2 text-sm leading-relaxed">
      ${'O algoritmo '}
      <strong>
        FSRS-5 do Anki
      </strong>
      ${' combinou sua autoavaliação e velocidade de resposta para agendar a revisão ideal de cada card!'}
    </p>
    <div
      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-6">
      <div
        className="rounded-2xl bg-amber-50 border border-amber-200 p-3">
        <div
          className="text-[11px] font-bold uppercase text-amber-700">
          XP Ganho
        </div>
        <div
          className="text-xl font-black text-amber-600 mt-1">
          +
          ${sessionXp}
        </div>
      </div>
      <div
        className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
        <div
          className="text-[11px] font-bold uppercase text-emerald-700">
          Dominados
        </div>
        <div
          className="text-xl font-black text-emerald-600 mt-1">
          ${correctCount}
        </div>
      </div>
      <div
        className="rounded-2xl bg-sky-50 border border-sky-200 p-3">
        <div
          className="text-[11px] font-bold uppercase text-sky-700">
          Tempo Médio
        </div>
        <div
          className="text-xl font-black text-sky-700 mt-1">
          ${avgTimeSec}
          s/card
        </div>
      </div>
      <div
        className="rounded-2xl bg-indigo-50 border border-indigo-200 p-3">
        <div
          className="text-[11px] font-bold uppercase text-indigo-700">
          Domínio Real
        </div>
        <div
          className="text-xl font-black text-indigo-600 mt-1">
          ${avgMasteryPct}
          %
        </div>
      </div>
    </div>
    <div
      className="text-xs font-semibold text-slate-500 mb-5">
      ${'🔥 Combo máximo na sessão: '}
      <strong>
        ${Math.max(1, maxCombo)}
        x
      </strong>
    </div>
    <button
      type="button"
      onClick=${onClose}
      className="w-full py-4 rounded-2xl btn-duo-green font-extrabold text-base cursor-pointer">
      Voltar para Minha Trilha 🚀
    </button>
  </div>
</div>`;
    }
    if (!currentStep) {
      return null;
    }
    const progressPct = Math.round(((currentIndex + (feedback ? 1 : 0.2)) / steps.length) * 100);
    const formattedTimer =
      liveElapsedMs >= 60000
        ? `${Math.floor(liveElapsedMs / 60000)}m${String(Math.floor((liveElapsedMs % 60000) / 1000)).padStart(2, '0')}s`
        : `${Math.floor(liveElapsedMs / 1000)}s`;
    return jsx`<div
  className="fixed inset-0 z-50 bg-slate-50 flex flex-col overflow-hidden">
  <header
    className="bg-white border-b border-slate-200 px-3 sm:px-8 py-3 flex items-center gap-2.5 sm:gap-4">
    <button
      type="button"
      onClick=${onClose}
      title="Sair da sessão"
      className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0">
      <${X}
        className="w-5 h-5 sm:w-6 sm:h-6" />
    </button>
    <button
      type="button"
      disabled=${currentIndex === 0 && !feedback}
      onClick=${handleGoBackStep}
      title="Voltar ao card anterior e resetar resposta (Seta ←)"
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shrink-0">
      <${ArrowLeft}
        className="w-3.5 h-3.5" />
      <span
        className="hidden sm:inline">
        Voltar
      </span>
    </button>
    <div
      className="flex-1 h-4 bg-slate-200 rounded-full overflow-hidden p-0.5">
      <div
        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-300"
        style=${{
          width: `${Math.min(100, Math.max(6, progressPct))}%`,
        }} />
    </div>
    ${
      currentStep.stepType !== 'teach' &&
      jsx`<div
  title="Tempo de resposta neste card (usado junto com sua autoavaliação para calibrar o FSRS)"
  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold tabular-nums shrink-0">
  <${Clock}
    className="w-3.5 h-3.5 text-slate-400" />
  <span>
    ${formattedTimer}
  </span>
</div>`
    }
    <button
      type="button"
      onClick=${() => setShowScratchpad((s) => !s)}
      title="Abrir/fechar rascunho rápido de contas e anotações (Tecla S)"
      className=${`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0 ${showScratchpad ? 'border-amber-400 bg-amber-100 text-amber-950' : 'border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-800'}`}>
      <${PenTool}
        className="w-3.5 h-3.5" />
      <span
        className="hidden md:inline">
        Rascunho [S]
      </span>
    </button>
    ${
      rawCard &&
      jsx`<button
  type="button"
  onClick=${() => setEditingCard(rawCard)}
  title="Editar este card agora mesmo sem sair da sessão (Tecla E)"
  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-bold cursor-pointer shrink-0">
  <${Pencil}
    className="w-3.5 h-3.5" />
  <span
    className="hidden md:inline">
    Editar [E]
  </span>
</button>`
    }
    ${
      combo >= 2 &&
      jsx`<div
  className="hidden lg:inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-100 text-orange-700 font-extrabold text-xs animate-pop shrink-0">
  <${Flame}
    className="w-4 h-4 fill-orange-500 text-orange-600" />
  ${combo}
  x
</div>`
    }
    <div
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-100 text-xs font-bold text-slate-700 shrink-0">
      ${
        profile?.relaxed_mode
          ? jsx`<${React.Fragment}>
  <${ShieldCheck}
    className="w-4 h-4 text-emerald-600" />
  <span
    className="hidden sm:inline">
    Sem Pressão
  </span>
<//>`
          : jsx`<${React.Fragment}>
  <${Heart}
    className="w-4 h-4 text-rose-500 fill-rose-500" />
  <span>
    ${profile?.hearts ?? 5}
  </span>
<//>`
      }
    </div>
  </header>
  <main
    className="flex-1 overflow-y-auto px-4 py-5 sm:py-7">
    <div
      className="max-w-2xl mx-auto space-y-4">
      <div
        className="hidden sm:flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-400 px-1">
        <span
          className="inline-flex items-center gap-1.5">
          <${Keyboard}
            className="w-3.5 h-3.5" />
          ${'Atalhos: '}
          <kbd
            className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
            Espaço
          </kbd>
          ${' virar/avançar ·'}
          ${' '}
          <kbd
            className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
            1–4
          </kbd>
          ${' avaliar/escolher ·'}
          ${' '}
          <kbd
            className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
            S
          </kbd>
          ${' rascunho ·'}
          ${' '}
          <kbd
            className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
            H
          </kbd>
          ${' dica ·'}
          ${' '}
          <kbd
            className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
            E
          </kbd>
          ${' editar ·'}
          ${' '}
          <kbd
            className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
            ←
          </kbd>
          ${' voltar'}
        </span>
        <span>
          ${'Passo '}
          ${currentIndex + 1}
          ${' de '}
          ${steps.length}
        </span>
      </div>
      <div
        className="flex items-center justify-between gap-3 bg-indigo-50 border border-indigo-200/80 rounded-2xl px-4 py-3 text-sm text-indigo-950">
        <div
          className="flex items-center gap-2.5 font-semibold">
          <${Sparkles}
            className="w-5 h-5 text-indigo-600 shrink-0" />
          <span>
            ${currentStep.instructionBanner}
          </span>
        </div>
        <div
          className="flex items-center gap-2 shrink-0">
          ${
            card?._variantTotal > 1 &&
            !feedback &&
            jsx`<button
  type="button"
  onClick=${() => {
    setVariantOffset((v) => v + 1);
    setIsFlashcardFlipped(false);
    setSelectedQuizOption(null);
  }}
  title="Sortear outros valores numéricos para não decorar o gabarito!"
  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-600 text-white text-xs font-extrabold hover:bg-violet-700 cursor-pointer shadow-xs">
  <${Dices}
    className="w-3.5 h-3.5" />
  Outros valores (
  ${(card._variantIdx || 0) + 1}
  /
  ${card._variantTotal}
  )
</button>`
          }
          ${
            currentStep.stepType !== 'teach' &&
            !feedback &&
            jsx`<button
  type="button"
  onClick=${handleUseHint}
  title="Pedir dica inteligente / progressiva (Atalho: tecla H)"
  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer shadow-2xs">
  <${Lightbulb}
    className="w-3.5 h-3.5 text-amber-500" />
  ${stepHintLevel > 0 ? `Mais Dica (${stepHintLevel}) [H]` : 'Dica [H]'}
</button>`
          }
        </div>
      </div>
      ${
        isBlindExam &&
        !feedback &&
        jsx`<div
  className="rounded-2xl bg-slate-900 text-slate-100 px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
  <span>
    🔀 Modo Prova Misturado: identifique o método/fórmula sem ver o nome da subpasta!
  </span>
  <span
    className="px-2 py-0.5 rounded-lg bg-white/15 text-amber-300">
    Subpasta oculta
  </span>
</div>`
      }
      ${
        showScratchpad &&
        jsx`<${ScratchpadDrawer}
  stepKey=${currentStep.stepId}
  questionPreview=${card?.front || currentStep.instructionBanner || ''}
  onClose=${() => setShowScratchpad(false)} />`
      }
      ${
        showHintBanner &&
        jsx`<div
  key=${`hint-${stepHintLevel}-${showHintBanner}`}
  className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-3 text-xs sm:text-sm text-amber-950 font-semibold flex items-start justify-between gap-2 animate-pop shadow-2xs">
  <div
    className="flex items-start gap-2 min-w-0">
    <${Lightbulb}
      className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
    <span
      className="leading-relaxed break-words">
      <${RichMathText}
        text=${showHintBanner} />
    </span>
  </div>
  <button
    type="button"
    onClick=${() => setShowHintBanner('')}
    title="Ocultar aviso de dica"
    className="text-amber-700/70 hover:text-amber-950 p-0.5 cursor-pointer shrink-0">
    <${X}
      className="w-3.5 h-3.5" />
  </button>
</div>`
      }
      ${
        card?.molecule_3d &&
        currentStep.stepType !== 'match_pairs' &&
        jsx`<${Molecule3DViewer}
  moleculeData=${card.molecule_3d} />`
      }
      ${
        card?.image_url &&
        currentStep.stepType !== 'match_pairs' &&
        jsx`<div
  className="bg-white rounded-3xl border-2 border-indigo-100 p-3 sm:p-4 shadow-sm text-center space-y-2 animate-pop">
  <img
    src=${card.image_url}
    alt=${card.image_caption || card.title || 'Ilustração do cartão'}
    onClick=${() => setZoomedImageUrl(card.image_url)}
    className="max-h-60 w-auto max-w-full mx-auto rounded-2xl object-contain cursor-zoom-in border border-slate-100" />
  ${
    card.image_caption &&
    jsx`<div
  className="text-xs font-semibold text-slate-500">
  ${'🖼️ '}
  ${card.image_caption}
  ${' '}
  <span
    className="text-indigo-500 font-bold">
    (toque para ampliar)
  </span>
</div>`
  }
</div>`
      }
      ${
        currentStep.stepType === 'teach' &&
        card &&
        jsx`<div
  className="bg-white rounded-3xl border-2 border-indigo-200 p-6 sm:p-8 shadow-sm space-y-5 animate-pop">
  <div
    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold uppercase tracking-wide">
    Passo Guiado · Aprenda Primeiro
  </div>
  <div
    className="flex items-start justify-between gap-3">
    <h2
      className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
      <${RichMathText}
        text=${card.front} />
    </h2>
    ${
      (card.audio_text || card.back) &&
      jsx`<button
  type="button"
  onClick=${() => speakText(card.audio_text || card.back, card.audio_lang || 'pt-BR')}
  className="p-3 rounded-2xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100 shrink-0 cursor-pointer"
  title="Ouvir pronúncia / leitura">
  <${Volume2}
    className="w-5 h-5" />
</button>`
    }
  </div>
  <div
    className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-5">
    <div
      className="text-xs font-bold uppercase text-emerald-700 mb-2">
      Ideia Central / Resposta
    </div>
    ${
      hasInteractiveHtmlControls(card.back)
        ? jsx`<${HtmlSandboxRunner}
  cardId=${`teach-back-${card.id}`}
  html=${card.back}
  compact
  previewMode />`
        : jsx`<div
  className=${/<br\s*\/?>|\n/i.test(card.back || '') || (card.back || '').length > 95 ? 'text-base sm:text-lg font-semibold text-emerald-950 leading-relaxed' : 'text-lg sm:text-xl font-bold text-emerald-950 leading-relaxed'}>
  <${RichMathText}
    text=${card.back} />
</div>`
    }
  </div>
  ${
    card.mindmap?.branches?.length > 0 &&
    jsx`<${MindMapClozePlayer}
  card=${card}
  previewMode />`
  }
  ${
    card.explanation &&
    jsx`<div
  className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed">
  <strong
    className="text-slate-900 block mb-1">
    🧭 Explicação Passo a Passo:
  </strong>
  <${RichMathText}
    text=${card.explanation} />
</div>`
  }
  ${
    card.mnemonic &&
    jsx`<div
  className="rounded-2xl bg-amber-50/80 border border-amber-200 p-4 text-sm text-amber-950">
  <strong
    className="block mb-0.5">
    🧠 Atalho de Memória:
  </strong>
  <${RichMathText}
    text=${card.mnemonic} />
</div>`
  }
  <button
    type="button"
    onClick=${handleCompleteTeachStep}
    className="w-full py-4 rounded-2xl btn-duo-primary font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer">
    Entendi! Vamos praticar esse conceito (+4 XP)
    <${ArrowRight}
      className="w-5 h-5" />
  </button>
</div>`
      }
      ${
        currentStep.stepType === 'quiz' &&
        card &&
        jsx`<div
  className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 animate-pop">
  <div
    className="flex items-start justify-between gap-3">
    <h2
      className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
      <${RichMathText}
        text=${card.front} />
    </h2>
    ${
      card.audio_text &&
      jsx`<button
  type="button"
  onClick=${() => speakText(card.audio_text, card.audio_lang || 'en-US')}
  className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer">
  <${Volume2}
    className="w-5 h-5" />
</button>`
    }
  </div>
  <div
    className="space-y-3">
    ${quizOptions.map((opt, idx) => {
      const isEliminated = eliminatedOptions.includes(opt) && !feedback;
      const isSelected = selectedQuizOption === opt;
      const isCorrectOpt =
        similarityRatio(opt, quizCorrectDisplay) >= 0.98 || similarityRatio(opt, card.back) >= 0.98;
      let styleClass = 'btn-duo-neutral text-slate-800';
      if (feedback) {
        if (isCorrectOpt) {
          styleClass = 'bg-emerald-50 border-2 border-emerald-500 text-emerald-900 font-bold';
        } else if (isSelected && !isCorrectOpt) {
          styleClass = 'bg-rose-50 border-2 border-rose-400 text-rose-900';
        }
      } else if (isEliminated) {
        styleClass =
          'bg-slate-100 border-2 border-dashed border-slate-200 text-slate-400 line-through opacity-55 cursor-not-allowed';
      } else if (isSelected) {
        styleClass =
          'bg-indigo-50 border-2 border-indigo-500 border-b-4 text-indigo-950 font-semibold';
      }
      return jsx`<button
  key=${opt}
  type="button"
  disabled=${Boolean(feedback) || isEliminated}
  onClick=${() => setSelectedQuizOption(opt)}
  className=${`w-full text-left p-4 rounded-2xl flex items-start gap-3.5 cursor-pointer h-auto whitespace-normal break-words ${styleClass}`}>
  <span
    className="w-7 h-7 rounded-lg border border-slate-300 bg-white text-xs font-extrabold flex items-center justify-center shrink-0 text-slate-600 mt-0.5">
    ${idx + 1}
  </span>
  <span
    className="text-sm sm:text-base leading-relaxed min-w-0 break-words">
    <${RichMathText}
      text=${opt} />
  </span>
</button>`;
    })}
  </div>
  ${
    !feedback &&
    jsx`<button
  type="button"
  disabled=${!selectedQuizOption}
  onClick=${checkQuizSelection}
  className=${`w-full py-4 rounded-2xl font-extrabold text-base cursor-pointer ${selectedQuizOption ? 'btn-duo-green' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}>
  Verificar Resposta
</button>`
  }
</div>`
      }
      ${
        currentStep.stepType === 'word_bank' &&
        card &&
        jsx`<div
  className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 animate-pop">
  <div
    className="flex items-start justify-between gap-3">
    <div>
      <span
        className="text-xs font-bold uppercase text-indigo-600">
        Monte a resposta tocando nos blocos
      </span>
      <h2
        className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
        <${RichMathText}
          text=${card.front} />
      </h2>
    </div>
    ${
      card.audio_text &&
      jsx`<button
  type="button"
  onClick=${() => speakText(card.audio_text, card.audio_lang || 'en-US')}
  className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100 cursor-pointer">
  <${Volume2}
    className="w-5 h-5" />
</button>`
    }
  </div>
  <div
    className="min-h-24 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 p-4 flex flex-wrap gap-2 items-center">
    ${
      pickedWordIndices.length === 0 &&
      jsx`<span
  className="text-slate-400 text-sm">
  Toque nos blocos abaixo na ordem correta...
</span>`
    }
    ${pickedWordIndices.map(
      (poolIdx, pos) => jsx`<button
  key=${`${poolIdx}-${pos}`}
  type="button"
  disabled=${Boolean(feedback)}
  onClick=${() => setPickedWordIndices((prev) => prev.filter((_, i) => i !== pos))}
  className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold text-sm shadow-sm hover:bg-indigo-700 cursor-pointer">
  <${RichMathText}
    text=${wordBankPool[poolIdx]?.text || ''} />
</button>`,
    )}
  </div>
  <div
    className="flex flex-wrap gap-2.5 justify-center pt-2">
    ${wordBankPool.map((item, idx) => {
      const used = pickedWordIndices.includes(idx);
      return jsx`<button
  key=${item.id}
  type="button"
  disabled=${used || Boolean(feedback)}
  onClick=${() => setPickedWordIndices((prev) => [...prev, idx])}
  className=${`px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer ${used ? 'bg-slate-100 text-transparent border-2 border-slate-200 select-none cursor-default' : 'btn-duo-neutral text-slate-800'}`}>
  <span
    className=${used ? 'opacity-0 pointer-events-none' : ''}>
    <${RichMathText}
      text=${item.text} />
  </span>
</button>`;
    })}
  </div>
  ${
    !feedback &&
    jsx`<button
  type="button"
  disabled=${pickedWordIndices.length === 0}
  onClick=${checkWordBank}
  className=${`w-full py-4 rounded-2xl font-extrabold text-base cursor-pointer ${pickedWordIndices.length > 0 ? 'btn-duo-green' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}>
  Confirmar Sequência
</button>`
  }
</div>`
      }
      ${
        currentStep.stepType === 'cloze' &&
        card &&
        jsx`<div
  className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 animate-pop">
  <span
    className="text-xs font-bold uppercase text-emerald-600">
    Complete a Lacuna Inteligente (Cloze Anki)
  </span>
  <div
    className=${`p-5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed ${clozeParsed.segments.some((s) => s.type === 'text' && /\n|<br/i.test(s.value || '')) ? 'text-base sm:text-lg font-semibold' : 'text-lg sm:text-xl font-bold'}`}>
    ${clozeParsed.segments.map((seg, idx) =>
      seg.type === 'cloze'
        ? jsx`<span
  key=${idx}
  className="inline-block mx-1.5 px-3 py-0.5 rounded-xl bg-indigo-100 border-2 border-indigo-400 text-indigo-800 font-extrabold align-baseline">
  ${
    typedValue
      ? jsx`<${RichMathText}
  text=${typedValue}
  inline />`
      : seg.hint
        ? `[ ${seg.hint} ]`
        : '______'
  }
</span>`
        : jsx`<${RichMathText}
  key=${idx}
  text=${seg.value}
  inlineFlow />`,
    )}
  </div>
  <div
    className="space-y-2">
    <div
      className="text-xs font-semibold text-slate-500">
      Toque em uma sugestão rápida ou digite abaixo:
    </div>
    <div
      className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      ${clozeOptions.map((opt) => {
        const isEliminated = eliminatedOptions.includes(opt) && !feedback;
        return jsx`<button
  key=${opt}
  type="button"
  disabled=${Boolean(feedback) || isEliminated}
  onClick=${() => {
    setTypedValue(opt);
    checkClozeAnswer(opt);
  }}
  className=${`p-3.5 rounded-2xl text-sm font-bold h-auto whitespace-normal break-words leading-relaxed ${isEliminated ? 'bg-slate-100 border-2 border-dashed border-slate-200 text-slate-400 line-through opacity-55 cursor-not-allowed' : 'btn-duo-neutral text-slate-800 cursor-pointer'}`}>
  <${RichMathText}
    text=${opt} />
</button>`;
      })}
    </div>
  </div>
  ${
    !feedback &&
    jsx`<div
  className="flex gap-2 pt-1">
  <input
    type="text"
    value=${typedValue}
    onChange=${(e) => setTypedValue(e.target.value)}
    onKeyDown=${(e) => e.key === 'Enter' && checkClozeAnswer()}
    placeholder="Ou digite o termo da lacuna..."
    className="flex-1 px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-none text-sm font-medium" />
  <button
    type="button"
    onClick=${() => checkClozeAnswer()}
    disabled=${!typedValue.trim()}
    className="px-6 py-3 rounded-2xl btn-duo-primary font-bold text-sm cursor-pointer disabled:opacity-40">
    Validar
  </button>
</div>`
  }
</div>`
      }
      ${
        currentStep.stepType === 'typing' &&
        card &&
        jsx`<form
  onSubmit=${checkTypingAnswer}
  className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 shadow-sm space-y-5 animate-pop">
  <span
    className="text-xs font-bold uppercase text-indigo-600">
    Recordação Ativa Escrita
  </span>
  <h2
    className="text-xl sm:text-2xl font-extrabold text-slate-900">
    <${RichMathText}
      text=${card.front} />
  </h2>
  <input
    type="text"
    autoFocus
    disabled=${Boolean(feedback)}
    value=${typedValue}
    onChange=${(e) => setTypedValue(e.target.value)}
    placeholder="Digite a resposta aqui..."
    className="w-full px-4 py-4 rounded-2xl border-2 border-slate-300 focus:border-indigo-500 focus:outline-none text-base font-semibold" />
  ${
    !feedback &&
    jsx`<button
  type="submit"
  disabled=${!typedValue.trim()}
  className=${`w-full py-4 rounded-2xl font-extrabold text-base cursor-pointer ${typedValue.trim() ? 'btn-duo-green' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}>
  Confirmar Resposta Escrita
</button>`
  }
</form>`
      }
      ${
        currentStep.stepType === 'flashcard' &&
        card &&
        jsx`<div
  className="bg-white rounded-3xl border-2 border-indigo-200 p-6 sm:p-8 shadow-sm space-y-5 animate-pop">
  <div
    className="flex flex-wrap items-center justify-between gap-2">
    <span
      className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold uppercase">
      🃏 Flashcard de Recordação Livre · Frente → Verso
    </span>
    <span
      className="text-[11px] font-bold text-slate-500">
      ${'Estabilidade atual: '}
      ${card.stability || 0}
      d
    </span>
  </div>
  <div
    className="flex items-start justify-between gap-3">
    <h2
      className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
      <${RichMathText}
        text=${card.front} />
    </h2>
    ${
      (card.audio_text || card.front) &&
      jsx`<button
  type="button"
  onClick=${() => speakText(card.audio_text || card.front, card.audio_lang || 'pt-BR')}
  className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-100 shrink-0 cursor-pointer"
  title="Ouvir pergunta">
  <${Volume2}
    className="w-5 h-5" />
</button>`
    }
  </div>
  ${
    !isFlashcardFlipped
      ? jsx`<div
  className="space-y-4 pt-1">
  <div
    className="space-y-1.5">
    <label
      className="block text-xs font-bold text-slate-500">
      💭 Rascunho mental opcional (escreva palavras-chave antes de virar para evitar a ilusão de saber):
    </label>
    <input
      type="text"
      value=${mentalDraft}
      onChange=${(e) => setMentalDraft(e.target.value)}
      onKeyDown=${(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          setIsFlashcardFlipped(true);
        }
      }}
      placeholder="Pense em silêncio ou anote seu palpite e aperte Enter..."
      className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-medium focus:bg-white focus:border-indigo-400 focus:outline-none" />
  </div>
  <button
    type="button"
    onClick=${() => setIsFlashcardFlipped(true)}
    className="w-full py-4 rounded-2xl btn-duo-primary font-extrabold text-base flex items-center justify-center gap-2.5 cursor-pointer">
    <${RotateCw}
      className="w-5 h-5" />
    Já formulei a resposta → Virar Cartão (Espaço)
  </button>
</div>`
      : jsx`<div
  className="space-y-4 pt-2 border-t-2 border-dashed border-slate-200 animate-pop">
  ${
    mentalDraft.trim() &&
    jsx`<div
  className="rounded-2xl bg-slate-100 px-4 py-2.5 text-xs text-slate-700">
  <strong>
    Seu rascunho antes de virar:
  </strong>
  ${' '}
  ${mentalDraft}
</div>`
  }
  <div
    className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-5 space-y-2">
    <div
      className="text-xs font-extrabold uppercase text-emerald-700">
      Verso · Resposta Correta
    </div>
    ${
      hasInteractiveHtmlControls(card.back)
        ? jsx`<${HtmlSandboxRunner}
  cardId=${`flash-back-${card.id}`}
  html=${card.back}
  compact
  previewMode />`
        : jsx`<div
  className=${/<br\s*\/?>|\n/i.test(card.back || '') || (card.back || '').length > 95 ? 'text-base sm:text-lg font-semibold text-emerald-950 leading-relaxed' : 'text-lg sm:text-xl font-bold text-emerald-950 leading-relaxed'}>
  <${RichMathText}
    text=${card.back} />
</div>`
    }
  </div>
  ${
    card.explanation &&
    jsx`<div
  className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
  <strong
    className=${/<br\s*\/?>|\n/i.test(card.explanation) ? 'text-slate-900 block mb-1' : 'text-slate-900'}>
    🧭 Por quê:
    ${' '}
  </strong>
  <${RichMathText}
    text=${card.explanation} />
</div>`
  }
  ${
    !feedback &&
    jsx`<div
  className="space-y-2 pt-1">
  <div
    className="text-xs font-extrabold uppercase text-slate-500 text-center">
    Avalie honestamente sua recordação (Teclas 1 a 4):
  </div>
  <div
    className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
    ${[
      {
        r: 1,
        title: '1 · Esqueci',
        ivl: card.intervalPreview?.[1] || '5 min',
        cls: 'bg-rose-50 hover:bg-rose-100 border-2 border-rose-300 text-rose-900',
      },
      {
        r: 2,
        title: '2 · Difícil',
        ivl: card.intervalPreview?.[2] || '15 min',
        cls: 'bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 text-amber-900',
      },
      {
        r: 3,
        title: '3 · Lembrei Bem',
        ivl: card.intervalPreview?.[3] || 'amanhã',
        cls: 'bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-400 text-emerald-950',
      },
      {
        r: 4,
        title: '4 · Fácil',
        ivl: card.intervalPreview?.[4] || '4 dias',
        cls: 'bg-indigo-50 hover:bg-indigo-100 border-2 border-indigo-300 text-indigo-950',
      },
    ].map(
      (btn) => jsx`<button
  key=${btn.r}
  type="button"
  onClick=${() =>
    submitCardReview({
      correct: btn.r >= 2,
      manualRating: btn.r,
    })}
  className=${`p-3 rounded-2xl text-center transition cursor-pointer ${btn.cls}`}>
  <div
    className="font-extrabold text-xs sm:text-sm">
    ${btn.title}
  </div>
  <div
    className="text-[11px] font-bold opacity-80 mt-0.5">
    ${'⏱️ '}
    ${btn.ivl}
  </div>
</button>`,
    )}
  </div>
</div>`
  }
</div>`
  }
</div>`
      }
      ${
        currentStep.stepType === 'html_interactive' &&
        card &&
        jsx`<div
  className="space-y-3 animate-pop">
  <div
    className="px-1">
    <h2
      className="text-lg sm:text-xl font-extrabold text-slate-900">
      <${RichMathText}
        text=${card.title} />
    </h2>
    <p
      className="text-xs sm:text-sm text-slate-600">
      <${RichMathText}
        text=${card.front} />
    </p>
  </div>
  <${HtmlSandboxRunner}
    cardId=${card.id}
    html=${card.html_content}
    css=${card.css_content}
    js=${card.js_content}
    fallbackTitle=${card.title}
    fallbackFront=${card.front}
    fallbackBack=${card.back}
    fallbackDistractors=${card.distractors}
    fallbackExplanation=${card.explanation}
    onHint=${(msg) => setShowHintBanner(msg)}
    onComplete=${(payload) => {
      if (!feedback) {
        submitCardReview({
          correct: payload.correct !== false,
          accuracy: payload.accuracy ?? 1,
          almostNote: payload.details || '',
          manualRating: payload.manualRating || null,
        });
      }
    }} />
</div>`
      }
      ${
        currentStep.stepType === 'mindmap_cloze' &&
        card &&
        jsx`<${MindMapClozePlayer}
  key=${`${currentStep.stepId}-${stepResetNonce}`}
  card=${card}
  disabled=${Boolean(feedback)}
  hintFillTrigger=${mindmapHintTrigger}
  onSubmitResult=${({ correct, accuracy, details }) =>
    submitCardReview({
      correct,
      accuracy,
      almostNote: details,
    })} />`
      }
      ${
        currentStep.stepType === 'match_pairs' &&
        jsx`<div
  className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-7 shadow-sm space-y-5 animate-pop">
  <div>
    <span
      className="text-xs font-extrabold uppercase text-amber-600">
      Rodada Dinâmica · Combinar Pares
    </span>
    <h2
      className="text-xl font-extrabold text-slate-900 mt-1">
      Toque em um item da esquerda e conecte ao seu par da direita!
    </h2>
  </div>
  <div
    className=${`grid grid-cols-1 sm:grid-cols-2 gap-3.5 transition-transform items-start ${pairMistakeFlash ? 'scale-[0.99]' : ''}`}>
    <div
      className="space-y-2.5">
      ${(currentStep.pairs || []).map((p) => {
        const done = matchedCardIds.includes(p.cardId);
        const active = selectedLeftPair === p.cardId;
        const isHinted = hintedPairCardId === p.cardId && !done;
        return jsx`<button
  key=${`L-${p.cardId}`}
  type="button"
  disabled=${done}
  onClick=${() => setSelectedLeftPair(p.cardId)}
  className=${`w-full p-4 rounded-2xl text-left text-sm font-bold cursor-pointer transition-all h-auto whitespace-normal break-words leading-relaxed ${done ? 'bg-emerald-50 border-2 border-emerald-300 text-emerald-700 opacity-60 cursor-default' : active ? 'bg-indigo-600 text-white border-2 border-indigo-700 shadow-md' : isHinted ? 'bg-amber-50 border-2 border-amber-400 ring-2 ring-amber-300 text-amber-950' : 'btn-duo-neutral text-slate-800'}`}>
  <${RichMathText}
    text=${p.left} />
</button>`;
      })}
    </div>
    <div
      className="space-y-2.5">
      ${shuffledRightPairs.map((p) => {
        const done = matchedCardIds.includes(p.cardId);
        const active = selectedRightPair === p.cardId;
        const isHinted = hintedPairCardId === p.cardId && !done;
        return jsx`<button
  key=${`R-${p.cardId}`}
  type="button"
  disabled=${done}
  onClick=${() => setSelectedRightPair(p.cardId)}
  className=${`w-full p-4 rounded-2xl text-left text-sm font-semibold cursor-pointer transition-all h-auto whitespace-normal break-words leading-relaxed ${done ? 'bg-emerald-50 border-2 border-emerald-300 text-emerald-700 opacity-60 cursor-default' : active ? 'bg-indigo-600 text-white border-2 border-indigo-700 shadow-md' : isHinted ? 'bg-amber-50 border-2 border-amber-400 ring-3 ring-amber-300 text-amber-950 shadow-sm' : 'btn-duo-neutral text-slate-700'}`}>
  <${RichMathText}
    text=${p.right} />
</button>`;
      })}
    </div>
  </div>
</div>`
      }
    </div>
  </main>
  ${
    feedback &&
    jsx`<footer
  className=${`border-t-2 px-4 sm:px-8 py-5 animate-pop max-h-[54vh] overflow-y-auto ${feedback.correct ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-rose-50 border-rose-300 text-rose-950'}`}>
  <div
    className="max-w-2xl mx-auto space-y-3">
    <div
      className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
      <div
        className="flex items-start gap-3 flex-1 min-w-0">
        ${
          feedback.correct
            ? jsx`<${CheckCircle2}
  className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />`
            : jsx`<${AlertCircle}
  className="w-8 h-8 text-rose-600 shrink-0 mt-0.5" />`
        }
        <div
          className="space-y-1.5 flex-1 min-w-0">
          <div
            className="flex flex-wrap items-center gap-2">
            <span
              className="font-extrabold text-lg">
              ${feedback.label}
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full bg-white/80 text-xs font-extrabold border border-current/20">
              +
              ${feedback.xp}
              ${' XP'}
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full bg-white/80 text-xs font-bold">
              ${'🤖 Próxima revisão FSRS: '}
              ${feedback.humanInterval}
            </span>
            ${
              feedback.masteryScore !== null &&
              feedback.masteryScore !== undefined &&
              jsx`<span
  className="px-2.5 py-0.5 rounded-full bg-white/80 text-xs font-bold">
  ${'🧠 Domínio: '}
  ${feedback.masteryScore}
  ${'% · ⏱ '}
  ${feedback.responseTimeSec}
  s
</span>`
            }
          </div>
          ${
            isBlindExam &&
            card?.deck_title &&
            jsx`<div
  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
  <${FolderOpen}
    className="w-3.5 h-3.5" />
  ${'Subpasta revelada: '}
  ${card.deck_title}
</div>`
          }
          ${
            feedback.almostNote &&
            jsx`<div
  className="text-xs font-bold text-emerald-800">
  <${RichMathText}
    text=${feedback.almostNote} />
</div>`
          }
          ${
            card &&
            (!feedback.correct ||
              (currentStep?.stepType !== 'flashcard' &&
                (/<br\s*\/?>|\n/i.test(card.back || '') ||
                  quizCorrectDisplay !== unwrapAllClozeText(card.back || '').trim()))) &&
            jsx`<div
  className="rounded-2xl bg-white/85 border border-black/10 p-3.5 text-xs sm:text-sm space-y-1.5">
  <div
    className="font-extrabold uppercase text-[11px] opacity-75">
    ${/<br\s*\/?>|\n/i.test(card.back || '') ? '📐 Resolução / Resposta Completa:' : '✅ Resposta Correta:'}
  </div>
  <div
    className="font-semibold text-slate-900 leading-relaxed">
    <${RichMathText}
      text=${currentStep?.stepType === 'cloze' && !/<br\s*\/?>|\n/i.test(card.back || '') ? clozeParsed.target || card.back : card.back} />
  </div>
</div>`
          }
          ${
            card?.explanation &&
            jsx`<div
  className="text-xs sm:text-sm opacity-90 leading-relaxed">
  <${RichMathText}
    text=${card.explanation} />
</div>`
          }
          ${
            feedback.understandingDiag &&
            jsx`<p
  className="text-[11px] font-semibold opacity-75">
  ${'⚡ '}
  ${feedback.understandingDiag}
</p>`
          }
        </div>
      </div>
      <div
        className="flex flex-col sm:items-end gap-2 shrink-0">
        <button
          type="button"
          onClick=${advanceNext}
          className=${`px-7 py-3.5 rounded-2xl font-extrabold text-sm sm:text-base cursor-pointer ${feedback.correct ? 'btn-duo-green' : 'bg-rose-600 hover:bg-rose-700 text-white border-b-4 border-rose-800'}`}>
          Continuar (Espaço) →
        </button>
        <div
          className="flex flex-wrap items-center gap-3">
          ${
            !feedback.isPairsBonus &&
            jsx`<button
  type="button"
  onClick=${handleRedoCurrentStep}
  title="Desfazer avaliação e responder este card novamente (Tecla R)"
  className="inline-flex items-center gap-1 text-[11px] font-bold opacity-80 hover:opacity-100 cursor-pointer">
  <${RotateCcw}
    className="w-3 h-3" />
  Refazer resposta [R]
</button>`
          }
          ${
            !feedback.isPairsBonus &&
            card?.intervalPreview &&
            jsx`<button
  type="button"
  onClick=${() => setShowManualIntervals((s) => !s)}
  className="inline-flex items-center gap-1 text-[11px] font-semibold opacity-75 hover:opacity-100 cursor-pointer">
  <${SlidersHorizontal}
    className="w-3 h-3" />
  Ajustar intervalo
</button>`
          }
        </div>
      </div>
    </div>
    ${
      showManualIntervals &&
      card?.intervalPreview &&
      jsx`<div
  className="pt-2 border-t border-black/10 flex flex-wrap items-center gap-2 text-xs">
  <span
    className="font-bold mr-1">
    Forçar intervalo FSRS/Anki:
  </span>
  ${[
    {
      r: 1,
      label: 'Rever logo',
      ivl: card.intervalPreview[1],
    },
    {
      r: 2,
      label: 'Difícil',
      ivl: card.intervalPreview[2],
    },
    {
      r: 3,
      label: 'Bom',
      ivl: card.intervalPreview[3],
    },
    {
      r: 4,
      label: 'Fácil',
      ivl: card.intervalPreview[4],
    },
  ].map(
    (btn) => jsx`<button
  key=${btn.r}
  type="button"
  onClick=${() => handleManualIntervalOverride(btn.r)}
  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold hover:bg-slate-100 cursor-pointer">
  ${btn.label}
  ${' ('}
  ${btn.ivl}
  )
</button>`,
  )}
</div>`
    }
  </div>
</footer>`
  }
  ${
    editingCard &&
    jsx`<${CardEditorModal}
  card=${editingCard}
  decks=${decks}
  onClose=${() => setEditingCard(null)}
  onSaved=${(updatedCard) => {
    handleInlineCardSaved(updatedCard);
    setEditingCard(null);
  }} />`
  }
  ${
    zoomedImageUrl &&
    jsx`<div
  onClick=${() => setZoomedImageUrl('')}
  className="fixed inset-0 z-60 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out">
  <div
    className="relative max-w-4xl max-h-[90vh] flex flex-col items-center gap-3">
    <img
      src=${zoomedImageUrl}
      alt="Imagem ampliada"
      className="max-w-full max-h-[82vh] rounded-2xl object-contain bg-white p-2 shadow-2xl" />
    <span
      className="text-xs font-bold text-white/90 bg-white/15 px-4 py-1.5 rounded-full">
      Toque em qualquer lugar para fechar
    </span>
  </div>
</div>`
  }
</div>`;
  }

  Object.assign(AG, { GuidedSessionPlayer });
})((window.AG = window.AG || {}));
