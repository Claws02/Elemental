// ============================================================
// DRAW — the arena's small drawings and words, shared by its screens
// ============================================================
import { ELEMENT } from '../art/Palette.js';
import { SUBS } from '../data/subtypes.js';

export const hex = c => '#' + c.toString(16).padStart(6, '0');
export const colour = el => el === 'combo' ? '#ffe08a' : el ? hex((SUBS[el] || ELEMENT[el]).rune) : '#f4ecdc';
export const nameOf = el => (SUBS[el] || ELEMENT[el]).name;
export const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
export const GLYPH = {
    tap: '<circle cx="12" cy="12" r="4" fill="currentColor"/>', up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    side: '<path d="M4 12h16M8 7l-5 5 5 5M16 7l5 5-5 5"/>', circle: '<path d="M18.5 7.5A8 8 0 1 0 20 12M20 4v4h-4"/>', down: '<path d="M12 4v15M6 13l6 6 6-6"/>',
};
export const glyph = m => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[m]}</svg>`;
export const MOTION_NAME = { tap: 'Tap', up: 'Swipe up', side: 'Swipe sideways', circle: 'Circle', down: 'Swipe down' };
