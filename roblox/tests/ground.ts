// A flat stand-in for StudioR's physics, so a whole match can be fought with nothing to install: people walk, jump, are pushed, fall back
// to the floor and are stopped by upright walls. Nothing tumbles, and hills are not felt. The browser play-test uses the real thing.
import type { LiveTree } from '@/scene/tree';
import type { CFrameArray as CF, Vec3 } from '@/scene/values/types';
import * as M from '@/shared/cframe';

export const initPhysics = async () => {};
export type QueryFilter = { ids?: string[]; exclude?: boolean; solid?: boolean };
export type Character = any;
export type StepResult = { move: (string | number)[][]; touch: [boolean, string, string][]; hum: any[] };

export class Physics {
  characters = new Map<string, any>();
  fallen: string[] = [];
  onSeat: unknown = null;
  private sent = new Map<string, string>();
  constructor(private tree: LiveTree) {}
  private p(id: string, k: string): any { return this.tree.prop(id, k)?.v; }
  characterOf(model: string) { for (const c of this.characters.values()) if (c.model === model) return c; return null; }
  refresh() {} free() {} setTerrain() {} setGroup() {}
  groupsCollide() { return true; }
  hasGroup() { return true; }
  ray() { return null; }
  box() { return []; }
  ball() { return []; }
  overlap() { return []; }
  private find() {
    for (const n of this.tree.nodes.values()) {
      if (n.cls !== 'Humanoid' || this.characters.has(n.id) || !n.parent || this.tree.top(n.id)?.cls !== 'Workspace') continue;
      const model = n.parent, kids = this.tree.children(model), root = kids.find((k) => k.name === 'HumanoidRootPart');
      if (!root) continue;
      const at = this.p(root.id, 'CFrame') as CF, inv = M.inverse(at), limbs = new Map();
      for (const k of kids) { const cf = this.tree.prop(k.id, 'CFrame'); if (cf?.t === 'CFrame') limbs.set(k.id, { local: M.mul(inv, cf.v as CF) }); }
      const c = { model, humanoid: n.id, root: root.id, limbs, pos: [at[0], at[1], at[2]] as Vec3, facing: Math.atan2(at[5], at[11]), vy: 0, move: [0, 0, 0] as Vec3, goal: null, jump: false, impulse: [0, 0, 0] as Vec3, grounded: false, dead: false, seat: null, speed: 0, body: { translation: () => ({ x: c.pos[0], y: c.pos[1], z: c.pos[2] }) } };
      this.characters.set(n.id, c);
    }
    for (const [id] of this.characters) if (!this.tree.get(id)) this.characters.delete(id);
  }
  rebuild() { this.find(); }
  changed(_touched: unknown, _removed: unknown, moved: Set<string>) {
    this.find();
    for (const c of this.characters.values()) if (moved.has(c.root)) { const at = this.p(c.root, 'CFrame') as CF; c.pos = [at[0], at[1], at[2]]; c.facing = Math.atan2(at[5], at[11]); }
  }
  poke(id: string, k: string, x: Vec3) { for (const c of this.characters.values()) if (c.limbs.has(id) && k === 'vel') { c.vy = x[1]; c.impulse = [x[0], 0, x[2]]; } }
  die(h: string) { const c = this.characters.get(h); if (c) c.dead = true; }
  step(dt: number): StepResult {
    this.find();
    const out: StepResult = { move: [], touch: [], hum: [] };
    const walls = [...this.tree.nodes.values()].filter((n) => (n.name === 'Slab' || n.name === 'Edge' || n.name === 'Kerb' || n.name === 'Fist') && this.p(n.id, 'CanCollide') !== false).map((n) => ({ cf: this.p(n.id, 'CFrame') as CF, size: this.p(n.id, 'Size') as Vec3 }));
    for (const c of this.characters.values()) {
      if (c.dead || this.p(c.root, 'Anchored')) continue;
      const speed = this.p(c.humanoid, 'WalkSpeed') ?? 16, l = Math.max(1, Math.hypot(c.move[0], c.move[2]));
      if (c.jump && c.grounded) c.vy = Math.sqrt(2 * 196.2 * (this.p(c.humanoid, 'JumpHeight') ?? 7.2));
      c.jump = false;
      c.vy -= 196.2 * dt;
      const k = Math.exp(-(c.grounded ? 8 : 0.8) * dt);
      c.impulse = [c.impulse[0] * k, 0, c.impulse[2] * k];
      const v: Vec3 = [(c.move[0] / l) * speed + c.impulse[0], c.vy, (c.move[2] / l) * speed + c.impulse[2]];
      const to: Vec3 = [c.pos[0] + v[0] * dt, Math.max(3, c.pos[1] + v[1] * dt), c.pos[2] + v[2] * dt];
      for (const w of walls) {
        const p = M.mul(M.inverse(w.cf), M.at(to)), hx = w.size[0] / 2 + 1, hz = w.size[2] / 2 + 1;
        if (Math.abs(p[0]) < hx && Math.abs(p[2]) < hz && Math.abs(p[1]) < w.size[1] / 2 + 3) { const side = p[2] < 0 ? -hz : hz, q = M.mul(w.cf, M.at([p[0], p[1], side])); to[0] = q[0]; to[2] = q[2]; }
      }
      c.pos = to;
      c.grounded = to[1] <= 3.001;
      if (c.grounded) c.vy = 0;
      c.speed = Math.hypot(v[0], v[2]);
      if (c.speed > 0.5 && this.p(c.humanoid, 'AutoRotate') !== false) c.facing = Math.atan2(-v[0], -v[2]);
      const at = M.yaw(to, c.facing);
      for (const [id, limb] of c.limbs) {
        const cf = M.mul(at, limb.local), row = [...cf, ...v].map((x) => Math.round(x * 1e3) / 1e3), key = row.join();
        if (this.sent.get(id) === key || !this.tree.get(id)) continue;
        this.sent.set(id, key);
        this.tree.nodes.get(id)!.props.CFrame = { t: 'CFrame', v: cf };
        this.tree.touched.add(id);
        out.move.push([id, ...row]);
      }
      out.hum.push({ id: c.humanoid, d: c.move, g: c.grounded, s: c.speed });
    }
    return out;
  }
}
