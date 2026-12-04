(function (AG) {
  'use strict';

  /**
   * Dados iniciais pedagógicos e interativos do Farolingo:
   * 4 Unidades na Trilha Guiada + Cartões com Micro-lição + 4 Módulos HTML/CSS Interativos Completos!
   */
  const INTERACTIVE_HTML_TEMPLATES = [
    {
      slug: 'celula-interativa-svg',
      title: '🔬 Laboratório Visual: Clique nas Organelas da Célula',
      description:
        'Arquivo HTML/CSS/SVG interativo onde você identifica organelas clicando direto no diagrama.',
      html: `<div class="lab-card">
  <div class="lab-header">
    <span class="badge">HTML + CSS + SVG Interativo</span>
    <h2 id="prompt-title">Toque na organela: <strong id="target-name">Mitocôndria (Usina de ATP)</strong></h2>
    <p class="subtitle">Progresso: <span id="step-count">1</span> de 3 organelas identificadas</p>
  </div>

  <div class="cell-stage">
    <svg viewBox="0 0 420 250" class="cell-svg">
      <!-- Membrana e Citoplasma -->
      <ellipse cx="210" cy="125" rx="190" ry="105" class="membrane" data-organelle="membrana" />
      
      <!-- Núcleo -->
      <g class="organelle" data-organelle="nucleo">
        <circle cx="155" cy="120" r="44" fill="#8b5cf6" fill-opacity="0.88" stroke="#5b21b6" stroke-width="3" />
        <circle cx="148" cy="114" r="15" fill="#ede9fe" />
        <text x="155" y="152" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">Núcleo</text>
      </g>

      <!-- Mitocôndria -->
      <g class="organelle" data-organelle="mitocondria">
        <ellipse cx="295" cy="90" rx="42" ry="22" transform="rotate(-18 295 90)" fill="#f97316" stroke="#c2410c" stroke-width="3" />
        <path d="M265 92 Q280 76 290 94 T315 86 T326 92" fill="none" stroke="#ffedd5" stroke-width="3" stroke-linecap="round" />
        <text x="295" y="126" text-anchor="middle" fill="#9a3412" font-size="11" font-weight="700">Usina Energética</text>
      </g>

      <!-- Complexo de Golgi -->
      <g class="organelle" data-organelle="golgi">
        <path d="M245 162 Q280 150 315 162" fill="none" stroke="#10b981" stroke-width="8" stroke-linecap="round" />
        <path d="M250 176 Q280 165 310 176" fill="none" stroke="#059669" stroke-width="8" stroke-linecap="round" />
        <path d="M258 190 Q280 181 302 190" fill="none" stroke="#047857" stroke-width="7" stroke-linecap="round" />
        <circle cx="324" cy="168" r="5" fill="#34d399" />
        <text x="282" y="210" text-anchor="middle" fill="#065f46" font-size="11" font-weight="700">Empacotador</text>
      </g>
    </svg>
  </div>

  <div id="feedback-box" class="feedback neutral">
    👆 Clique diretamente na estrutura correspondente dentro da célula acima!
  </div>
</div>`,
      css: `.lab-card {
  font-family: 'Inter', system-ui, sans-serif;
  background: linear-gradient(145deg, #ffffff, #f0fdf4);
  border: 2px solid #bbf7d0;
  border-radius: 20px;
  padding: 20px;
  color: #0f172a;
}
.lab-header { text-align: center; margin-bottom: 12px; }
.badge {
  display: inline-block;
  background: #dcfce7;
  color: #166534;
  font-weight: 700;
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 999px;
  text-transform: uppercase;
}
#prompt-title { font-size: 19px; margin: 10px 0 4px; color: #1e293b; }
#target-name { color: #ea580c; background: #ffedd5; padding: 2px 8px; border-radius: 8px; }
.subtitle { font-size: 13px; color: #64748b; margin: 0; }
.cell-stage { display: flex; justify-content: center; margin: 8px 0; }
.cell-svg { width: 100%; max-width: 420px; height: auto; filter: drop-shadow(0 6px 16px rgba(15,23,42,0.08)); }
.membrane { fill: #ecfeff; stroke: #06b6d4; stroke-width: 5; cursor: pointer; transition: all 0.2s; }
.organelle { cursor: pointer; transition: transform 0.2s, filter 0.2s; transform-origin: center; }
.organelle:hover { filter: brightness(1.1); }
.feedback {
  margin-top: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
  transition: all 0.25s;
}
.feedback.neutral { background: #f1f5f9; color: #475569; }
.feedback.ok { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
.feedback.err { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }`,
      js: `const steps = [
  { id: 'mitocondria', label: 'Mitocôndria (Usina de ATP)', explain: 'Perfeito! A mitocôndria realiza a respiração celular e gera ATP.' },
  { id: 'nucleo', label: 'Núcleo Celular (Guardião do DNA)', explain: 'Isso! O núcleo guarda o material genético (DNA) e comanda a célula.' },
  { id: 'golgi', label: 'Complexo de Golgi (Secreção e Empacotamento)', explain: 'Excelente! O Complexo de Golgi modifica, empacota e exporta proteínas.' }
];
let current = 0;
let mistakes = 0;

const targetEl = document.getElementById('target-name');
const stepCountEl = document.getElementById('step-count');
const fb = document.getElementById('feedback-box');

document.querySelectorAll('[data-organelle]').forEach((el) => {
  el.addEventListener('click', () => {
    const picked = el.getAttribute('data-organelle');
    const goal = steps[current];
    if (!goal) return;

    if (picked === goal.id) {
      fb.className = 'feedback ok';
      fb.textContent = '✅ ' + goal.explain;
      current += 1;
      if (current >= steps.length) {
        const accuracy = Math.max(0.6, 1 - mistakes * 0.15);
        fb.textContent = '🎉 Laboratório concluído! Todas as 3 organelas dominadas!';
        if (window.Farolingo) {
          window.Farolingo.complete({
            correct: true,
            accuracy,
            details: mistakes === 0 ? 'Identificou todas as organelas de primeira!' : 'Concluiu com ' + mistakes + ' tentativa(s) extra.'
          });
        }
      } else {
        setTimeout(() => {
          targetEl.textContent = steps[current].label;
          stepCountEl.textContent = String(current + 1);
        }, 700);
      }
    } else {
      mistakes += 1;
      fb.className = 'feedback err';
      fb.textContent = '💡 Quase! Essa é "' + picked + '". Procure por: ' + goal.label;
      if (window.Farolingo) window.Farolingo.hint('Olhe as cores e dicas visuais no diagrama!');
    }
  });
});`,
    },
    {
      slug: 'flexbox-froggy-mini',
      title: '🐸 Desafio CSS Ao Vivo: Posicione os Blocos com Flexbox',
      description:
        'Mini-jogo HTML/CSS inspirado em Flexbox Froggy dentro da revisão espaçada do Anki!',
      html: `<div class="flex-trainer">
  <div class="top-bar">
    <span class="pill">Playground CSS Interativo</span>
    <h3>Missão: Centralize os 2 blocos horizontalmente com espaço entre eles (<code>space-between</code>) e alinhados ao centro vertical!</h3>
  </div>

  <div class="arena-wrapper">
    <div class="targets-layer">
      <div class="target-slot">Alvo 1</div>
      <div class="target-slot">Alvo 2</div>
    </div>
    <div id="preview-box" class="preview-layer">
      <div class="frog-item">🐸 Item A</div>
      <div class="frog-item">🚀 Item B</div>
    </div>
  </div>

  <div class="code-box">
    <div>.container &#123;</div>
    <div class="indent">display: <strong>flex</strong>;</div>
    <div class="indent">
      justify-content:
      <select id="justify-sel">
        <option value="flex-start">flex-start</option>
        <option value="center">center</option>
        <option value="space-between">space-between</option>
        <option value="flex-end">flex-end</option>
      </select>;
    </div>
    <div class="indent">
      align-items:
      <select id="align-sel">
        <option value="flex-start">flex-start</option>
        <option value="center">center</option>
        <option value="flex-end">flex-end</option>
      </select>;
    </div>
    <div>&#125;</div>
  </div>

  <button id="verify-btn" class="check-btn">Verificar Layout CSS ✨</button>
  <p id="status-msg" class="status-msg">Altere os seletores acima e veja os blocos se moverem em tempo real!</p>
</div>`,
      css: `.flex-trainer {
  font-family: 'Inter', system-ui, sans-serif;
  background: #0f172a;
  color: #f8fafc;
  padding: 20px;
  border-radius: 20px;
}
.pill {
  background: #38bdf8;
  color: #082f49;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 10px;
  border-radius: 999px;
}
.top-bar h3 { font-size: 15px; line-height: 1.45; margin: 10px 0 14px; color: #e2e8f0; }
.top-bar code { background: #1e293b; color: #7dd3fc; padding: 2px 6px; border-radius: 6px; }
.arena-wrapper {
  position: relative;
  height: 130px;
  background: #1e293b;
  border: 2px dashed #334155;
  border-radius: 16px;
  padding: 14px 22px;
  margin-bottom: 14px;
}
.targets-layer {
  position: absolute;
  inset: 14px 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  pointer-events: none;
}
.target-slot {
  width: 96px;
  height: 46px;
  border: 2px dashed #4ade80;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #4ade80;
  opacity: 0.65;
}
.preview-layer {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: flex-start;
  align-items: flex-start;
  transition: all 0.3s ease;
}
.frog-item {
  width: 96px;
  height: 46px;
  background: linear-gradient(135deg, #22c55e, #10b981);
  color: #052e16;
  font-weight: 800;
  font-size: 13px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(34,197,94,0.35);
}
.code-box {
  font-family: monospace;
  background: #020617;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.8;
  border: 1px solid #1e293b;
}
.indent { padding-left: 18px; }
select {
  background: #1e293b;
  color: #38bdf8;
  border: 1px solid #475569;
  border-radius: 6px;
  padding: 3px 8px;
  font-family: monospace;
  font-weight: 700;
}
.check-btn {
  margin-top: 14px;
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 12px;
  background: #22c55e;
  color: #052e16;
  font-weight: 800;
  font-size: 15px;
  cursor: pointer;
}
.check-btn:hover { background: #4ade80; }
.status-msg { font-size: 13px; color: #94a3b8; text-align: center; margin: 10px 0 0; }`,
      js: `const box = document.getElementById('preview-box');
const jSel = document.getElementById('justify-sel');
const aSel = document.getElementById('align-sel');
const btn = document.getElementById('verify-btn');
const msg = document.getElementById('status-msg');
let tries = 0;

function syncCss() {
  box.style.justifyContent = jSel.value;
  box.style.alignItems = aSel.value;
}
jSel.addEventListener('change', syncCss);
aSel.addEventListener('change', syncCss);

btn.addEventListener('click', () => {
  tries += 1;
  if (jSel.value === 'space-between' && aSel.value === 'center') {
    msg.style.color = '#4ade80';
    msg.textContent = '🎯 Encaixe perfeito! justify-content: space-between + align-items: center dominados!';
    if (window.Farolingo) {
      window.Farolingo.complete({
        correct: true,
        accuracy: tries === 1 ? 1 : 0.85,
        details: 'Posicionou os itens Flexbox exatamente nos alvos!'
      });
    }
  } else {
    msg.style.color = '#fbbf24';
    msg.textContent = '💡 Dica: repare onde estão os tracejados verdes — extremidades horizontais (space-between) e meio vertical (center)!';
  }
});`,
    },
    {
      slug: 'english-verb-builder-html',
      title: '🇬🇧 Construtor Interativo: Present Perfect na Prática',
      description:
        'Mini-aplicativo HTML/CSS com áudio nativo (TTS) para dominar have/has + particípio.',
      html: `<div class="en-widget">
  <div class="en-top">
    <span class="en-tag">Inglês Interativo + Pronúncia</span>
    <h3>Monte a frase em inglês para: <em>"Ela já visitou Londres."</em></h3>
  </div>

  <div class="sentence-slot">
    <span class="fixed-word">She</span>
    <select id="aux-verb" class="slot-select">
      <option value="">[auxiliar]</option>
      <option value="have">have</option>
      <option value="has">has</option>
      <option value="did">did</option>
    </select>
    <span class="fixed-word">already</span>
    <select id="main-verb" class="slot-select">
      <option value="">[verbo]</option>
      <option value="visit">visit</option>
      <option value="visited">visited</option>
      <option value="visiting">visiting</option>
    </select>
    <span class="fixed-word">London.</span>
  </div>

  <div class="actions-row">
    <button id="speak-btn" type="button" class="secondary-btn">🔊 Ouvir Pronúncia</button>
    <button id="submit-en" type="button" class="primary-btn">Confirmar Resposta</button>
  </div>

  <div id="en-feedback" class="en-feedback">
    💡 Lembre-se: Com <strong>He / She / It</strong> no Present Perfect usamos <strong>has + verbo na 3ª coluna (particípio)</strong>!
  </div>
</div>`,
      css: `.en-widget {
  font-family: 'Inter', system-ui, sans-serif;
  background: linear-gradient(145deg, #eff6ff, #ffffff);
  border: 2px solid #bfdbfe;
  border-radius: 20px;
  padding: 22px;
  color: #1e293b;
}
.en-tag {
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 11px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
}
.en-top h3 { font-size: 18px; margin: 12px 0 18px; }
.sentence-slot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  padding: 18px;
  border-radius: 16px;
  border: 2px solid #e2e8f0;
  margin-bottom: 16px;
}
.fixed-word { font-size: 20px; font-weight: 700; color: #0f172a; }
.slot-select {
  font-size: 17px;
  font-weight: 700;
  padding: 8px 12px;
  border-radius: 12px;
  border: 2px solid #3b82f6;
  background: #eff6ff;
  color: #1d4ed8;
  cursor: pointer;
}
.actions-row { display: flex; gap: 10px; }
.secondary-btn {
  flex: 1;
  padding: 12px;
  border-radius: 12px;
  border: 2px solid #cbd5e1;
  background: #ffffff;
  font-weight: 700;
  cursor: pointer;
}
.primary-btn {
  flex: 2;
  padding: 12px;
  border-radius: 12px;
  border: none;
  background: #2563eb;
  color: white;
  font-weight: 800;
  cursor: pointer;
}
.en-feedback {
  margin-top: 14px;
  padding: 12px;
  border-radius: 12px;
  background: #f8fafc;
  font-size: 13.5px;
  color: #475569;
  text-align: center;
}`,
      js: `const aux = document.getElementById('aux-verb');
const main = document.getElementById('main-verb');
const fb = document.getElementById('en-feedback');
let attempts = 0;

document.getElementById('speak-btn').addEventListener('click', () => {
  const phrase = 'She has already visited London.';
  if (window.Farolingo) window.Farolingo.speak(phrase, 'en-US');
});

document.getElementById('submit-en').addEventListener('click', () => {
  attempts += 1;
  if (aux.value === 'has' && main.value === 'visited') {
    fb.style.background = '#dcfce7';
    fb.style.color = '#166534';
    fb.innerHTML = '🎉 <strong>Excellent!</strong> "She <u>has</u> already <u>visited</u> London."';
    if (window.Farolingo) {
      window.Farolingo.speak('She has already visited London.', 'en-US');
      window.Farolingo.complete({
        correct: true,
        accuracy: attempts === 1 ? 1 : 0.82,
        details: 'Construiu Present Perfect corretamente (has + visited).'
      });
    }
  } else {
    fb.style.background = '#fee2e2';
    fb.style.color = '#991b1b';
    fb.innerHTML = '💡 Quase lá! Para "She", o auxiliar correto é <strong>has</strong> e o particípio de visit é <strong>visited</strong>.';
  }
});`,
    },
    {
      slug: 'simulador-curva-esquecimento',
      title: '🧠 Simulador Interativo: Por que o Farolingo Funciona?',
      description:
        'Controle deslizante em HTML/CSS mostrando como cada revisão achata a curva do esquecimento de Ebbinghaus.',
      html: `<div class="mem-sim">
  <span class="sim-chip">Ciência Cognitiva Interativa</span>
  <h3>Arraste o controle para simular quantas revisões espaçadas você fez:</h3>

  <div class="slider-row">
    <label>Revisões feitas: <strong id="rev-val">0 (Sem revisão)</strong></label>
    <input id="rev-slider" type="range" min="0" max="3" step="1" value="0" />
  </div>

  <div class="bars-grid">
    <div class="bar-col">
      <div class="bar-track"><div id="b-day1" class="bar-fill" style="height: 85%"></div></div>
      <span>Dia 1</span>
    </div>
    <div class="bar-col">
      <div class="bar-track"><div id="b-day7" class="bar-fill" style="height: 32%"></div></div>
      <span>Dia 7</span>
    </div>
    <div class="bar-col">
      <div class="bar-track"><div id="b-day30" class="bar-fill" style="height: 15%"></div></div>
      <span>Dia 30</span>
    </div>
  </div>

  <p id="sim-insight" class="sim-insight">
    Sem revisão, em 30 dias retemos apenas ~15% do que estudamos! Arraste até 3 revisões para ver o efeito do FSRS.
  </p>

  <button id="finish-sim" disabled class="sim-btn">Arraste até 3 revisões para desbloquear 🔒</button>
</div>`,
      css: `.mem-sim {
  font-family: 'Inter', system-ui, sans-serif;
  background: linear-gradient(145deg, #faf5ff, #ffffff);
  border: 2px solid #e9d5ff;
  border-radius: 20px;
  padding: 20px;
  text-align: center;
}
.sim-chip {
  background: #f3e8ff;
  color: #7e22ce;
  font-size: 11px;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 999px;
}
.mem-sim h3 { font-size: 16px; color: #1e293b; margin: 10px 0 14px; }
.slider-row { margin-bottom: 16px; }
.slider-row input { width: 85%; margin-top: 8px; accent-color: #7c3aed; cursor: pointer; }
.bars-grid {
  display: flex;
  justify-content: space-around;
  align-items: flex-end;
  height: 120px;
  background: #f8fafc;
  border-radius: 14px;
  padding: 14px;
  border: 1px solid #e2e8f0;
}
.bar-col { display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; color: #475569; }
.bar-track {
  width: 44px;
  height: 85px;
  background: #e2e8f0;
  border-radius: 10px;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}
.bar-fill {
  width: 100%;
  background: linear-gradient(180deg, #8b5cf6, #6d28d9);
  transition: height 0.35s ease;
  border-radius: 10px 10px 0 0;
}
.sim-insight { font-size: 13.5px; color: #475569; margin: 12px 0; min-height: 38px; }
.sim-btn {
  width: 100%;
  padding: 12px;
  border-radius: 12px;
  border: none;
  background: #94a3b8;
  color: white;
  font-weight: 800;
  cursor: not-allowed;
  transition: background 0.2s;
}
.sim-btn.ready { background: #7c3aed; cursor: pointer; }`,
      js: `const slider = document.getElementById('rev-slider');
const revVal = document.getElementById('rev-val');
const d1 = document.getElementById('b-day1');
const d7 = document.getElementById('b-day7');
const d30 = document.getElementById('b-day30');
const insight = document.getElementById('sim-insight');
const btn = document.getElementById('finish-sim');

const presets = [
  { label: '0 (Sem revisão)', h: [85, 32, 15], text: 'Sem revisão, esquecemos ~85% em um mês (Curva de Ebbinghaus).' },
  { label: '1ª Revisão (após 1 dia)', h: [96, 68, 42], text: 'Com 1 revisão no dia seguinte, a estabilidade da memória já dobra!' },
  { label: '2ª Revisão (após 4 dias)', h: [98, 89, 74], text: 'Na 2ª revisão espaçada, o cérebro entende que a informação é importante.' },
  { label: '3ª Revisão FSRS (após 12 dias)', h: [99, 95, 92], text: '✨ Mais de 92% de retenção em 30 dias estudando poucos segundos!' }
];

slider.addEventListener('input', () => {
  const v = Number(slider.value);
  const p = presets[v];
  revVal.textContent = p.label;
  d1.style.height = p.h[0] + '%';
  d7.style.height = p.h[1] + '%';
  d30.style.height = p.h[2] + '%';
  insight.textContent = p.text;
  if (v === 3) {
    btn.disabled = false;
    btn.className = 'sim-btn ready';
    btn.textContent = 'Entendi o poder da Repetição Espaçada! Concluir 🚀';
  }
});

btn.addEventListener('click', () => {
  if (window.Farolingo) {
    window.Farolingo.complete({
      correct: true,
      accuracy: 1,
      details: 'Simulou as 3 revisões espaçadas na curva de retenção!'
    });
  }
});`,
    },
  ];

  Object.assign(AG, { INTERACTIVE_HTML_TEMPLATES });
})((window.AG = window.AG || {}));
