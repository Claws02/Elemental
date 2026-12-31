/** In the page, before the game: two made-up Xbox controllers. __pads[i].axes, .set(button, on), .tap(button); __padsOn = false: both unplugged. */
module.exports = function pads() {
    const looks = async n => { const to = window.__polls + n, t = performance.now(); while (window.__polls < to && performance.now() - t < 6000) await new Promise(r => setTimeout(r, 8)); };
    const make = index => ({
        index, id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
        set(b, on) { this.buttons[b] = { pressed: !!on, value: on ? 1 : 0 }; }, async tap(b) { this.set(b, true); await looks(2); this.set(b, false); await looks(2); },
    });
    window.__pads = [make(0), make(1)]; window.__polls = 0; window.__padsOn = true;
    navigator.getGamepads = () => { window.__polls++; return window.__padsOn ? window.__pads : []; };
};
