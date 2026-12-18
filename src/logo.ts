// Marca do EscalaPro: "E" geométrico formado por barras de turno sobre
// squircle verde-petróleo em degradê; o ponto laranja é o dia de hoje /
// a folga que se destaca na grade. Vetorial, legível de favicon a hero.

let sequencia = 0;

export function simboloLogo(classe = ''): string {
  sequencia += 1;
  const id = `logo-grad-${sequencia}`;
  return `<svg class="${classe}" viewBox="0 0 64 64" role="img" aria-label="EscalaPro" focusable="false">
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#14665a"/>
        <stop offset="0.55" stop-color="#0e3b33"/>
        <stop offset="1" stop-color="#082a24"/>
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="15" fill="url(#${id})"/>
    <rect x="1" y="1" width="62" height="62" rx="14" fill="none" stroke="rgba(247,242,230,0.16)"/>
    <g fill="#f7f2e6">
      <rect x="16.5" y="14.5" width="7.6" height="35" rx="3.8"/>
      <rect x="16.5" y="14.5" width="27.5" height="7.6" rx="3.8"/>
      <rect x="16.5" y="28.2" width="21" height="7.6" rx="3.8" opacity="0.8"/>
      <rect x="16.5" y="41.9" width="20.5" height="7.6" rx="3.8"/>
    </g>
    <circle cx="46.8" cy="45.7" r="4.7" fill="#f07b3a"/>
  </svg>`;
}

/** Lockup completo: símbolo + wordmark tipográfico refinado. */
export function marcaHtml(classeExtra = ''): string {
  return `<span class="marca-lockup ${classeExtra}">${simboloLogo('marca-simbolo')}<span class="marca-nome">Escala<strong>Pro</strong></span></span>`;
}
