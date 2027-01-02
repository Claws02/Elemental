// What the pages say to the machines that make link previews (qa/biz/stamp.mjs writes it in), and the page for each link that opens one of
// the arena's games: play/<id>/ says its own name and picture, then goes to the game at ?play=<id> (src/main.js WAYS).
const HOME = { title: 'ELEMENTAL: move the four elements by touch', say: 'Swipe fire, raise stone, bend water and air. A story of six kingdoms, a training arena, tournaments and online duels. Free, in your browser.', picture: 'assets/share/home.jpg', alt: 'A fighter in ELEMENTAL moving the elements' };
export const PAGES = [{ file: 'index.html', url: '', ...HOME }, { file: 'privacy.html' }, { file: 'terms.html' }, { file: 'refunds.html' }];
export const WAYS = {
    battle: { title: 'ELEMENTAL: the battle', say: 'Up to eight at once, everybody for themselves: fire, earth, water and air. With friends or against the computer. Free, in your browser.' },
    arena: { title: 'ELEMENTAL: the Training Arena', say: 'Learn the moves of fire, earth, water and air, and fight with them. Free, in your browser.' },
    tournament: { title: 'ELEMENTAL: the tournament', say: 'Eight fighters, four elements, one champion. Alone or with friends. Free, in your browser.' },
    duel: { title: 'ELEMENTAL: an online duel', say: 'You and a friend, best of three, each on your own device. Free, in your browser.' },
    two: { title: 'ELEMENTAL: two on one screen', say: 'Two players, one screen, with controllers or your phones as controllers. Free, in your browser.' },
};
export const made = ({ tags, esc }) => Object.fromEntries(Object.entries(WAYS).map(([id, w]) => [`play/${id}/index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
    <!-- Made by qa/biz/stamp.mjs from scripts/site.pages.mjs. -->
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(w.title)}</title>
    ${tags({ ...HOME, ...w, url: `play/${id}/`, picture: 'assets/share/arena.jpg', alt: 'Two fighters in ELEMENTAL\u2019s arena' })}
    <style>html { background: #17110d; } body { font: 700 20px system-ui, sans-serif; text-align: center; padding: 30vh 20px 0; } a { color: #ffb347; }</style>
    <script>addEventListener('load', function () { setTimeout(function () { var q = new URLSearchParams(location.search); q.set('play', '${id}'); location.replace('../../?' + q + location.hash); }, 60); });</script>
</head>
<body><a href="../../?play=${id}">Open ${esc(w.title.replace('ELEMENTAL: ', ''))}</a></body>
</html>
`]));
