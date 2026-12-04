(function (AG) {
  'use strict';

  const PRESET_LOCAL_EXAMPLES = [
    {
      label: '💻 Comandos Git Essenciais',
      title: 'Git & Controle de Versão na Prática',
      icon: '💻',
      color: '#0ea5e9',
      text: `git init: Inicializa um novo repositório Git vazio na pasta atual
git clone: Baixa uma cópia completa de um repositório remoto para sua máquina
git status: Mostra quais arquivos foram modificados ou estão prontos para commit
git commit -m: Salva um retrato permanente das alterações preparadas com uma mensagem descritiva
git branch: Lista, cria ou gerencia ramificações independentes de desenvolvimento`,
    },
    {
      label: '⚖️ Direito Constitucional',
      title: 'Direitos Fundamentais (Art. 5º CF)',
      icon: '⚖️',
      color: '#8b5cf6',
      text: `Habeas Corpus: Remédio constitucional que protege a liberdade de locomoção contra ilegalidade ou abuso de poder
Mandado de Segurança: Protege direito líquido e certo não amparado por habeas corpus ou habeas data
Habeas Data: Assegura o conhecimento ou retificação de informações pessoais constantes em bancos de dados públicos
Ação Popular: Permite a qualquer cidadão anular ato lesivo ao patrimônio público ou à moralidade administrativa`,
    },
  ];

  const SAMPLE_SYNAPSE_SVG = `<svg viewBox="0 0 460 155" xmlns="http://www.w3.org/2000/svg">
  <rect width="460" height="155" rx="16" fill="#eef2ff"/>
  <rect x="18" y="34" width="132" height="86" rx="14" fill="#4f46e5"/>
  <text x="84" y="68" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">1. Potencial de Ação</text>
  <text x="84" y="90" fill="#c7d2fe" font-family="sans-serif" font-size="11" text-anchor="middle">Entrada de Na+ (+30mV)</text>
  <path d="M156 77 L186 77" stroke="#6366f1" stroke-width="4" stroke-linecap="round"/>
  <rect x="192" y="34" width="124" height="86" rx="14" fill="#7c3aed"/>
  <text x="254" y="68" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">2. Influxo de Ca2+</text>
  <text x="254" y="90" fill="#ddd6fe" font-family="sans-serif" font-size="11" text-anchor="middle">Fusão das Vesículas</text>
  <path d="M322 77 L348 77" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
  <rect x="354" y="34" width="88" height="86" rx="14" fill="#059669"/>
  <text x="398" y="68" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">3. Sinapse</text>
  <text x="398" y="90" fill="#d1fae5" font-family="sans-serif" font-size="10" text-anchor="middle">Receptor Pós</text>
</svg>`;

  const SAMPLE_AI_JSON_RESPONSE = JSON.stringify(
    {
      format: 'farolingo-pack-v1',
      deck: {
        title: '🧠 Neurofisiologia Completa: Mapa Mental, Imagem & Código',
        description:
          'Exemplo demonstrando como a IA escolhe entre Opções Duolingo + Diagrama SVG, Mapa Mental Interativo e Bloco de Código/Fórmula cobrindo 100% das anotações!',
        category: 'Fisiologia & Neurociência',
        icon: '🧠',
        color: '#7c3aed',
      },
      coverage_summary: [
        '1. Despolarização neuronal rápida (abertura de canais de Na+ voltagem-dependentes)',
        '2. Papel do Cálcio (Ca2+) na exocitose de vesículas na fenda sináptica (com Diagrama Visual SVG)',
        '3. Esquema de Mapa Mental Interativo: Divisões e Fases da Transmissão Sináptica',
        '4. Fórmula de Equilíbrio de Nernst & Simulação em Código Interativo',
      ],
      cards: [
        {
          card_type: 'guided_concept',
          title: 'Influxo de Cálcio (Ca2+) e Exocitose Sináptica',
          front:
            'Observando o esquema visual da sinapse química, qual íon entra no botão pré-sináptico para disparar a fusão das vesículas de neurotransmissores?',
          back: 'Íon Cálcio (Ca2+)',
          image_svg: SAMPLE_SYNAPSE_SVG,
          image_caption:
            'Fluxo sequencial: Despolarização (Na+) → Entrada de Ca2+ → Exocitose na fenda',
          match_left: 'Exocitose sináptica',
          match_right: 'Disparada pela entrada de Cálcio (Ca2+)',
          explanation:
            'Quando o potencial de ação chega ao terminal axonal, canais de Ca2+ dependentes de voltagem se abrem. O Ca2+ ativa o complexo SNARE/sinaptotagmina, fundindo as vesículas à membrana!',
          mnemonic:
            'CÁLCIO = "CAminhão de entrega" que empurra os neurotransmissores para a fenda!',
          hint: 'É o íon bivalente representado na etapa 2 do esquema acima.',
          cloze_sentence:
            'A entrada de {{c1::Cálcio (Ca2+)}} no terminal pré-sináptico promove a exocitose das vesículas.',
          cloze_target: 'Cálcio (Ca2+)',
          distractors: [
            'Saída passiva de Cloreto (Cl-) hiperpolarizante',
            'Bomba de prótons mitocondrial (H+)',
            'Magnésio extracelular bloqueador de NMDA',
          ],
          word_bank: {
            correctBlocks: ['Íon', 'Cálcio', '(Ca2+)'],
            distractorBlocks: ['Potássio', 'Cloro', 'Saída'],
          },
          tags: ['neurofisiologia', 'sinapse', 'com-imagem'],
        },
        {
          card_type: 'html_interactive',
          visual_format: 'mindmap',
          title: '🗺️ Mapa Mental Interativo: Fases do Potencial de Ação',
          front:
            'Analise o Mapa Mental abaixo e toque na opção que preenche corretamente o Ramo 3 destacado em amarelo:',
          back: 'Repolarização (Abertura de canais de K+ e saída de K+)',
          explanation:
            'Este Mapa Mental organiza toda a sequência elétrica neuronal: Repouso (-70mV) → Despolarização (Na+ entra) → Repolarização (K+ sai) → Hiperpolarização.',
          hint: 'Após o Na+ deixar a célula positiva (+30mV), qual íon positivo precisa SAIR para restaurar a negatividade?',
          html_content: `<div class="mm-box">
  <div class="mm-center">⚡ Mapa Mental: Potencial de Ação</div>
  <div class="mm-tree">
    <div class="mm-branch">
      <span class="mm-step">Ramo 1 · Repouso</span>
      <strong>-70mV (Bomba Na+/K+)</strong>
    </div>
    <div class="mm-branch">
      <span class="mm-step">Ramo 2 · Despolarização</span>
      <strong>Entrada rápida de Na+ (+30mV)</strong>
    </div>
    <div class="mm-branch mm-unknown">
      <span class="mm-step">Ramo 3 · [ ? COMPLETE O ESQUEMA ]</span>
      <strong>Qual evento devolve a negatividade?</strong>
    </div>
  </div>
  <div class="mm-choices">
    <button data-correct="false">Entrada maciça de Sódio (Na+)</button>
    <button data-correct="true">Repolarização: Saída de Potássio (K+)</button>
    <button data-correct="false">Destruição da Bainha de Mielina</button>
  </div>
</div>`,
          css_content: `.mm-box { padding: 18px; border-radius: 18px; background: linear-gradient(135deg, #f8fafc, #eef2ff); text-align: center; font-family: sans-serif; }
.mm-center { display: inline-block; padding: 10px 22px; border-radius: 999px; background: #4f46e5; color: #fff; font-weight: 800; font-size: 15px; box-shadow: 0 4px 12px rgba(79,70,229,0.25); margin-bottom: 16px; }
.mm-tree { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin-bottom: 16px; }
.mm-branch { background: #fff; border: 2px solid #cbd5e1; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: #1e293b; }
.mm-step { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #6366f1; }
.mm-unknown { border-color: #f59e0b; background: #fffbeb; color: #92400e; }
.mm-unknown .mm-step { color: #d97706; }
.mm-choices { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.mm-choices button { padding: 10px 14px; border-radius: 12px; border: 2px solid #6366f1; background: #fff; color: #1e1b4b; font-weight: 700; font-size: 13px; cursor: pointer; transition: 0.15s; }
.mm-choices button:hover { background: #e0e7ff; }`,
          js_content: '',
          tags: ['mapa-mental', 'potencial-de-acao', 'html-interativo'],
        },
        {
          card_type: 'html_interactive',
          visual_format: 'code_or_formula',
          title: '💻 Lógica & Código: Classificador do Estado da Membrana',
          front:
            'Analise a função Python que modela o limiar de disparo neuronal (-55mV) e clique na saída retornada para `voltagem = -48`:',
          back: '"Dispara Potencial de Ação (Lei do Tudo ou Nada)"',
          explanation:
            'Qualquer estímulo que atinja ou ultrapasse -55mV (ex: -48mV é menos negativo, logo maior que -55mV!) dispara o potencial de ação completo pela Lei do Tudo ou Nada.',
          hint: 'Atenção aos números negativos: -48 é MAIOR que -55!',
          html_content: `<div class="code-card">
  <pre><code>def estado_neuronio(voltagem_mv):
    LIMIAR = -55
    if voltagem_mv >= LIMIAR:
        return "Dispara Potencial de Ação"
    return "Estímulo Sublimiar (Não dispara)"

print(estado_neuronio(-48))</code></pre>
  <p class="code-q">Qual será a saída impressa por <code>estado_neuronio(-48)</code>?</p>
  <div class="code-opts">
    <button data-correct="true">"Dispara Potencial de Ação" (-48 &gt;= -55)</button>
    <button data-correct="false">"Estímulo Sublimiar" (pegadinha de sinal negativo)</button>
    <button data-correct="false">Erro de Sintaxe no Python</button>
  </div>
</div>`,
          css_content: `.code-card { background: #0f172a; color: #e2e8f0; padding: 18px; border-radius: 16px; font-family: sans-serif; }
.code-card pre { background: #020617; padding: 14px; border-radius: 12px; overflow-x: auto; font-family: monospace; font-size: 13px; color: #38bdf8; border: 1px solid #1e293b; margin: 0 0 12px 0; }
.code-q { font-size: 13px; font-weight: 700; margin-bottom: 10px; color: #f8fafc; }
.code-opts { display: flex; flex-wrap: wrap; gap: 8px; }
.code-opts button { padding: 10px 14px; border-radius: 10px; border: 1px solid #38bdf8; background: #1e293b; color: #f0f9ff; font-weight: 700; font-size: 12px; cursor: pointer; }
.code-opts button:hover { background: #0284c7; }`,
          js_content: '',
          tags: ['codigo-formula', 'lei-tudo-ou-nada'],
        },
      ],
    },
    null,
    2,
  );

  const SAMPLE_MULTIDISCIPLINARY_PACK = JSON.stringify(
    {
      format: 'farolingo-pack-v1',
      deck: {
        title:
          '🌍 Showcase Multidisciplinar: Humanas (Mapa Lacuna), Biologia Corporal, Química 3D & Exatas Dinâmico',
        description:
          'Demonstração integrada: Mapa Mental com Lacunas + Ilustração Histórica em Humanas, Esquema Corporal em Biologia, Cadeia Carbônica 3D em Química e Questão Prática com Valores Dinâmicos em Exatas!',
        category: 'Multidisciplinar',
        icon: '🌍',
        color: '#4f46e5',
      },
      coverage_summary: [
        '1. Humanas (História): Crise do Antigo Regime e Revolução Francesa (1789) com Pirâmide Estamental SVG + Mapa Mental com Lacunas',
        '2. Biologia (Fisiologia Corporal): Circulação Humana e Hematose Pulmonar com Esquema Corporal Anatômico SVG',
        '3. Química Orgânica 3D: Isomeria Óptica e Carbono Quiral (C*) no Butan-2-ol com Cadeia Carbônica 3D Interativa',
        '4. Exatas (Matemática): Soma e Produto em Equação do 2º Grau com Variantes Numéricas Dinâmicas',
      ],
      cards: [
        {
          card_type: 'guided_concept',
          best_mode: 'mindmap_cloze',
          title: '🏛️ Revolução Francesa (1789): Eixos do Antigo Regime',
          front:
            'Quais foram a causa estrutural fiscal, a base filosófica e o estopim político da Revolução Francesa de 1789?',
          back: '• Causa fiscal: Terceiro Estado sustentava impostos enquanto Clero e Nobreza tinham privilégios<br>• Base intelectual: Iluminismo (crítica ao absolutismo)<br>• Estopim: Queda da Bastilha e Declaração dos Direitos do Homem e do Cidadão',
          image_svg: `<svg viewBox="0 0 460 175" xmlns="http://www.w3.org/2000/svg"><rect width="460" height="175" rx="16" fill="#fffbeb"/><polygon points="230,18 115,155 345,155" fill="#fde68a" stroke="#b45309" stroke-width="3"/><line x1="192" y1="64" x2="268" y2="64" stroke="#b45309" stroke-width="2.5"/><line x1="154" y1="110" x2="306" y2="110" stroke="#b45309" stroke-width="2.5"/><text x="230" y="52" font-family="sans-serif" font-size="11" font-weight="bold" fill="#78350f" text-anchor="middle">1º Clero (Isento)</text><text x="230" y="92" font-family="sans-serif" font-size="11" font-weight="bold" fill="#92400e" text-anchor="middle">2º Nobreza (Isenta)</text><text x="230" y="140" font-family="sans-serif" font-size="12" font-weight="bold" fill="#991b1b" text-anchor="middle">3º Estado: Burguesia + Camponeses (98% · Pagam impostos)</text></svg>`,
          image_caption: 'Pirâmide Social do Antigo Regime Francês (1789)',
          mindmap: {
            root: 'Revolução Francesa (1789)',
            branches: [
              {
                relation: 'Desigualdade Social',
                label: '{{c1::Terceiro Estado}} arcava sozinho com os impostos',
                subnodes: ['1º (Clero) e 2º (Nobreza) mantinham privilégios feudais'],
              },
              {
                relation: 'Ideias-Chave',
                label: '{{c2::Iluminismo}} (Montesquieu, Rousseau, Voltaire)',
                subnodes: ['Defesa da divisão dos poderes e igualdade jurídica'],
              },
              {
                relation: 'Marco de Ruptura',
                label: 'Queda da Bastilha + {{c3::Declaração dos Direitos}} (1789)',
                subnodes: ['Fim do absolutismo de Luís XVI'],
              },
            ],
          },
          explanation:
            'A crise financeira francesa somada à isenção tributária do 1º e 2º Estados levou a burguesia e populares (3º Estado) a romperem com o absolutismo sob inspiração iluminista.',
          hint: 'Quem compunha 98% da população francesa e quais ideias criticavam o rei absoluto?',
          distractors: [
            'Mercantilismo Metalista Ibérico',
            'Primeiro Estado (Alto Clero)',
            'Tratado de Methuen (Panos e Vinhos)',
          ],
          tags: ['humanas', 'historia', 'modo-mapa-lacuna', 'com-imagem'],
        },
        {
          card_type: 'guided_concept',
          best_mode: 'quiz',
          title: '🫀 Fisiologia Corporal: Lado Esquerdo vs Direito do Coração',
          front:
            'No esquema corporal cardiovascular humano, qual metade do coração bombeia exclusivamente sangue arterial rico em $O_2$ para todo o corpo?',
          back: 'Lado esquerdo (Átrio Esquerdo recebe das veias pulmonares e Ventrículo Esquerdo ejeta na artéria aorta)',
          image_svg: `<svg viewBox="0 0 460 175" xmlns="http://www.w3.org/2000/svg"><rect width="460" height="175" rx="16" fill="#fff1f2"/><rect x="35" y="28" width="168" height="118" rx="18" fill="#dbeafe" stroke="#1d4ed8" stroke-width="3"/><text x="119" y="62" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1e3a8a" text-anchor="middle">Lado Direito (Azul)</text><text x="119" y="88" font-family="sans-serif" font-size="11" fill="#1e40af" text-anchor="middle">Sangue Venoso (rico em CO₂)</text><text x="119" y="114" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1d4ed8" text-anchor="middle">→ Vai aos Pulmões</text><path d="M208 87 L248 87" stroke="#be123c" stroke-width="4"/><rect x="255" y="28" width="170" height="118" rx="18" fill="#fee2e2" stroke="#b91c1c" stroke-width="3"/><text x="340" y="62" font-family="sans-serif" font-size="13" font-weight="bold" fill="#7f1d1d" text-anchor="middle">Lado Esquerdo (Vermelho)</text><text x="340" y="88" font-family="sans-serif" font-size="11" fill="#991b1b" text-anchor="middle">Sangue Arterial (rico em O₂)</text><text x="340" y="114" font-family="sans-serif" font-size="11" font-weight="bold" fill="#b91c1c" text-anchor="middle">→ Artéria Aorta (Corpo)</text></svg>`,
          image_caption:
            'Esquema Corporal: Separação completa entre sangue venoso (direito) e arterial (esquerdo)',
          explanation:
            'Nos mamíferos a circulação é dupla e completa: o lado direito envia sangue venoso ($CO_2$) aos pulmões, enquanto o lado esquerdo recebe sangue oxigenado ($O_2$) e o impulsiona pela aorta.',
          hint: 'Observe a câmara vermelha de parede muscular mais espessa que ejeta para a Aorta.',
          distractors: [
            'Lado direito (Átrio Direito e Ventrículo Direito rumo à aorta)',
            'Mistura parcial de sangue arterial e venoso no ventrículo único',
            'Átrio direito recebendo sangue oxigenado diretamente dos pulmões',
          ],
          tags: ['biologia', 'fisiologia-humana', 'com-imagem'],
        },
        {
          card_type: 'guided_concept',
          best_mode: 'quiz',
          title: '🧪 Química 3D: Carbono Quiral ($C^*$) no Butan-2-ol',
          front:
            'Gire a cadeia carbônica 3D do **Butan-2-ol** abaixo: por que o carbono **C2* (em dourado)** confere atividade óptica à molécula?',
          back: 'Porque é um carbono assimétrico ($sp^3$) ligado a 4 ligantes diferentes: $-H$, $-OH$, $-CH_3$ e $-CH_2CH_3$',
          molecule_3d: {
            preset: 'butan-2-ol-quiral',
            name: 'Butan-2-ol (Carbono Quiral C2*)',
            formula: 'C₄H₁₀O',
            geometry_note:
              'Carbono C2* tetraédrico (109,5°) sem plano de simetria → par de enantiômeros (dextrogiro e levogiro)',
          },
          explanation:
            'Para ter isomeria óptica por carbono quiral ($C^*$), o carbono deve ser saturado ($sp^3$) e possuir 4 grupos ligantes estritamente distintos entre si, gerando imagem especular não sobreponível.',
          hint: 'Conte os 4 grupos presos à esfera dourada C2* no modelo 3D!',
          distractors: [
            'Porque possui ligação dupla rígida C=C gerando isômeros cis e trans',
            'Porque todos os 4 carbonos formam um anel aromático planar de 120°',
            'Porque o grupo -OH está preso ao carbono primário da extremidade C1',
          ],
          tags: ['quimica', 'quimica-3d', 'isomeria-optica'],
        },
        {
          card_type: 'guided_concept',
          is_question: true,
          best_mode: 'flashcard',
          title: 'Questão Prática: Raízes por Soma e Produto',
          front: 'Determine mentalmente as raízes reais da equação $x^2 - 5x + 6 = 0$.',
          back: '$x_1 = 2$ e $x_2 = 3$<br>1) Soma $S = -b/a = 5$<br>2) Produto $P = c/a = 6$<br>3) Dois números que somam $5$ e multiplicam $6$: $2$ e $3$.',
          variants: [
            {
              front: 'Determine mentalmente as raízes reais da equação $x^2 - 7x + 12 = 0$.',
              back: '$x_1 = 3$ e $x_2 = 4$<br>1) Soma $S = -b/a = 7$<br>2) Produto $P = c/a = 12$<br>3) Dois números que somam $7$ e multiplicam $12$: $3$ e $4$.',
              distractors: [
                '$x_1 = -3$ e $x_2 = -4$',
                '$x_1 = 2$ e $x_2 = 6$',
                '$x_1 = 1$ e $x_2 = 12$',
              ],
            },
            {
              front: 'Determine mentalmente as raízes reais da equação $x^2 - 6x + 8 = 0$.',
              back: '$x_1 = 2$ e $x_2 = 4$<br>1) Soma $S = -b/a = 6$<br>2) Produto $P = c/a = 8$<br>3) Dois números que somam $6$ e multiplicam $8$: $2$ e $4$.',
              distractors: [
                '$x_1 = -2$ e $x_2 = -4$',
                '$x_1 = 1$ e $x_2 = 8$',
                '$x_1 = 3$ e $x_2 = 3$',
              ],
            },
          ],
          explanation:
            'Use Soma ($-b/a$) e Produto ($c/a$) para achar raízes inteiras em segundos — clique em "Outros valores" na sessão para treinar variações novas!',
          hint: 'Procure dois inteiros positivos cuja soma seja $-b$ e o produto seja $c$.',
          distractors: [
            '$x_1 = -2$ e $x_2 = -3$',
            '$x_1 = 1$ e $x_2 = 6$',
            '$x_1 = -1$ e $x_2 = 6$',
          ],
          tags: ['exatas', 'questao-pratica', 'modo-flashcard', 'valores-dinamicos'],
        },
      ],
    },
    null,
    2,
  );

  Object.assign(AG, {
    PRESET_LOCAL_EXAMPLES,
    SAMPLE_AI_JSON_RESPONSE,
    SAMPLE_MULTIDISCIPLINARY_PACK,
  });
})((window.AG = window.AG || {}));
