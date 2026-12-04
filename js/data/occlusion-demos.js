(function (AG) {
  'use strict';

  // Diagrama SVG de exemplo pronto para testar Oclusão de Imagem em 1 clique!
  const DEMO_CELL_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" rx="24" fill="#f8fafc"/>
  <ellipse cx="320" cy="185" rx="220" ry="135" fill="#e0e7ff" stroke="#4f46e5" stroke-width="5"/>
  <circle cx="250" cy="175" r="56" fill="#c7d2fe" stroke="#4338ca" stroke-width="4"/>
  <circle cx="250" cy="175" r="20" fill="#4338ca"/>
  <ellipse cx="415" cy="145" rx="46" ry="24" fill="#fde68a" stroke="#d97706" stroke-width="3"/>
  <path d="M380 145 Q395 130 410 145 T445 145" fill="none" stroke="#b45309" stroke-width="3"/>
  <rect x="370" y="220" width="95" height="34" rx="12" fill="#bbf7d0" stroke="#15803d" stroke-width="3"/>
  <!-- Rótulos para tapar -->
  <rect x="30" y="34" width="150" height="34" rx="8" fill="#1e1b4b"/>
  <text x="105" y="56" fill="#fff" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle">Núcleo Celular</text>
  <line x1="180" y1="52" x2="225" y2="132" stroke="#1e1b4b" stroke-width="2.5"/>

  <rect x="448" y="36" width="162" height="34" rx="8" fill="#92400e"/>
  <text x="529" y="58" fill="#fff" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle">Mitocôndria (ATP)</text>
  <line x1="485" y1="70" x2="435" y2="124" stroke="#92400e" stroke-width="2.5"/>

  <rect x="448" y="290" width="166" height="34" rx="8" fill="#14532d"/>
  <text x="531" y="312" fill="#fff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">Complexo de Golgi</text>
  <line x1="490" y1="290" x2="435" y2="254" stroke="#14532d" stroke-width="2.5"/>
</svg>`)}`;

  const DEMO_BOXES = [
    { id: 'b1', x: 4.3, y: 8.8, w: 24.5, h: 10.5, label: 'Núcleo Celular' },
    { id: 'b2', x: 69.5, y: 9.5, w: 26.2, h: 10.5, label: 'Mitocôndria (ATP)' },
    { id: 'b3', x: 69.5, y: 79.8, w: 26.8, h: 10.5, label: 'Complexo de Golgi' },
  ];

  // Esquema Corporal (Biologia: Coração e Circulação Humana)
  const DEMO_BODY_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" rx="24" fill="#fff1f2"/>
  <path d="M320 70 C245 70 210 125 220 195 C230 265 290 305 320 322 C350 305 410 265 420 195 C430 125 395 70 320 70 Z" fill="#fecdd3" stroke="#be123c" stroke-width="5"/>
  <line x1="320" y1="78" x2="320" y2="315" stroke="#9f1239" stroke-width="5"/>
  <line x1="224" y1="185" x2="416" y2="185" stroke="#9f1239" stroke-width="4" stroke-dasharray="6,4"/>
  <!-- Sangue venoso (azul, lado direito anatômico) e arterial (vermelho, lado esquerdo) -->
  <circle cx="275" cy="140" r="24" fill="#93c5fd" stroke="#1d4ed8" stroke-width="3"/>
  <circle cx="365" cy="140" r="24" fill="#fca5a5" stroke="#b91c1c" stroke-width="3"/>
  <circle cx="278" cy="235" r="28" fill="#60a5fa" stroke="#1e40af" stroke-width="3"/>
  <circle cx="362" cy="235" r="28" fill="#f87171" stroke="#991b1b" stroke-width="3"/>
  <!-- Rótulos anatômicos -->
  <rect x="24" y="42" width="168" height="34" rx="8" fill="#1e3a8a"/>
  <text x="108" y="64" fill="#fff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">Átrio Direito (Venoso)</text>
  <line x1="192" y1="59" x2="252" y2="132" stroke="#1e3a8a" stroke-width="2.5"/>

  <rect x="446" y="42" width="172" height="34" rx="8" fill="#991b1b"/>
  <text x="532" y="64" fill="#fff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">Átrio Esquerdo (O₂)</text>
  <line x1="446" y1="59" x2="388" y2="132" stroke="#991b1b" stroke-width="2.5"/>

  <rect x="444" y="280" width="176" height="34" rx="8" fill="#7f1d1d"/>
  <text x="532" y="302" fill="#fff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">Ventrículo Esquerdo</text>
  <line x1="444" y1="296" x2="388" y2="246" stroke="#7f1d1d" stroke-width="2.5"/>
</svg>`)}`;

  const DEMO_BODY_BOXES = [
    { id: 'hb1', x: 3.5, y: 11.2, w: 26.8, h: 10.2, label: 'Átrio Direito (Sangue Venoso)' },
    { id: 'hb2', x: 69.2, y: 11.2, w: 27.5, h: 10.2, label: 'Átrio Esquerdo (Sangue Arterial)' },
    { id: 'hb3', x: 69.0, y: 77.2, w: 28.0, h: 10.2, label: 'Ventrículo Esquerdo (Aorta)' },
  ];

  // Mapa Histórico / Geográfico (Humanas: Tratado de Tordesilhas 1494)
  const DEMO_MAP_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" rx="24" fill="#e0f2fe"/>
  <!-- Contorno simplificado América do Sul -->
  <path d="M250 55 L355 75 L415 140 L395 225 L325 325 L285 320 L265 220 L225 135 Z" fill="#dcfce7" stroke="#15803d" stroke-width="4"/>
  <!-- Meridiano de Tordesilhas -->
  <line x1="348" y1="20" x2="348" y2="340" stroke="#dc2626" stroke-width="4" stroke-dasharray="9,6"/>
  <!-- Rótulos do Mapa -->
  <rect x="32" y="135" width="174" height="36" rx="8" fill="#92400e"/>
  <text x="119" y="158" fill="#fff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">Domínio da Espanha</text>
  <line x1="206" y1="153" x2="290" y2="165" stroke="#92400e" stroke-width="2.5"/>

  <rect x="442" y="135" width="174" height="36" rx="8" fill="#065f46"/>
  <text x="529" y="158" fill="#fff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">Domínio de Portugal</text>
  <line x1="442" y1="153" x2="382" y2="155" stroke="#065f46" stroke-width="2.5"/>

  <rect x="235" y="14" width="226" height="32" rx="8" fill="#991b1b"/>
  <text x="348" y="35" fill="#fff" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">Meridiano de Tordesilhas (370 léguas)</text>
</svg>`)}`;

  const DEMO_MAP_BOXES = [
    { id: 'mp1', x: 36.2, y: 3.5, w: 36.0, h: 9.8, label: 'Meridiano de Tordesilhas (1494)' },
    { id: 'mp2', x: 4.6, y: 37.0, w: 27.8, h: 10.6, label: 'Domínio da Espanha (Oeste)' },
    { id: 'mp3', x: 68.6, y: 37.0, w: 27.8, h: 10.6, label: 'Domínio de Portugal (Leste)' },
  ];

  Object.assign(AG, {
    DEMO_BODY_BOXES,
    DEMO_BODY_SVG,
    DEMO_BOXES,
    DEMO_CELL_SVG,
    DEMO_MAP_BOXES,
    DEMO_MAP_SVG,
  });
})((window.AG = window.AG || {}));
