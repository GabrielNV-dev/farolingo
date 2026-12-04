(function (AG) {
  'use strict';

  // Cores CPK científicas com destaque dourado especial para carbono quiral (C*)
  const ATOM_STYLE = {
    C: { color: '#334155', highlight: '#64748b', radius: 15, text: '#ffffff' },
    H: { color: '#e2e8f0', highlight: '#ffffff', radius: 9.5, text: '#0f172a' },
    O: { color: '#ef4444', highlight: '#fca5a5', radius: 14, text: '#ffffff' },
    N: { color: '#3b82f6', highlight: '#93c5fd', radius: 14, text: '#ffffff' },
    Cl: { color: '#22c55e', highlight: '#86efac', radius: 15.5, text: '#052e16' },
    F: { color: '#10b981', highlight: '#6ee7b7', radius: 12.5, text: '#052e16' },
    Br: { color: '#b45309', highlight: '#fcd34d', radius: 16.5, text: '#ffffff' },
    S: { color: '#eab308', highlight: '#fef08a', radius: 15.5, text: '#422006' },
    P: { color: '#f97316', highlight: '#fdba74', radius: 15.5, text: '#ffffff' },
  };

  const MOLECULE_PRESETS = {
    'butan-2-ol-quiral': {
      name: 'Butan-2-ol (Carbono Quiral C*)',
      formula: 'C₄H₁₀O',
      geometry_note:
        'C2 assimétrico (C* em dourado) ligado a 4 grupos diferentes (-H, -OH, -CH₃, -CH₂CH₃) → Isomeria Óptica',
      atoms: [
        { el: 'C', x: -1.85, y: -0.45, z: 0.2, label: 'C1' },
        { el: 'C', x: -0.45, y: 0.15, z: 0.0, chiral: true, label: 'C2*' },
        { el: 'C', x: 0.65, y: -0.75, z: -0.45, label: 'C3' },
        { el: 'C', x: 2.02, y: -0.15, z: -0.25, label: 'C4' },
        { el: 'O', x: -0.45, y: 1.38, z: -0.75, label: 'OH' },
        { el: 'H', x: -0.18, y: 0.48, z: 1.02, label: 'H' },
        { el: 'H', x: -0.95, y: 2.05, z: -0.32 },
      ],
      bonds: [
        [0, 1, 1],
        [1, 2, 1],
        [2, 3, 1],
        [1, 4, 1],
        [1, 5, 1],
        [4, 6, 1],
      ],
    },
    'but-2-eno-cis': {
      name: 'cis-But-2-eno (Isomeria Geométrica)',
      formula: 'C₄H₈',
      geometry_note: 'Dupla C=C rígida (sp², 120°) com os dois grupos -CH₃ do mesmo lado do plano',
      atoms: [
        { el: 'C', x: -1.75, y: 1.05, z: 0, label: 'CH₃' },
        { el: 'C', x: -0.67, y: -0.1, z: 0, label: 'C2' },
        { el: 'C', x: 0.67, y: -0.1, z: 0, label: 'C3' },
        { el: 'C', x: 1.75, y: 1.05, z: 0, label: 'CH₃' },
        { el: 'H', x: -1.2, y: -1.08, z: 0 },
        { el: 'H', x: 1.2, y: -1.08, z: 0 },
      ],
      bonds: [
        [0, 1, 1],
        [1, 2, 2],
        [2, 3, 1],
        [1, 4, 1],
        [2, 5, 1],
      ],
    },
    'but-2-eno-trans': {
      name: 'trans-But-2-eno (Isomeria Geométrica)',
      formula: 'C₄H₈',
      geometry_note:
        'Dupla C=C rígida (sp², 120°) com os grupos -CH₃ em lados opostos (menor impedimento espacial)',
      atoms: [
        { el: 'C', x: -1.75, y: 1.05, z: 0, label: 'CH₃' },
        { el: 'C', x: -0.67, y: 0, z: 0, label: 'C2' },
        { el: 'C', x: 0.67, y: 0, z: 0, label: 'C3' },
        { el: 'C', x: 1.75, y: -1.05, z: 0, label: 'CH₃' },
        { el: 'H', x: -1.2, y: -1.02, z: 0 },
        { el: 'H', x: 1.2, y: 1.02, z: 0 },
      ],
      bonds: [
        [0, 1, 1],
        [1, 2, 2],
        [2, 3, 1],
        [1, 4, 1],
        [2, 5, 1],
      ],
    },
    'metano-sp3': {
      name: 'Metano — Geometria Tetraédrica (sp³)',
      formula: 'CH₄',
      geometry_note: 'Carbono sp³ com 4 ligações σ afastadas em 109,5° no espaço 3D',
      atoms: [
        { el: 'C', x: 0, y: 0, z: 0, label: 'C(sp³)' },
        { el: 'H', x: 0.9, y: 0.9, z: 0.9 },
        { el: 'H', x: -0.9, y: -0.9, z: 0.9 },
        { el: 'H', x: -0.9, y: 0.9, z: -0.9 },
        { el: 'H', x: 0.9, y: -0.9, z: -0.9 },
      ],
      bonds: [
        [0, 1, 1],
        [0, 2, 1],
        [0, 3, 1],
        [0, 4, 1],
      ],
    },
    benzeno: {
      name: 'Benzeno — Anel Aromático Planar (sp²)',
      formula: 'C₆H₆',
      geometry_note: '6 carbonos sp² coplanares (120°) em ressonância π conjugada',
      atoms: Array.from({ length: 6 }, (_, i) => {
        const ang = (i * Math.PI) / 3;
        return { el: 'C', x: 1.4 * Math.cos(ang), y: 1.4 * Math.sin(ang), z: 0 };
      }).concat(
        Array.from({ length: 6 }, (_, i) => {
          const ang = (i * Math.PI) / 3;
          return { el: 'H', x: 2.42 * Math.cos(ang), y: 2.42 * Math.sin(ang), z: 0 };
        }),
      ),
      bonds: [
        [0, 1, 2],
        [1, 2, 1],
        [2, 3, 2],
        [3, 4, 1],
        [4, 5, 2],
        [5, 0, 1],
        [0, 6, 1],
        [1, 7, 1],
        [2, 8, 1],
        [3, 9, 1],
        [4, 10, 1],
        [5, 11, 1],
      ],
    },
  };

  Object.assign(AG, { ATOM_STYLE, MOLECULE_PRESETS });
})((window.AG = window.AG || {}));
