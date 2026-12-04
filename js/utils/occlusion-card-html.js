(function (AG) {
  'use strict';

  function buildInteractiveOcclusionCardHtml({ imageUrl, boxes, targetIndex, mode, baseTitle }) {
    const targetBox = boxes[targetIndex];
    const visibleMasks = mode === 'hide_all_guess_one' ? boxes : [targetBox];
    const labeledBoxes = boxes.filter((b) => b.label && b.label.trim().length > 0);
    const hasQuizOptions = targetBox.label?.trim() && labeledBoxes.length >= 2;

    const distractors = labeledBoxes
      .filter((_, i) => i !== targetIndex && labeledBoxes[i].label !== targetBox.label)
      .map((b) => b.label.trim())
      .slice(0, 3);

    const options = hasQuizOptions
      ? Array.from(new Set([targetBox.label.trim(), ...distractors]))
      : [];

    const masksHtml = visibleMasks
      .map((b) => {
        const isTarget = b.id === targetBox.id;
        return `<div
        class="occ-mask ${isTarget ? 'occ-target' : 'occ-other'}"
        data-target="${isTarget ? '1' : '0'}"
        style="left:${b.x.toFixed(2)}%;top:${b.y.toFixed(2)}%;width:${b.w.toFixed(2)}%;height:${b.h.toFixed(2)}%;"
      >${isTarget ? '?' : ''}</div>`;
      })
      .join('\n');

    const controlsHtml =
      options.length >= 2
        ? `<div class="occ-controls">
          <div class="occ-prompt">Qual rótulo está escondido na caixa vermelha <strong>[ ? ]</strong>?</div>
          <div class="occ-btns">
            ${options
              .map(
                (opt) =>
                  `<button type="button" class="occ-opt" data-opt="${opt.replace(/"/g, '&quot;')}" data-correct="${
                    opt === targetBox.label.trim() ? 'true' : 'false'
                  }">${opt}</button>`,
              )
              .join('')}
          </div>
        </div>`
        : `<div class="occ-controls">
          <button type="button" id="occ-reveal-btn" class="occ-reveal">👁️ Pensou na resposta? Clique para revelar a área [ ? ]</button>
          <div id="occ-grade-row" style="display:none" class="occ-btns">
            ${
              targetBox.label?.trim()
                ? `<div class="occ-ans-banner">Resposta: <strong>${targetBox.label.trim()}</strong></div>`
                : ''
            }
            <button type="button" id="occ-wrong" class="occ-wrong-btn">❌ Errei · Rever logo</button>
            <button type="button" id="occ-right" class="occ-right-btn">✅ Acertei de primeira!</button>
          </div>
        </div>`;

    const html_content = `<div class="occ-stage-wrap">
  <div class="occ-img-container">
    <img src="${imageUrl}" alt="${baseTitle}" class="occ-img" />
    ${masksHtml}
  </div>
  ${controlsHtml}
</div>`;

    const css_content = `.occ-stage-wrap { font-family: sans-serif; text-align: center; padding: 8px; }
.occ-img-container { position: relative; display: inline-block; max-width: 100%; border-radius: 14px; overflow: hidden; border: 2px solid #e2e8f0; }
.occ-img { display: block; max-width: 100%; max-height: 330px; width: auto; height: auto; }
.occ-mask { position: absolute; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 14px; border-radius: 6px; transition: opacity 0.25s ease, transform 0.2s ease; user-select: none; }
.occ-other { background: #fef08a; border: 2px solid #ca8a04; color: #854d0e; }
.occ-target { background: #ef4444; border: 2px solid #991b1b; color: #ffffff; box-shadow: 0 0 0 4px rgba(239,68,68,0.32); cursor: pointer; }
.occ-controls { margin-top: 12px; }
.occ-prompt { font-size: 13px; font-weight: 800; color: #1e293b; margin-bottom: 8px; }
.occ-btns { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; }
.occ-opt { padding: 9px 14px; border-radius: 10px; border: 2px solid #6366f1; background: #fff; color: #1e1b4b; font-weight: 700; font-size: 13px; cursor: pointer; }
.occ-reveal { padding: 11px 18px; border-radius: 12px; background: #4f46e5; color: #fff; font-weight: 800; font-size: 13px; border: 0; cursor: pointer; }
.occ-ans-banner { width: 100%; font-size: 14px; color: #065f46; margin-bottom: 4px; }
.occ-wrong-btn { padding: 9px 14px; border-radius: 10px; background: #fee2e2; color: #991b1b; border: 2px solid #fca5a5; font-weight: 800; cursor: pointer; }
.occ-right-btn { padding: 9px 14px; border-radius: 10px; background: #16a34a; color: #fff; border: 2px solid #15803d; font-weight: 800; cursor: pointer; }`;

    const js_content = `
    const targetMask = document.querySelector('.occ-target');
    const revealBtn = document.getElementById('occ-reveal-btn');
    const gradeRow = document.getElementById('occ-grade-row');
    function revealTarget() {
      if (targetMask) targetMask.style.opacity = '0.08';
      if (revealBtn) revealBtn.style.display = 'none';
      if (gradeRow) gradeRow.style.display = 'flex';
    }
    if (revealBtn) revealBtn.addEventListener('click', revealTarget);
    if (targetMask) targetMask.addEventListener('click', revealTarget);
    document.querySelectorAll('.occ-opt[data-correct="true"]').forEach(function(b) {
      b.addEventListener('click', function() { if (targetMask) targetMask.style.opacity = '0'; });
    });
    const wBtn = document.getElementById('occ-wrong');
    const rBtn = document.getElementById('occ-right');
    if (wBtn) wBtn.addEventListener('click', function() { window.Farolingo.complete({ correct: false, accuracy: 0.3, manualRating: 1 }); });
    if (rBtn) rBtn.addEventListener('click', function() { window.Farolingo.complete({ correct: true, accuracy: 1, manualRating: 3 }); });
  `;

    const labelText = targetBox.label?.trim() || `Região #${targetIndex + 1}`;
    return {
      title: `🖼️ ${baseTitle} — Item #${targetIndex + 1}`,
      front: `Identifique o rótulo oculto na caixa vermelha [ ? ] (${targetIndex + 1} de ${boxes.length}):`,
      back: labelText,
      explanation: `Oclusão de Imagem em "${baseTitle}": o ponto #${targetIndex + 1} corresponde a "${labelText}".`,
      hint: targetBox.label?.trim()
        ? `Começa com "${targetBox.label.trim().slice(0, 3)}..."`
        : 'Observe a seta ou estrutura apontada pela caixa vermelha!',
      html_content,
      css_content,
      js_content,
      tags: ['oclusao-imagem', 'visual'],
    };
  }

  Object.assign(AG, { buildInteractiveOcclusionCardHtml });
})((window.AG = window.AG || {}));
