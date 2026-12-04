(function (AG) {
  'use strict';

  /**
   * Motor FSRS-5 + SM-2 Híbrido & Auto-Avaliador Guiado
   * Baseado na implementação oficial de código aberto do Anki:
   * ankitects/anki -> rslib/src/scheduler/fsrs/ & rslib/src/scheduler/states/
   */
  // Pesos padrão oficiais do FSRS-5 (19 parâmetros: w[0]..w[18])
  const DEFAULT_FSRS_WEIGHTS = [
    0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
    1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
  ];

  const DECAY = -0.5;

  const FACTOR = 19 / 81;

  // Garante R(S, S) = 0.90 (90% de retenção desejada)
  const DESIRED_RETENTION = 0.9;

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  /**
   * Calcula a probabilidade atual de lembrar o cartão (Retrievability R em 0..1)
   * Fórmula FSRS-4.5/5: R(t, S) = (1 + FACTOR * t / S)^DECAY
   */
  function calculateRetrievability(card, nowMs = Date.now()) {
    if (!card || card.state === 'new' || !card.stability || card.stability <= 0) {
      return 0;
    }
    const lastReview = card.last_review_ms || nowMs;
    const elapsedDays = Math.max(0, (nowMs - lastReview) / 86_400_000);
    const r = Math.pow(1 + (FACTOR * elapsedDays) / card.stability, DECAY);
    return clamp(r, 0, 1);
  }

  function initStability(rating, w = DEFAULT_FSRS_WEIGHTS) {
    return Math.max(0.1, w[rating - 1]);
  }

  function initDifficulty(rating, w = DEFAULT_FSRS_WEIGHTS) {
    // FSRS-5: D0(G) = w[4] - exp(w[5] * (G - 1)) + 1
    const d = w[4] - Math.exp(w[5] * (rating - 1)) + 1;
    return clamp(d, 1, 10);
  }

  function nextDifficulty(d, rating, w = DEFAULT_FSRS_WEIGHTS) {
    const deltaD = -w[6] * (rating - 3);
    const dPrime = d + deltaD * ((10 - d) / 9);
    const d0Easy = initDifficulty(4, w);
    // Mean reversion oficial do FSRS-5
    const nextD = w[7] * d0Easy + (1 - w[7]) * dPrime;
    return clamp(nextD, 1, 10);
  }

  function shortTermStability(s, rating, w = DEFAULT_FSRS_WEIGHTS) {
    const sinc = Math.exp(w[17] * (rating - 3 + w[18]));
    return Math.max(0.1, s * sinc);
  }

  function nextRecallStability(d, s, r, rating, w = DEFAULT_FSRS_WEIGHTS) {
    const hardPenalty = rating === 2 ? w[15] : 1;
    const easyBonus = rating === 4 ? w[16] : 1;
    const inc =
      Math.exp(w[8]) *
      (11 - d) *
      Math.pow(s, -w[9]) *
      (Math.exp((1 - r) * w[10]) - 1) *
      hardPenalty *
      easyBonus;
    return Math.max(0.1, s * (1 + inc));
  }

  function nextForgetStability(d, s, r, w = DEFAULT_FSRS_WEIGHTS) {
    const sMin = s / Math.exp(w[17] * w[18]);
    const sNew =
      w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]);
    return clamp(sNew, 0.1, Math.max(0.2, sMin));
  }

  function nextIntervalDays(stability, desiredRetention = DESIRED_RETENTION) {
    const raw = (stability / FACTOR) * (Math.pow(desiredRetention, 1 / DECAY) - 1);
    return clamp(Math.round(raw * 10) / 10, 0.5, 36500);
  }

  /**
   * Agenda o próximo estado de um cartão segundo rating (1 = Rever logo, 2 = Difícil, 3 = Bom, 4 = Fácil)
   * Também mantém os campos clássicos SM-2 do Anki (`ease_factor`, `interval_days`, `reps`, `lapses`)
   * para exportação transparente em `.apkg`.
   */
  function scheduleCard(
    card,
    rating,
    nowMs = Date.now(),
    weights = DEFAULT_FSRS_WEIGHTS,
    stabilityMultiplier = 1.0,
    desiredRetention = DESIRED_RETENTION,
  ) {
    const g = clamp(Math.round(rating), 1, 4);
    const sMult = clamp(Number(stabilityMultiplier || 1.0), 0.65, 1.2);
    const targetR = clamp(Number(desiredRetention || DESIRED_RETENTION), 0.8, 0.97);
    const prevState = card.state || 'new';
    const prevS = Number(card.stability || 0);
    const prevD = Number(card.difficulty || 5);
    const prevEase = Number(card.ease_factor || 2.5);
    const reps = Number(card.reps || 0) + 1;
    let lapses = Number(card.lapses || 0);

    const elapsedDays = card.last_review_ms
      ? Math.max(0, (nowMs - card.last_review_ms) / 86_400_000)
      : 0;

    let stability;
    let difficulty;
    let newState;
    let nextDueMs;
    let scheduledDays;
    let humanInterval;

    if (prevState === 'new' || prevS <= 0) {
      stability = Math.max(0.1, initStability(g, weights) * sMult);
      difficulty = initDifficulty(g, weights);

      if (g === 1) {
        newState = 'learning';
        scheduledDays = 0;
        nextDueMs = nowMs + 5 * 60_000; // 5 min
        humanInterval = '5 minutos';
      } else if (g === 2) {
        newState = 'learning';
        scheduledDays = 0;
        nextDueMs = nowMs + 15 * 60_000; // 15 min
        humanInterval = '15 minutos';
      } else if (g === 3) {
        newState = 'review';
        scheduledDays = Math.max(1, Math.round(nextIntervalDays(stability, targetR)));
        nextDueMs = nowMs + scheduledDays * 86_400_000;
        humanInterval = scheduledDays === 1 ? 'amanhã (1 dia)' : `${scheduledDays} dias`;
      } else {
        newState = 'review';
        scheduledDays = Math.max(
          targetR >= 0.94 ? 2 : 3,
          Math.round(nextIntervalDays(stability, targetR)),
        );
        nextDueMs = nowMs + scheduledDays * 86_400_000;
        humanInterval = `${scheduledDays} dias`;
      }
    } else if (prevState === 'learning' || prevState === 'relearning' || elapsedDays < 0.5) {
      difficulty = nextDifficulty(prevD, g, weights);
      if (g === 1) {
        stability = nextForgetStability(prevD, prevS, 0.85, weights);
        newState = prevState === 'new' ? 'learning' : 'relearning';
        scheduledDays = 0;
        nextDueMs = nowMs + 5 * 60_000;
        humanInterval = '5 minutos';
      } else if (g === 2) {
        stability = Math.max(0.1, shortTermStability(prevS, g, weights) * sMult);
        newState = 'learning';
        scheduledDays = 0;
        nextDueMs = nowMs + 20 * 60_000;
        humanInterval = '20 minutos';
      } else {
        stability = Math.max(0.1, shortTermStability(prevS, g, weights) * sMult);
        newState = 'review';
        const minG4 = targetR >= 0.94 ? 2 : 3;
        scheduledDays = Math.max(
          g === 4 ? minG4 : 1,
          Math.round(nextIntervalDays(stability, targetR)),
        );
        nextDueMs = nowMs + scheduledDays * 86_400_000;
        humanInterval = scheduledDays === 1 ? 'amanhã (1 dia)' : `${scheduledDays} dias`;
      }
    } else {
      const r = calculateRetrievability(card, nowMs);
      difficulty = nextDifficulty(prevD, g, weights);
      if (g === 1) {
        lapses += 1;
        stability = nextForgetStability(prevD, prevS, r, weights);
        newState = 'relearning';
        scheduledDays = 0;
        nextDueMs = nowMs + 10 * 60_000;
        humanInterval = '10 minutos';
      } else {
        stability = Math.max(0.1, nextRecallStability(prevD, prevS, r, g, weights) * sMult);
        newState = 'review';
        const rawDays = nextIntervalDays(stability, targetR);
        const minDays =
          g === 2 && targetR < 0.94
            ? Math.max(1, Math.round((card.interval_days || 1) * 1.15))
            : Math.max(1, Math.round(rawDays));
        scheduledDays =
          g === 4
            ? Math.max(minDays + (targetR >= 0.94 ? 1 : 2), Math.round(rawDays * 1.2))
            : minDays;
        nextDueMs = nowMs + scheduledDays * 86_400_000;
        humanInterval = scheduledDays === 1 ? 'amanhã (1 dia)' : `${scheduledDays} dias`;
      }
    }

    // SM-2 Ease Factor paralelo (fiel a states/review.rs do Anki: -0.2, -0.15, 0, +0.15, min 1.3)
    const easeDelta = g === 1 ? -0.2 : g === 2 ? -0.15 : g === 4 ? 0.15 : 0;
    const easeFactor = clamp(prevEase + easeDelta, 1.3, 3.5);

    const retrievabilityAfter = g === 1 ? 0.65 : g === 2 ? 0.85 : g === 3 ? 0.94 : 0.98;

    return {
      rating: g,
      state: newState,
      stability: Number(stability.toFixed(3)),
      difficulty: Number(difficulty.toFixed(3)),
      ease_factor: Number(easeFactor.toFixed(2)),
      interval_days: scheduledDays,
      due_ms: Math.round(nextDueMs),
      last_review_ms: nowMs,
      reps,
      lapses,
      leeched: lapses >= 6 ? 1 : 0,
      retrievability: retrievabilityAfter,
      humanInterval,
    };
  }

  /**
   * Pré-visualiza os 4 intervalos possíveis (Again / Hard / Good / Easy) para transparência opcional
   */
  function previewCardIntervals(card, nowMs = Date.now(), desiredRetention = DESIRED_RETENTION) {
    return {
      1: scheduleCard(card, 1, nowMs, DEFAULT_FSRS_WEIGHTS, 1.0, desiredRetention).humanInterval,
      2: scheduleCard(card, 2, nowMs, DEFAULT_FSRS_WEIGHTS, 1.0, desiredRetention).humanInterval,
      3: scheduleCard(card, 3, nowMs, DEFAULT_FSRS_WEIGHTS, 1.0, desiredRetention).humanInterval,
      4: scheduleCard(card, 4, nowMs, DEFAULT_FSRS_WEIGHTS, 1.0, desiredRetention).humanInterval,
    };
  }

  /**
   * Avaliador Combinado Inteligente:
   * Cruza Autoavaliação (1..4) + Tempo de Resposta + Dicas Usadas + Tentativas + Complexidade do Card
   * para determinar quanto o aluno realmente domina o conteúdo e calibrar o próximo intervalo FSRS!
   */
  function autoGradePerformance({
    correct = true,
    accuracy = null,
    responseTimeMs = 6000,
    hintsUsed = 0,
    attempts = 1,
    manualRating = null,
    forceManualRating = false,
    isMathOrCalc = false,
    exerciseMode = 'quiz',
    cardState = 'new',
  }) {
    const clampedMs = clamp(Number(responseTimeMs || 6000), 400, 120_000);
    const secStr = `${(clampedMs / 1000).toFixed(1)}s`;
    const hints = Math.max(0, Number(hintsUsed || 0));
    const tries = Math.max(1, Number(attempts || 1));

    // Limites de tempo adaptados: cards de cálculo/fórmula têm janela natural maior de conta mental
    const fastMs = isMathOrCalc ? 15_000 : 8_500;
    const slowMs = isMathOrCalc ? 38_000 : 22_000;
    const verySlowMs = isMathOrCalc ? 55_000 : 35_000;

    // Override explícito na gaveta ("Forçar intervalo Anki manualmente")
    if (forceManualRating && manualRating) {
      const r = clamp(Number(manualRating), 1, 4);
      const scores = { 1: 20, 2: 55, 3: 82, 4: 96 };
      return {
        rating: r,
        stabilityMultiplier: 1.0,
        masteryScore: scores[r] || 80,
        responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
        understandingDiag: `Intervalo ajustado manualmente pelo aluno (${secStr})`,
        label: r === 1 ? 'Rever logo' : r === 2 ? 'Difícil' : r === 3 ? 'Bom' : 'Fácil ⚡',
        coachMessage: 'Agendamento manual aplicado no algoritmo FSRS.',
        xpAwarded: r === 1 ? 5 : r === 2 ? 10 : r === 3 ? 14 : 18,
      };
    }

    // Caminho 1: Autoavaliação (ex: Frente -> Verso teclas 1..4) calibrada por Tempo + Dicas!
    if (manualRating !== null && manualRating !== undefined) {
      const selfGrade = clamp(Number(manualRating), 1, 4);

      if (selfGrade === 1 || !correct) {
        return {
          rating: 1,
          stabilityMultiplier: 1.0,
          masteryScore: 20,
          responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
          understandingDiag: `Domínio atual: 20% · Em construção (${secStr}) — repassar em minutos`,
          label: 'Vamos reforçar a base',
          coachMessage:
            'Ótima honestidade! Vamos trazer este card de volta em poucos minutos para fixar o passo a passo.',
          xpAwarded: 5,
        };
      }

      if (selfGrade === 2) {
        const score = hints > 0 ? 48 : clampedMs > slowMs ? 52 : 60;
        return {
          rating: 2,
          stabilityMultiplier: hints > 0 ? 0.9 : 1.0,
          masteryScore: score,
          responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
          understandingDiag: `Domínio atual: ${score}% · Lembrou com esforço (${secStr}${hints > 0 ? `, ${hints} dica` : ''})`,
          label: 'Bom esforço · Revisão curta',
          coachMessage:
            'O esforço para puxar pela memória fortalece a sinapse! Encurtamos o intervalo para consolidar.',
          xpAwarded: 10,
        };
      }

      if (selfGrade === 3) {
        if (hints >= 1) {
          return {
            rating: 2,
            stabilityMultiplier: 0.9,
            masteryScore: 62,
            responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
            understandingDiag: `Domínio atual: 62% · Precisou de dica (${secStr}) → antecipado p/ fixar sem apoio`,
            label: 'Lembrou c/ dica · Rever mais cedo',
            coachMessage:
              'Como você usou dica para destravar, calibramos o intervalo como Difícil para garantir que na próxima saia de primeira!',
            xpAwarded: 11,
          };
        }
        if (clampedMs > verySlowMs) {
          return {
            rating: 2,
            stabilityMultiplier: 0.95,
            masteryScore: 68,
            responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
            understandingDiag: `Domínio atual: 68% · Correto, mas hesitou (${secStr}) → intervalo reduzido p/ ganhar velocidade`,
            label: 'Sabe, mas vamos ganhar agilidade!',
            coachMessage:
              'Você acertou, mas levou bastante tempo. Antecipamos levemente a revisão para deixar o raciocínio rápido na prova!',
            xpAwarded: 12,
          };
        }
        const isFast = clampedMs <= fastMs;
        const score = isFast ? 91 : clampedMs <= slowMs ? 84 : 76;
        const mult = isFast ? 1.08 : clampedMs > slowMs ? 0.88 : 1.0;
        return {
          rating: 3,
          stabilityMultiplier: mult,
          masteryScore: score,
          responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
          understandingDiag: isFast
            ? `Domínio sólido e ágil: ${score}% (${secStr}, sem dicas)`
            : `Bom domínio: ${score}% (${secStr}, sem dicas)`,
          label: isFast ? 'Memória firme e rápida! ✨' : 'Mandou muito bem! ✨',
          coachMessage:
            'Autoavaliação e tempo de resposta alinhados! O FSRS agendou o ponto ideal de revisão.',
          xpAwarded: 14,
        };
      }

      // selfGrade === 4 (Fácil)
      if (hints >= 1) {
        return {
          rating: 3,
          stabilityMultiplier: 0.85,
          masteryScore: 68,
          responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
          understandingDiag: `Domínio atual: 68% · Marcou Fácil mas usou dica (${secStr}) → calibrado p/ Bom`,
          label: 'Calibrado p/ Bom (usou dica)',
          coachMessage:
            'Você sentiu facilidade após ver a dica, então ajustamos de Fácil para Bom para confirmar a retenção pura antes de espaçar muito!',
          xpAwarded: 13,
        };
      }
      if (clampedMs > slowMs) {
        return {
          rating: 3,
          stabilityMultiplier: 0.92,
          masteryScore: 78,
          responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
          understandingDiag: `Domínio atual: 78% · Levou ${secStr} → calibrado de Fácil p/ Bom até ficar automático`,
          label: 'Bom domínio · Calibrado pelo tempo',
          coachMessage:
            'Você sabe o conteúdo, mas como o cálculo/resposta levou mais tempo, agendamos como Bom para treinar velocidade!',
          xpAwarded: 15,
        };
      }
      const ultraFast = clampedMs <= fastMs;
      return {
        rating: 4,
        stabilityMultiplier: ultraFast ? 1.08 : 1.0,
        masteryScore: ultraFast ? 98 : 94,
        responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
        understandingDiag: `Domínio máximo: ${ultraFast ? 98 : 94}% · Reflexo rápido (${secStr}, sem dicas) ⚡`,
        label: 'Dominado com folga! ⚡',
        coachMessage:
          'Resposta rápida, segura e sem dicas! O FSRS espaçou bastante a próxima revisão.',
        xpAwarded: 18,
      };
    }

    // Caminho 2: Modos objetivos (Quiz, Cloze, Word Bank, Digitação, HTML Lab)
    const effectiveScore =
      accuracy !== null && accuracy !== undefined ? Number(accuracy) : correct ? 1 : 0;

    if (!correct || effectiveScore < 0.5) {
      return {
        rating: 1,
        stabilityMultiplier: 1.0,
        masteryScore: 22,
        responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
        understandingDiag: `Domínio atual: 22% · Erro em ${secStr} — revisão imediata agendada`,
        label: 'Vamos reforçar juntos',
        coachMessage:
          'Errar faz parte da construção da memória. Veja a resolução passo a passo abaixo — vamos repassar em breve!',
        xpAwarded: 5,
      };
    }

    if (effectiveScore < 0.8 || hints >= 1 || tries >= 2 || clampedMs > slowMs) {
      const score = hints >= 1 ? 58 : clampedMs > verySlowMs ? 62 : 68;
      return {
        rating: 2,
        stabilityMultiplier: hints >= 2 ? 0.85 : 0.95,
        masteryScore: score,
        responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
        understandingDiag: `Domínio atual: ${score}% · Acertou em ${secStr}${hints > 0 ? ` (${hints} dica)` : ''} → rever mais cedo`,
        label: 'Quase lá · Bom esforço!',
        coachMessage:
          'Acertou, mas com hesitação ou dica — encurtamos o próximo intervalo para deixar automático.',
        xpAwarded: 10,
      };
    }

    const isRecognitionOnly = exerciseMode === 'quiz' || exerciseMode === 'word_bank';
    if (
      hints === 0 &&
      tries === 1 &&
      clampedMs <= fastMs &&
      effectiveScore >= 0.98 &&
      !(isRecognitionOnly && cardState === 'review')
    ) {
      return {
        rating: 4,
        stabilityMultiplier: 1.05,
        masteryScore: 96,
        responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
        understandingDiag: `Domínio excelente: 96% · Ágil (${secStr}, sem dicas) ⚡`,
        label: 'Dominado com folga! ⚡',
        coachMessage:
          'Recordação rápida, precisa e sem dicas! O algoritmo FSRS detectou memória forte.',
        xpAwarded: 18,
      };
    }

    return {
      rating: 3,
      stabilityMultiplier: 1.0,
      masteryScore: clampedMs <= fastMs ? 88 : 82,
      responseTimeSec: Number((clampedMs / 1000).toFixed(1)),
      understandingDiag: `Bom domínio: ${clampedMs <= fastMs ? 88 : 82}% · Respondido em ${secStr}`,
      label: 'Mandou muito bem! ✨',
      coachMessage:
        'Conceito consolidado no ritmo ideal! O algoritmo FSRS calculou a próxima revisão.',
      xpAwarded: 14,
    };
  }

  /**
   * Retorna a data local (YYYY-MM-DD) no fuso horário do dispositivo/usuário,
   * evitando virada prematura de dia às 21h no Brasil (UTC-3).
   */
  function getLocalDateKey(ms = Date.now()) {
    const d = new Date(ms);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getYesterdayDateKey(ms = Date.now()) {
    const d = new Date(ms);
    const prev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return getLocalDateKey(prev.getTime());
  }

  /**
   * Normaliza ofensiva (streak) e XP diário ao abrir o app em um novo dia:
   * - Nunca estudou ('') -> streak = 0, xp_today = 0
   * - Estudou hoje -> mantém streak e xp_today
   * - Estudou ontem -> mantém streak viva aguardando estudo de hoje, zera xp_today
   * - Ficou 2+ dias sem estudar -> ofensiva quebrada (streak = 0, xp_today = 0)
   */
  function normalizeProfileDailyState(profile, nowMs = Date.now()) {
    const todayStr = getLocalDateKey(nowMs);
    const yesterdayStr = getYesterdayDateKey(nowMs);
    const lastDate = String(profile?.last_study_date || '').trim();
    let streak = Math.max(0, Number(profile?.streak_days || 0));
    let xpToday = Math.max(0, Number(profile?.xp_today || 0));

    if (!lastDate) {
      return {
        streak_days: 0,
        xp_today: 0,
        last_study_date: '',
        changed: streak !== 0 || xpToday !== 0,
      };
    }
    if (lastDate === todayStr) {
      return { streak_days: streak, xp_today: xpToday, last_study_date: lastDate, changed: false };
    }
    if (lastDate === yesterdayStr) {
      return {
        streak_days: streak,
        xp_today: 0,
        last_study_date: lastDate,
        changed: xpToday !== 0,
      };
    }
    // Mais de 1 dia inteiro sem estudar -> zera ofensiva até a próxima lição
    return {
      streak_days: 0,
      xp_today: 0,
      last_study_date: lastDate,
      changed: streak !== 0 || xpToday !== 0,
    };
  }

  /**
   * Registra atividade real de estudo (1ª resposta/lição do dia faz 0 -> 1;
   * dias consecutivos fazem N -> N+1; múltiplas lições no mesmo dia mantêm N).
   */
  function recordStudyOnProfile(profile, xpDelta = 0, nowMs = Date.now()) {
    const todayStr = getLocalDateKey(nowMs);
    const yesterdayStr = getYesterdayDateKey(nowMs);
    const norm = normalizeProfileDailyState(profile, nowMs);

    let nextStreak = norm.streak_days;
    if (norm.last_study_date !== todayStr) {
      if (norm.last_study_date === yesterdayStr && norm.streak_days > 0) {
        nextStreak = norm.streak_days + 1;
      } else {
        nextStreak = 1;
      }
    } else if (nextStreak === 0) {
      nextStreak = 1;
    }

    const addXp = Math.max(0, Number(xpDelta || 0));
    return {
      streak_days: nextStreak,
      xp_total: Math.max(0, Number(profile?.xp_total || 0)) + addXp,
      xp_today: norm.xp_today + addXp,
      last_study_date: todayStr,
    };
  }

  /**
   * Reconcilia bancos antigos que tinham o seed inicial streak=3 / xp=120:
   * - Se nunca houve revisões no revlog -> zera para 0 dias e 0 XP.
   * - Se já houve revisões -> calcula os dias consecutivos reais pelo revlog.
   */
  function reconcileStreakFromRevlog(profile, revlogRows = [], nowMs = Date.now()) {
    if (!Array.isArray(revlogRows) || revlogRows.length === 0) {
      return {
        streak_days: 0,
        xp_total: 0,
        xp_today: 0,
        last_study_date: '',
      };
    }

    const uniqueDatesDesc = Array.from(
      new Set(
        revlogRows
          .map((r) => Number(r.reviewed_at_ms || 0))
          .filter((ms) => ms > 0)
          .map((ms) => getLocalDateKey(ms)),
      ),
    ).sort((a, b) => (a > b ? -1 : 1));

    if (uniqueDatesDesc.length === 0) {
      return { streak_days: 0, xp_total: 0, xp_today: 0, last_study_date: '' };
    }

    const todayStr = getLocalDateKey(nowMs);
    const yesterdayStr = getYesterdayDateKey(nowMs);
    const mostRecent = uniqueDatesDesc[0];

    let realStreak = 0;
    if (mostRecent === todayStr || mostRecent === yesterdayStr) {
      realStreak = 1;
      let cursor = mostRecent;
      for (let i = 1; i < uniqueDatesDesc.length; i++) {
        const [cy, cm, cd] = cursor.split('-').map(Number);
        const expectedPrev = getLocalDateKey(new Date(cy, cm - 1, cd - 1).getTime());
        if (uniqueDatesDesc[i] === expectedPrev) {
          realStreak += 1;
          cursor = uniqueDatesDesc[i];
        } else {
          break;
        }
      }
    }

    const todayXp = revlogRows
      .filter((r) => getLocalDateKey(Number(r.reviewed_at_ms || 0)) === todayStr)
      .reduce((acc, r) => acc + Number(r.xp_earned || 0), 0);

    // Remove o offset antigo de +120 XP do seed caso estivesse presente
    const rawTotal = Math.max(0, Number(profile?.xp_total || 0));
    const cleanedTotal =
      rawTotal >= 120 ? Math.max(todayXp, rawTotal - 120) : Math.max(todayXp, rawTotal);

    return {
      streak_days: realStreak,
      xp_total: cleanedTotal,
      xp_today: mostRecent === todayStr ? Math.max(todayXp, 0) : 0,
      last_study_date: mostRecent,
    };
  }

  Object.assign(AG, {
    autoGradePerformance,
    calculateRetrievability,
    getLocalDateKey,
    normalizeProfileDailyState,
    previewCardIntervals,
    reconcileStreakFromRevlog,
    recordStudyOnProfile,
    scheduleCard,
  });
})((window.AG = window.AG || {}));
