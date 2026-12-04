(function (AG) {
  'use strict';

  const jsx = htm.bind(React.createElement);
  const { useEffect, useState } = React;
  const { themeService } = AG;

  const svgProps = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  };

  const SunIcon = () => jsx`<svg ...${svgProps}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>`;

  const MoonIcon = () => jsx`<svg ...${svgProps}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>`;

  /** Alterna entre tema claro e escuro (a escolha fica salva neste aparelho). */
  function ThemeToggle({ className = '' }) {
    const [theme, setTheme] = useState(() => themeService.resolve(themeService.getPreference()));

    useEffect(() => themeService.subscribe((s) => setTheme(s.theme)), []);

    const isDark = theme === 'dark';
    return jsx`<button
      type="button"
      onClick=${() => themeService.setPreference(isDark ? 'light' : 'dark')}
      title=${isDark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'}
      aria-label=${isDark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'}
      className=${`ag-icon-btn ${className}`}>
      ${isDark ? jsx`<${SunIcon} />` : jsx`<${MoonIcon} />`}
    </button>`;
  }

  AG.ThemeToggle = ThemeToggle;
})((window.AG = window.AG || {}));
