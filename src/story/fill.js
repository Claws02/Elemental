// ============================================================
// FILL: a line that reads the save
// ============================================================
//
//   {name}                       the player's name
//   {outcome}, {a counter}, {a flag}, {earth.control}      its value
//   {flag|value=these words|other=those words|*=anything else}      the words for its value
//
// Used by the story's lines, objectives and choices (Story.js) and by what
// people say when they're tapped (Talk.js). A variant may be empty: it says
// nothing. No braces, "|" inside the words.
// ============================================================

/**
 * @param {string} text
 * @param {{prog: object, session?: object, counters?: object, outcome?: string}} from
 */
export function fill(text, { prog, session, counters = {}, outcome }) {
    return text.replace(/\{([^{}]+)\}/g, (_, body) => {
        const [key, ...cases] = body.split('|');
        let val;
        if (key === 'outcome') val = outcome;
        else if (key === 'name') val = session?.work.custom?.name || 'you';
        else if (/^(earth|fire|water|air)\.(power|control)$/.test(key)) { const [el, tr] = key.split('.'); val = prog.level(el, tr); }
        else if (/^(earth|fire|water|air)\.state$/.test(key)) val = prog.state(key.split('.')[0]);
        else if (key in counters) val = counters[key];
        else if (key in prog.flags) val = prog.flags[key];
        else val = 0;
        if (!cases.length) return String(val);
        const map = cases.map(c => c.split('=')).map(([k, ...r]) => [k, r.join('=')]);
        const hit = map.find(([k]) => k === String(val)) || map.find(([k]) => k === '*');
        return hit ? hit[1].replace(/#/g, String(val)) : '';
    });
}
