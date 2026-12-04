(function (AG) {
  'use strict';

  function buildNeuroscienceMasterPrompt({
    subjectName = '',
    subjectArea = 'auto',
    includeHtmlLabs = false,
    includeMindMaps = false,
    includeCodeAndFormulas = true,
    includeImagesAndDiagrams = false,
    exhaustiveness = 'total',
    extraMaterial = '',
  } = {}) {
    const topic = subjectName.trim() ? `Tema/Pasta: "${subjectName.trim()}"\n` : '';
    const scopeRule =
      exhaustiveness === 'total'
        ? `1. 100% DE COBERTURA ÚTIL, FOCO NO ESSENCIAL E VOLUME ENXUTO (referências flexíveis, sem seguir à risca: conteúdo curto ~3 a 8 cards | conteúdo médio ideal ~10 a 12 cards | teto ideal p/ não bater facilmente: 15 a 20 cards, podendo subir +5 a +10 cards ou mais APENAS se o conteúdo for muito extenso e realmente exigir):
   - CARDS PRÓPRIOS SÓ PARA O QUE PRECISA SABER DE COR: crie cards dedicados APENAS aos tópicos principais e decisivos (fórmulas, leis, relações-chave, conceitos-núcleo e pegadinhas reais).
   - SEM REPETIR O MESMO CONCEITO: nunca crie cards redundantes sobre ponto já coberto; use 1 card (ou no MÁXIMO 2 a 3 cards se separar base + aplicação prática) por conceito central.
   - ABSORÇÃO LATERAL DO SECUNDÁRIO/BANAL: NUNCA crie card exclusivo para conceitos óbvios; embuta-os lateralmente num card principal útil (ex.: aborde "corpo extenso vs. ponto material" junto no card de $\\Delta S / \\Delta t$ em travessias onde o tamanho do corpo soma no $\\Delta S$).
   - EXCLUSÃO DO IRRELEVANTE: descarte floreios ou trechos literalmente irrelevantes para memorizar (zero cards disso).`
        : `1. FOCO ESTRITO NO NÚCLEO DE MEMORIZAÇÃO (referência flexível: curto ~3 a 6 cards | médio ~8 a 12 cards): no máximo 1–2 cards por conceito central, absorvendo o secundário lateralmente e descartando qualquer gordura.`;

    const areaFocusBanner =
      subjectArea === 'humanas'
        ? `\nFOCO ESPECIAL ATIVO — HUMANAS (História, Geografia, Sociologia, Filosofia): priorize fortemente MAPAS MENTAIS DE LACUNAS (\`"best_mode": "mindmap_cloze"\`) e RECURSOS VISUAIS RICOS (mapas históricos/geográficos em SVG, linhas do tempo, pirâmides sociais e fotos reais Wikimedia Commons de figuras históricas, obras e lugares).`
        : subjectArea === 'biologia'
          ? `\nFOCO ESPECIAL ATIVO — BIOLOGIA & SAÚDE: priorize ESQUEMAS CORPORAIS, ANATÔMICOS, CELULARES E FISIOLÓGICOS detalhados em \`"image_svg"\` colorido (com setas/legendas claras) + MAPAS MENTAIS DE LACUNAS (\`"best_mode": "mindmap_cloze"\`) para ciclos e cascatas biológicas.`
          : subjectArea === 'quimica'
            ? `\nFOCO ESPECIAL ATIVO — QUÍMICA: sempre que houver cadeias carbônicas, funções orgânicas, isomeria (plana/cis-trans/quiral $C^*$), hibridização ou geometria molecular, gere REPRESENTAÇÃO ESPACIAL 3D INTERATIVA em \`"molecule_3d"\`, além de passo a passo em LaTeX nos cálculos.`
            : subjectArea === 'exatas'
              ? `\nFOCO ESPECIAL ATIVO — EXATAS (Matemática & Física): corte teoria prolixa, zero Cloze de fórmula, questões com valores inéditos + \`"variants"\` numéricas dinâmicas e desenvolvimento passo a passo em LaTeX.`
              : '';

    const extras = [];
    if (includeMindMaps || includeHtmlLabs) {
      extras.push(
        '- Se houver simulações extras, você também pode incluir card `"card_type":"html_interactive"` preenchendo `"html_content":"<div>...<button data-correct=\\"true\\">Certa</button><button data-correct=\\"false\\">Errada</button></div>"`.',
      );
    }
    if (includeImagesAndDiagrams) {
      extras.push(
        '- Reforce diagramas visuais claros em `"image_svg":"<svg viewBox=\'0 0 420 180\' xmlns=\'http://www.w3.org/2000/svg\'>...</svg>"` sempre que facilitar a memória visual.',
      );
    }
    if (includeCodeAndFormulas) {
      extras.push(
        '- LATEX OBRIGATÓRIO: envolva TODA fórmula E símbolo/subscrito/íon isolado em `$...$` usando barra dupla no JSON (ex: `"$\\\\Delta S = S_f - S_0$"`, `"$\\\\text{H}_2\\\\text{SO}_4$"`, `"$sp^3$"`). Em `word_bank.correctBlocks` mantenha cada `$...$` inteiro num só bloco, e em `cloze_sentence` deixe o `$...$` fora da lacuna quando testar teoria.',
      );
    }

    return `Gere flashcards JSON (\`farolingo-pack-v1\`) para o app Farolingo seguindo estas regras estritas:
${topic}${scopeRule}${areaFocusBanner}
2. QUESTÕES SEM SPOILER, VALORES DINÂMICOS (\`variants\`) E PASSO A PASSO EM LATEX:
   - Se o material tiver questões/exercícios, adapte para números fáceis e redondos de fazer de cabeça, enunciado direto e pegadinhas explicadas.
   - PROIBIDO DAR SPOILER DA QUESTÃO: NUNCA mostre um exemplo resolvido num card teórico e logo após crie um card de questão com os MESMOS valores cuja resposta já apareceu! Todo card de questão prática deve marcar \`"is_question": true\` e trazer **valores novos/diferentes**.
   - VALORES DINÂMICOS ANTI-DECOREBA (\`"variants"\`): em cards de questão de cálculo (\`"is_question": true\`), inclua em \`"variants"\` mais **2 variações equivalentes com números redondos diferentes** (cada uma com \`front\`, \`back\` com passo a passo em LaTeX e \`distractors\`), para o aluno nunca decorar o número do gabarito ao revisar!
   - DESENVOLVIMENTO COMPLETO EM LATEX: sempre que um card envolver questão ou exigir cálculo (na resposta ou na teoria), apresente em \`back\` a conclusão direta na 1ª linha seguida do **desenvolvimento completo passo a passo em LaTeX**, separado por \`<br>\` (ex.: \`"Entre as raízes<br>1) $f(2) = 2^2 - 5(2) + 4 = -2$<br>2) $a \\\\cdot f(2) = 1 \\\\cdot (-2) = -2 < 0 \\\\Rightarrow$ entre as raízes"\`).
3. ADAPTAÇÃO INTELIGENTE POR DISCIPLINA (EXATAS, HUMANAS, BIOLOGIA E QUÍMICA):
   - **EXATAS (Matemática/Física)**: evite excesso de teoria; NUNCA use \`cloze\` para ocultar fórmula! Para fórmula ou cálculo use \`"best_mode": "flashcard"\`. Use \`"best_mode": "cloze"\` em Exatas APENAS para interpretação teórica em palavras.
   - **HUMANAS (História, Geografia, Sociologia, Filosofia)**:
     • Use BASTANTE apoio visual: inclua \`"image_svg"\` ricos (mapas históricos/geográficos esquemáticos com regiões/rotas/fronteiras, linhas do tempo, pirâmides estamentais, matrizes comparativas de filósofos/sociólogos) OU \`"image_url"\` real da Wikimedia Commons (fotos de figuras históricas, monumentos, relevos e mapas históricos reais) com \`"image_caption"\` explicativo.
     • Use BASTANTE **Completar Mapa Mental (\`"best_mode": "mindmap_cloze"\`)**: preencha \`"mindmap"\` com nó central \`"root"\` e ramos \`"branches"\` contendo \`{{c1::informação que falta}}\` nos pontos-chave (causas, consequências, obras/conceitos de autores, características geopolíticas), funcionando como um Cloze visual de mapa mental!
   - **BIOLOGIA**: inclua em \`"image_svg"\` **esquemas corporais, órgãos, tecidos, organelas e ciclos biológicos** bem desenhados e coloridos (com setas/rótulos claros, ou \`"image_url"\` anatômica da Wikimedia Commons) e use \`"best_mode": "mindmap_cloze"\` para sistemas fisiológicos e cascatas hormonais/ecológicas.
   - **QUÍMICA**: sempre que abordar **cadeias carbônicas, funções orgânicas, isomeria (plana, cis/trans, carbono quiral $C^*$), hibridização ($sp^3, sp^2, sp$) ou geometria molecular**, preencha \`"molecule_3d"\` com as coordenadas espaciais 3D dos átomos (\`C\`, \`H\`, \`O\`, \`N\`, \`Cl\`, \`Br\`, \`S\`) e ligações (\`[índiceA, índiceB, ordem 1|2|3]\`) para o aluno girar a molécula em 3D na tela!
4. CLAREZA COM CONTEXTO MÍNIMO E FORMATAÇÃO SEPARADA (SEM POLUIÇÃO COM \`;\` E SEM \`\\\\n\` LITERAL):
   - Mantenha **contexto mínimo completo** para leitura 100% clara e NUNCA amontoe itens com \`;\` na mesma linha — quebre linhas com \`<br>• \` (ou \`\\n\` simples no JSON, NUNCA \`\\\\n\` escapado duas vezes!).
${extras.join('\n')}

Responda APENAS com um único bloco \`\`\`json válido neste formato exato (use \`mindmap\`, \`molecule_3d\`, \`variants\` e \`image_svg\`/\`image_url\` nos cards onde fizerem sentido):
\`\`\`json
{
  "format": "farolingo-pack-v1",
  "deck": { "title": "Matéria::Assunto", "description": "Resumo curto", "category": "Matéria", "icon": "🧠", "color": "#6366f1" },
  "coverage_summary": ["Tópico principal 1 (+ conceito secundário absorvido)", "Mapa mental / 3D / Questão inédita"],
  "cards": [
    {
      "card_type": "guided_concept",
      "best_mode": "flashcard",
      "is_question": false,
      "title": "Termo curto",
      "front": "Pergunta clara com contexto mínimo?",
      "back": "Resposta clara e bem separada (use <br>• para casos ou <br>1)...<br>2)... para passo a passo em LaTeX)",
      "explanation": "Explicação simples em 1 frase (com pegadinha ou detalhe lateral).",
      "mnemonic": "Macete curto.",
      "hint": "Pista curta.",
      "image_svg": "",
      "image_url": "",
      "image_caption": "",
      "cloze_sentence": "Frase teórica clara com {{c1::conceito em palavras}} oculto.",
      "cloze_target": "conceito em palavras",
      "distractors": ["Erro plausível 1", "Erro plausível 2", "Erro plausível 3"],
      "word_bank": { "correctBlocks": ["Resposta", "curta", "clara"], "distractorBlocks": ["oposto", "nunca", "errado"] },
      "variants": [
        { "front": "Mesma questão com novos números fáceis?", "back": "Novo resultado<br>1) $...$<br>2) $...$", "distractors": ["Erro A", "Erro B", "Erro C"] }
      ],
      "mindmap": {
        "root": "Tema Central",
        "branches": [
          { "relation": "Causa", "label": "{{c1::Fator decisivo}}", "subnodes": ["Contexto chave"] },
          { "relation": "Consequência", "label": "{{c2::Desdobramento principal}}", "subnodes": ["Impacto histórico/social"] }
        ]
      },
      "molecule_3d": null,
      "tags": ["tag1"]
    }
  ]
}
\`\`\`
*(Exemplo de \`"molecule_3d"\` quando for Química: \`{"name":"But-2-eno (cis)","formula":"C4H8","geometry_note":"Ligação dupla C=C trigonal plana sp² (120°)","atoms":[{"el":"C","x":-1.9,"y":1.0,"z":0},{"el":"C","x":-0.67,"y":0,"z":0},{"el":"C","x":0.67,"y":0,"z":0},{"el":"C","x":1.9,"y":1.0,"z":0},{"el":"H","x":-1.2,"y":-0.95,"z":0},{"el":"H","x":1.2,"y":-0.95,"z":0}],"bonds":[[0,1,1],[1,2,2],[2,3,1],[1,4,1],[2,5,1]]}\`)*

CONTEÚDO PARA COBRIR 100% (RESUMINDO NO ESSENCIAL):
${extraMaterial.trim() ? extraMaterial.trim() : '[COLE SEU CONTEÚDO AQUI]'}`;
  }

  Object.assign(AG, { buildNeuroscienceMasterPrompt });
})((window.AG = window.AG || {}));
