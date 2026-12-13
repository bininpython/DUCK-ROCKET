/* Duck Rocket — logo e ícones das peças */
(function (DR) {
  'use strict';
  DR.LOGO = '/*LOGO*/';
  const sv = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  DR.Icons = {
    chip: sv('<rect x="6" y="6" width="12" height="12"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
    drone: sv('<circle cx="5.5" cy="5.5" r="3"/><circle cx="18.5" cy="5.5" r="3"/><circle cx="5.5" cy="18.5" r="3"/><circle cx="18.5" cy="18.5" r="3"/><path d="M7.5 7.5l9 9M16.5 7.5l-9 9"/><rect x="10" y="10" width="4" height="4"/>'),
    body: sv('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5.5"/>'),
    nose: sv('<path d="M3 12c4-5 9-6 14-6v12c-5 0-10-1-14-6z"/><path d="M17 6h4v12h-4"/>'),
    tube: sv('<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M8 8v8M16 8v8"/>'),
    fins: sv('<path d="M4 18h16"/><path d="M6 18l5-11h5l2 11"/>'),
    motor: sv('<rect x="3" y="8" width="13" height="8" rx="1.5"/><path d="M16 10l4-1.5v7L16 14"/><path d="M7 8v8"/>'),
    chute: sv('<path d="M3 11a9 7 0 0118 0z"/><path d="M3 11l9 9 9-9M9 11l3 9 3-9"/>'),
    streamer: sv('<path d="M5 4v16"/><path d="M5 5c4 0 4 3 8 3s4-3 6-3v6c-2 0-2 3-6 3s-4-3-8-3"/>'),
    avbay: sv('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 12h5"/><circle cx="16" cy="15" r="1.2"/>'),
    mass: sv('<path d="M7 9h10l2 11H5z"/><path d="M9.5 9a2.5 2.5 0 015 0"/>'),
    ballast: sv('<circle cx="12" cy="13" r="6"/><path d="M12 4v3"/><path d="M10 13h4"/>'),
    lug: sv('<path d="M4 12h16"/><rect x="8" y="9" width="8" height="6" rx="3"/>'),
    stage: sv('<rect x="7" y="2" width="10" height="9" rx="1"/><rect x="6" y="13" width="12" height="9" rx="1"/><path d="M12 11v2"/>'),
    tip: sv('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.6.4 1 1.2 1 2.1h5c0-.9.4-1.7 1-2.1A6 6 0 0012 3z"/>'),
    wand: sv('<path d="M4 20L15 9"/><path d="M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/><path d="M19 11l.6 1.2 1.2.6-1.2.6L19 14.6l-.6-1.2-1.2-.6 1.2-.6z"/>')
  };
  DR.applyLogo = () => {
    document.querySelectorAll('img[data-logo]').forEach((im) => { im.src = DR.LOGO; });
    const f = document.getElementById('favicon'); if (f) f.href = DR.LOGO;
  };
})(globalThis.DR = globalThis.DR || {});
