// Who broke it. What somebody threw is theirs for a while, and so is whatever it knocks on into something else;
// of several hits in one frame, the one that did the most answers for what came of them.

const KEPT = 6000;       // ms a thing let fly, or knocked on, still counts as somebody's
const KNOCK = 1.5;       // m/s along the contact: a nudge passes nothing on

const fresh = at => performance.now() - (at || 0) < KEPT;

/** Whose doing it is that this thing (a Physics entry) is moving. */
export function whose(entry) {
    const d = entry?.data;
    if (d?.thrownBy && fresh(d.thrownAt)) return d.thrownBy;
    if (d?.knockedBy && fresh(d.knockedAt)) return d.knockedBy;
    return 'environment';
}

/** The one of a frame's `hits` ({ amount, cause }) that did the most. */
export function heaviest(hits) {
    let top = null;
    for (const h of hits) if (!top || h.amount > top.amount) top = h;
    return top?.cause ?? 'environment';
}

/** From now on, what `body` runs into and sets moving is on the same account as `body`. Once per body. */
export function passesOn(body) {
    if (body._passesOn) return;
    body._passesOn = true;
    body.addEventListener('collide', e => {
        const o = e.body, to = o.userData, by = whose(body.userData);
        if (by === 'environment' || !to?.data || !(o.mass > 0) || to.data.creature || whose(to) !== 'environment') return;
        if (Math.abs(e.contact.getImpactVelocityAlongNormal()) < KNOCK) return;
        to.data.knockedBy = by; to.data.knockedAt = performance.now();
        queueMicrotask(() => passesOn(o));       // never a listener added while cannon is walking them
    });
}
