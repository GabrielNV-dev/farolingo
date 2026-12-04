(function (AG) {
  'use strict';

  const { INTERACTIVE_HTML_TEMPLATES } = AG;

  const SEED_DECKS = [
    {
      slug: 'boas-vindas-ankiguia',
      title: '🧭 Unidade 1: Dominando o Aprendizado Guiado',
      description:
        'Comece por aqui! Entenda em 3 minutos como aprender qualquer matéria no piloto automático.',
      category: 'Guia Inicial',
      icon: '🧭',
      color: '#8b5cf6',
      unit_order: 1,
      cards: [
        {
          card_type: 'guided_concept',
          title: 'Repetição Espaçada (FSRS)',
          front:
            'Qual é o segredo do algoritmo FSRS usado no AnkiGuia para você nunca esquecer o que estudou?',
          back: 'Revisar cada conceito exatamente momentos antes de o cérebro esquecer',
          match_left: 'Algoritmo FSRS-5',
          match_right: 'Agenda revisões antes do esquecimento',
          explanation:
            'Em vez de reler apostilas inteiras (estudo passivo), o FSRS calcula a Estabilidade da sua memória em cada item e só mostra o que precisa de reforço hoje!',
          mnemonic:
            'Pense em regar uma planta: nem todo dia encharcando, nem deixando secar — exatamente quando a terra começa a secar!',
          hint: 'Envolve revisar no momento certo antes de esquecer.',
          cloze_sentence:
            'O FSRS agenda a revisão momentos antes de o cérebro {{c1::esquecer}} o conteúdo.',
          cloze_target: 'esquecer',
          distractors: [
            'Repetir todos os cartões do baralho todos os dias sem parar',
            'Decorar textos longos lendo 10 vezes seguidas na véspera',
            'Apagar os cartões difíceis para estudar apenas os fáceis',
          ],
          word_bank: {
            correctBlocks: [
              'Revisar',
              'cada conceito',
              'momentos antes',
              'de o cérebro',
              'esquecer',
            ],
            distractorBlocks: ['decorar', 'todo dia', 'apagar'],
          },
          tags: ['fundamentos', 'fsrs'],
        },
        {
          card_type: 'guided_concept',
          title: 'Recordação Ativa (Active Recall)',
          front:
            'Por que responder exercícios (como lacunas e blocos) fixa até 3x mais do que apenas reler um resumo?',
          back: 'Porque forçar o cérebro a buscar a resposta fortalece as conexões neurais',
          match_left: 'Recordação Ativa',
          match_right: 'Esforço de buscar a resposta fortalece neurônios',
          explanation:
            'Quando você tenta montar uma resposta, ordenar blocos ou clicar num diagrama HTML, seu cérebro sinaliza que aquela rota neural é essencial!',
          mnemonic: 'Ler é assistir alguém malhar; responder ativamente é você levantar o peso!',
          hint: 'Tem a ver com o esforço ativo de buscar na memória.',
          cloze_sentence:
            'A Recordação {{c1::Ativa}} fortalece muito mais as conexões neurais do que a releitura passiva.',
          cloze_target: 'Ativa',
          distractors: [
            'Porque textos coloridos com marca-texto substituem os exercícios',
            'Porque ler rápido em voz baixa desativa a curva de esquecimento',
            'Porque quanto menos você pensa na resposta, mais rápido decora',
          ],
          word_bank: {
            correctBlocks: ['Porque', 'buscar a resposta', 'fortalece', 'as conexões', 'neurais'],
            distractorBlocks: ['reler', 'enfraquece', 'passivo'],
          },
          tags: ['fundamentos', 'active-recall'],
        },
        {
          card_type: 'html_interactive',
          title: INTERACTIVE_HTML_TEMPLATES[3].title,
          front: 'Interaja com o Simulador da Curva de Esquecimento abaixo:',
          back: '3 revisões espaçadas elevam a retenção de 30 dias para mais de 90%',
          match_left: 'Curva de Ebbinghaus',
          match_right: 'Achatada com 3 revisões espaçadas',
          explanation: INTERACTIVE_HTML_TEMPLATES[3].description,
          mnemonic: 'Dia 1 -> Dia 4 -> Dia 12 = Memória blindada!',
          hint: 'Arraste o slider até 3 revisões.',
          cloze_sentence: 'Com revisões espaçadas, a retenção em 30 dias supera {{c1::90%}}.',
          cloze_target: '90%',
          distractors: [
            'Cai para zero no segundo dia',
            'Depende de estudar 6 horas seguidas',
            'Funciona apenas para matemática',
          ],
          word_bank: {
            correctBlocks: ['3 revisões', 'espaçadas', 'elevam', 'a retenção', 'acima de 90%'],
            distractorBlocks: ['reduzem', 'sem revisar'],
          },
          html_content: INTERACTIVE_HTML_TEMPLATES[3].html,
          css_content: INTERACTIVE_HTML_TEMPLATES[3].css,
          js_content: INTERACTIVE_HTML_TEMPLATES[3].js,
          tags: ['html-interativo', 'simulacao'],
        },
      ],
    },
    {
      slug: 'ingles-pratico-duolingo',
      title: '🇬🇧 Unidade 2: Inglês Real & Conversação',
      description:
        'Estruturas essenciais, phrasal verbs, pronúncia em áudio e construtor HTML interativo!',
      category: 'Idiomas',
      icon: '🇬🇧',
      color: '#2563eb',
      unit_order: 2,
      cards: [
        {
          card_type: 'guided_concept',
          title: 'Expressão: Looking forward to + ING',
          front: 'Como dizer "Estou ansioso para te conhecer" de forma natural em inglês?',
          back: 'I am looking forward to meeting you',
          match_left: 'Estou ansioso para te conhecer',
          match_right: 'I am looking forward to meeting you',
          explanation:
            'Pegadinha clássica! Em "look forward to", o "to" é uma preposição — por isso o verbo seguinte SEMPRE recebe -ING ("meeting", nunca "meet")!',
          mnemonic: 'Look forward TO + verbo com ING ("to meeting", "to seeing", "to working")!',
          hint: 'Começa com "I am looking forward to..." + verbo com -ing!',
          cloze_sentence: 'I am looking forward to {{c1::meeting}} you next week.',
          cloze_target: 'meeting',
          audio_lang: 'en-US',
          audio_text: 'I am looking forward to meeting you',
          distractors: [
            'I am anxious for know you',
            'I look forward to meet you yesterday',
            'I have forward for meeting with you',
          ],
          word_bank: {
            correctBlocks: ['I am', 'looking', 'forward', 'to', 'meeting', 'you'],
            distractorBlocks: ['meet', 'for', 'anxious'],
          },
          tags: ['ingles', 'conversacao'],
        },
        {
          card_type: 'guided_concept',
          title: 'Phrasal Verb: Figure out',
          front:
            'Qual expressão em inglês significa "descobrir / entender / resolver um problema"?',
          back: 'Figure out',
          match_left: 'Resolver / Entender um problema',
          match_right: 'Figure out',
          explanation:
            'Nativos usam "figure out" o tempo todo no trabalho e no dia a dia: "We need to figure out a solution" (Precisamos encontrar/entender uma solução).',
          mnemonic:
            'Imagine juntar as "figuras" de um quebra-cabeça até tudo ficar claro lá fora ("out")!',
          hint: 'Duas palavras: começa com "Figure...".',
          cloze_sentence: 'Don’t worry, we will {{c1::figure out}} how this works!',
          cloze_target: 'figure out',
          audio_lang: 'en-US',
          audio_text: 'We will figure out how this works.',
          distractors: ['Give up', 'Put off', 'Run out of'],
          word_bank: {
            correctBlocks: ['Figure', 'out'],
            distractorBlocks: ['Give', 'off', 'into'],
          },
          tags: ['ingles', 'phrasal-verbs'],
        },
        {
          card_type: 'guided_concept',
          title: 'Pedindo algo educadamente: Could I have...',
          front:
            'Como pedir um café de forma educada e natural em uma cafeteria nos EUA ou Reino Unido?',
          back: 'Could I have a coffee, please?',
          match_left: 'Pedir um café educadamente',
          match_right: 'Could I have a coffee, please?',
          explanation:
            'Evite traduzir ao pé da letra "I want a coffee" (soa ríspido). Usar "Could I have..." ou "Can I get..." soa super educado e natural!',
          mnemonic: '"Could I have..." = chave mágica universal para restaurantes, hotéis e lojas!',
          hint: 'Usa "Could I have..."',
          cloze_sentence: '{{c1::Could I have}} a cup of coffee, please?',
          cloze_target: 'Could I have',
          audio_lang: 'en-US',
          audio_text: 'Could I have a coffee, please?',
          distractors: [
            'Give for me one coffee now',
            'I am wanting one coffee please',
            'Make me take the coffee',
          ],
          word_bank: {
            correctBlocks: ['Could', 'I', 'have', 'a coffee,', 'please?'],
            distractorBlocks: ['wanting', 'give', 'for me'],
          },
          tags: ['ingles', 'viagem'],
        },
        {
          card_type: 'html_interactive',
          title: INTERACTIVE_HTML_TEMPLATES[2].title,
          front: 'Pratique o Present Perfect no Construtor HTML Interativo com áudio:',
          back: 'She has already visited London.',
          match_left: 'Ela já visitou Londres',
          match_right: 'She has already visited London',
          explanation: INTERACTIVE_HTML_TEMPLATES[2].description,
          mnemonic: 'She / He / It -> HAS + Particípio (-ed / 3ª coluna).',
          hint: 'Selecione "has" e "visited".',
          cloze_sentence: 'She {{c1::has}} already visited London.',
          cloze_target: 'has',
          distractors: ['She have visit London', 'She did visited London', 'She is visit London'],
          word_bank: {
            correctBlocks: ['She', 'has', 'already', 'visited', 'London.'],
            distractorBlocks: ['have', 'visit', 'did'],
          },
          html_content: INTERACTIVE_HTML_TEMPLATES[2].html,
          css_content: INTERACTIVE_HTML_TEMPLATES[2].css,
          js_content: INTERACTIVE_HTML_TEMPLATES[2].js,
          tags: ['ingles', 'html-interativo'],
        },
      ],
    },
    {
      slug: 'biologia-visual-interativa',
      title: '🧬 Unidade 3: Biologia Celular & Corpo Humano',
      description:
        'Estude citologia com laboratório SVG clicável em HTML/CSS, lacunas e combinação rápida.',
      category: 'Ciências & Vestibular',
      icon: '🧬',
      color: '#10b981',
      unit_order: 3,
      cards: [
        {
          card_type: 'html_interactive',
          title: INTERACTIVE_HTML_TEMPLATES[0].title,
          front: 'Identifique as 3 organelas clicando diretamente no diagrama celular interativo:',
          back: 'Mitocôndria (ATP), Núcleo (DNA) e Complexo de Golgi (Secreção)',
          match_left: 'Mitocôndria',
          match_right: 'Respiração celular e produção de ATP',
          explanation: INTERACTIVE_HTML_TEMPLATES[0].description,
          mnemonic: 'MI-tocôndria = MInha bateria de energia (ATP)!',
          hint: 'A laranja é a usina de ATP, a roxa guarda o DNA e a verde empacota proteínas.',
          cloze_sentence: 'A {{c1::mitocôndria}} atua como usina energética produzindo ATP.',
          cloze_target: 'mitocôndria',
          distractors: [
            'Lisossomo produz DNA e parede celular',
            'Ribossomo bombeia sangue arterial',
            'Centríolo realiza fotossíntese vegetal',
          ],
          word_bank: {
            correctBlocks: ['Mitocôndria', 'gera ATP,', 'Núcleo', 'guarda DNA'],
            distractorBlocks: ['clorofila', 'bombeia', 'ossos'],
          },
          html_content: INTERACTIVE_HTML_TEMPLATES[0].html,
          css_content: INTERACTIVE_HTML_TEMPLATES[0].css,
          js_content: INTERACTIVE_HTML_TEMPLATES[0].js,
          tags: ['biologia', 'html-interativo', 'citologia'],
        },
        {
          card_type: 'guided_concept',
          title: 'Ribossomos: Fábrica de Proteínas',
          front:
            'Qual é a função essencial dos Ribossomos tanto em células procarióticas quanto eucarióticas?',
          back: 'Realizar a síntese de proteínas a partir do RNA mensageiro',
          match_left: 'Ribossomos',
          match_right: 'Síntese de proteínas',
          explanation:
            'Os ribossomos estão presentes em TODOS os seres vivos celulares (bactérias, animais e plantas)! Eles leem a fita de RNAm e unem aminoácidos para formar proteínas.',
          mnemonic: 'RIBOssomo = construtor de tijolos (proteínas) para todo ser vivo!',
          hint: 'Eles constroem proteínas lendo o RNA.',
          cloze_sentence:
            'Os ribossomos são responsáveis pela {{c1::síntese de proteínas}} na célula.',
          cloze_target: 'síntese de proteínas',
          distractors: [
            'Armazenar água e sais minerais apenas em células vegetais',
            'Degradar organelas velhas por meio de enzimas ácidas',
            'Formar a bicamada lipídica externa do tecido ósseo',
          ],
          word_bank: {
            correctBlocks: ['Realizar', 'a síntese', 'de proteínas', 'a partir', 'do RNA'],
            distractorBlocks: ['lipídios', 'digerir', 'glicose'],
          },
          tags: ['biologia', 'citologia'],
        },
        {
          card_type: 'guided_concept',
          title: 'Lisossomos: Digestão Intracelular',
          front:
            'Qual organela atua como o "sistema digestivo e reciclador" dentro da célula animal?',
          back: 'Lisossomo',
          match_left: 'Digestão intracelular e autofagia',
          match_right: 'Lisossomo',
          explanation:
            'Em grego, "lise" significa quebra! Os lisossomos são bolsas cheias de enzimas digestivas que quebram partículas invasoras (heterofagia) e reciclam peças velhas (autofagia).',
          mnemonic: 'LISOssomo -> LISE = quebra / limpeza / digestão celular!',
          hint: 'Começa com "Liso..." (lise = quebra).',
          cloze_sentence:
            'O {{c1::lisossomo}} contém enzimas hidrolíticas para a digestão intracelular.',
          cloze_target: 'lisossomo',
          distractors: ['Peroxissomo fotossintético', 'Cloroplasto animal', 'Parede celulósica'],
          word_bank: {
            correctBlocks: ['Lisossomo'],
            distractorBlocks: ['Cloroplasto', 'Centríolo', 'Núcleo'],
          },
          tags: ['biologia', 'citologia'],
        },
      ],
    },
    {
      slug: 'dev-web-html-css',
      title: '💻 Unidade 4: HTML & CSS Interativo na Prática',
      description:
        'Aprenda desenvolvimento web praticando código real dentro dos próprios cartões de revisão!',
      category: 'Programação',
      icon: '💻',
      color: '#f59e0b',
      unit_order: 4,
      cards: [
        {
          card_type: 'html_interactive',
          title: INTERACTIVE_HTML_TEMPLATES[1].title,
          front: 'Use os seletores CSS no playground abaixo para posicionar os blocos nos alvos:',
          back: 'justify-content: space-between; e align-items: center;',
          match_left: 'Alinhar eixo principal com espaço entre itens',
          match_right: 'justify-content: space-between',
          explanation: INTERACTIVE_HTML_TEMPLATES[1].description,
          mnemonic: 'justify-content manda no eixo principal; align-items manda no eixo cruzado!',
          hint: 'Teste space-between + center.',
          cloze_sentence:
            'No Flexbox, {{c1::justify-content}} controla o alinhamento no eixo principal.',
          cloze_target: 'justify-content',
          distractors: ['align-tracks: middle', 'float: space-around', 'display: inline-center'],
          word_bank: {
            correctBlocks: ['justify-content:', 'space-between;', 'align-items:', 'center;'],
            distractorBlocks: ['float:', 'block;', 'none;'],
          },
          html_content: INTERACTIVE_HTML_TEMPLATES[1].html,
          css_content: INTERACTIVE_HTML_TEMPLATES[1].css,
          js_content: INTERACTIVE_HTML_TEMPLATES[1].js,
          tags: ['css', 'flexbox', 'html-interativo'],
        },
        {
          card_type: 'guided_concept',
          title: 'CSS Box Model: box-sizing: border-box',
          front: 'Para que serve a regra CSS `box-sizing: border-box` em um layout moderno?',
          back: 'Faz padding e borda serem incluídos dentro da largura total (width) do elemento',
          match_left: 'box-sizing: border-box',
          match_right: 'Inclui padding e border dentro do width definido',
          explanation:
            'Sem `border-box`, uma caixa de `width: 300px` + `padding: 20px` fica com 340px e quebra seu layout! Com `border-box`, ela continua tendo exatos 300px!',
          mnemonic: 'Border-box = a caixa respeita a borda máxima que você pediu!',
          hint: 'Evita que o padding aumente o tamanho externo do elemento.',
          cloze_sentence:
            'Com `box-sizing: {{c1::border-box}}`, o padding não estoura a largura definida.',
          cloze_target: 'border-box',
          distractors: [
            'Adiciona uma borda preta automática em todas as imagens da página',
            'Transforma todos os parágrafos em tabelas de 12 colunas',
            'Remove completamente a margem externa do navegador apenas no celular',
          ],
          word_bank: {
            correctBlocks: [
              'Inclui',
              'padding e borda',
              'dentro da',
              'largura total',
              'do elemento',
            ],
            distractorBlocks: ['duplica', 'apaga', 'fonte'],
          },
          tags: ['css', 'box-model'],
        },
        {
          card_type: 'guided_concept',
          title: 'HTML Semântico: <main>, <nav> e <article>',
          front:
            'Por que usar tags HTML semânticas (`<main>`, `<nav>`, `<article>`) em vez de apenas `<div>`?',
          back: 'Melhora a acessibilidade (leitores de tela), o SEO nos buscadores e a clareza do código',
          match_left: 'Tags HTML Semânticas',
          match_right: 'Acessibilidade, SEO e estrutura clara',
          explanation:
            'Uma `<div>` não diz nada sobre o que há dentro dela. Já `<nav>` avisa leitores de tela para deficientes visuais e robôs do Google que ali está o menu de navegação!',
          mnemonic: 'Semântica = dar SIGNIFICADO real para humanos, leitores de tela e Google!',
          hint: 'Pense em Acessibilidade + SEO + Organização.',
          cloze_sentence:
            'Tags HTML {{c1::semânticas}} melhoram a acessibilidade e o SEO da página.',
          cloze_target: 'semânticas',
          distractors: [
            'Faz o site rodar sem precisar de navegador web',
            'Deixa todas as fontes coloridas automaticamente sem CSS',
            'Bloqueia o uso de JavaScript em dispositivos móveis',
          ],
          word_bank: {
            correctBlocks: ['Melhora', 'a acessibilidade,', 'o SEO', 'e a clareza', 'do código'],
            distractorBlocks: ['bloqueia', 'imagens', 'lento'],
          },
          tags: ['html', 'semantica'],
        },
      ],
    },
  ];

  Object.assign(AG, { SEED_DECKS });
})((window.AG = window.AG || {}));
