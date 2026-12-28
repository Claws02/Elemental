// ============================================================
// ICONS — the HUD's drawings: one stroke each, 24 × 24, coloured by --rune
// ============================================================

const PATHS = {
    // The four.
    earth: 'M3 18 9 7l4 6 3-4 5 9zM8 18l3-4',
    water: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14a3 3 0 0 0 3 3',
    fire: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 3-5 0 2 1 3 2 3 1-3-1-5 1-9z',
    air: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2',
    // What they become.
    lightning: 'M13 2 5 14h6l-1 8 8-12h-6z', ice: 'M12 3v18M4 7.5l16 9M20 7.5l-16 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5', lava: 'M9 7h6l5 13H4zM9 7l1.5 3L12 8l1.5 3L15 7M10 4l-1-2M14 4l1-2M12 4V2', crystal: 'M8 3h8l4 6-8 12L4 9zM4 9h16M8 3l4 18 4-18',
    // What a hold is about to do.
    pull: 'M12 16V5M8 9l4-4 4 4M4 20h16M7 20l2-3M17 20l-2-3',
    raise: 'M8 20V9l4-4 4 4v11M4 20h16M8 13h8',
    surf: 'M3 17c5 0 7-7 12-8l5 8zM3 21h18',
    heat: 'M8 20c-3-3 2-5 0-9M13 20c-3-3 2-6 0-11M18 20c-3-3 2-5 0-9',
    ignite: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 3-5 0 2 1 3 2 3 1-3-1-5 1-9z',
    freeze: 'M12 3v18M4 7.5l16 9M20 7.5l-16 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5',
    wave: 'M2 17c3 0 4-9 10-10 4 0 6 3 5 5-1 1-3 0-3 0 0 4 4 5 8 5M2 21h20',
    // The tournament's (D-057).
    coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5l3 4.5-3 4.5-3-4.5z', cup: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5H4c0 4 1 5 3.5 5.5M17 5h3c0 4-1 5-3.5 5.5M12 14v4M8 20h8', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
    // The guide's.
    flick: 'M6 19 17 6M10 6h7v7M4 13l3-3', touch: 'M12 4a4 4 0 0 1 4 4M12 1a7 7 0 0 1 7 7M12 8v11M9 12v4M15 12v4',
    circle: 'M19 12a7 7 0 1 1-3-5.7M16 2v5h-5', two: 'M8 5v14M16 5v14M5 8l3-3 3 3M13 8l3-3 3 3', jump: 'M12 5l-6 7h4v6h4v-6h4z',
    walk: 'M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4', look: 'M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', talk: 'M4 5h16v11h-9l-5 4v-4H4z',
};

export const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name] || PATHS.touch}"/></svg>`;
