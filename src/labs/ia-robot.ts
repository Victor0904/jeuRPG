// Joueur d'essai : vise le plus proche, frappe, et roule hors des zones annoncées avec un temps de réaction humain. adresse 0..1.
import type { Sim } from '../sim/sim';
import { heroHp, power } from '../sim/curves';
import type { Actor, ClassId, Intent, Shape, SimEvent, Vec3 } from '../sim/types';
import { inside } from '../sim/sim';
import { flat, wrap, yawTo } from '../sim/math';
import { refresh } from '../sim/stats';

const BARRES: Partial<Record<ClassId, string[]>> = { guerrier: ['gue_balafre', 'gue_ronde', 'gue_ost', 'gue_brise'], voleur: ['vol_surin', 'vol_orgue', 'vol_fiole', 'vol_fil'], magicien: ['mag_brandon', 'mag_tisons', 'mag_echarde', 'mag_puits'] };
/** Donne au héros d'essai la force et la vie attendues à son niveau, sans passer par le butin. Sa rotation est mauvaise : × 1,8 le ramène aux dégâts d'un joueur moyen (refDps). */
export function equiper(sim: Sim, vie = 1) {
  const p = sim.player, L = p.level;
  p.base.puissance = power(L) * 1.8; p.base.vie = heroHp(L) * vie; refresh(p); p.hp = p.maxHp;
  sim.state.bar = [...(BARRES[sim.state.cls] ?? BARRES.guerrier!)] as typeof sim.state.bar; sim.state.consumables = { potion_vie: 5 };
}

interface Danger { zid: number; shape: Shape; pos: Vec3; yaw: number; feu: number; vu: number; suit: number; pare: boolean }
export class Robot {
  dangers: Danger[] = []; private roule = 0; private sens = 1;
  constructor(private sim: Sim, readonly adresse = 0.7) {}
  voir(e: SimEvent) {
    const s = this.sim;
    if (e.t === 'telegraphe' && s.actors.get(e.src)?.faction !== 'heros') this.dangers.push({ zid: e.zid, shape: e.shape, pos: e.pos, yaw: e.yaw, feu: s.time + e.delay, vu: s.time + 0.28 + (1 - this.adresse) * 0.6 * s.rand(), suit: e.follow ?? 0, pare: e.kind === 'parade' });
    if (e.t === 'zone_fin') this.dangers = this.dangers.filter((d) => d.zid !== e.zid);
  }
  intention(): Intent {
    const s = this.sim, p = s.player, now = s.time, I: Intent = { mx: 0, mz: 0, aimYaw: p.yaw, aimPitch: 0, sprint: false, up: false, down: false, pressed: new Set(), held: new Set(), released: new Set() };
    this.dangers = this.dangers.filter((d) => d.feu > now - 0.05);
    let c: Actor | null = null, dm = 120;                                                          // entraîné loin du groupe, un joueur y retourne
    for (const a of s.actors.values()) if (a.faction === 'ennemi' && !a.dead && !(a as { invul?: boolean }).invul) { const d = flat(a.pos, p.pos) - a.radius - (a.hp < a.maxHp ? 1.5 : 0); if (d < dm) { dm = d; c = a; } }
    const y = c ? yawTo(p.pos, c.pos) : p.yaw, portee = s.weapon.light[0].range; I.aimYaw = y;
    for (const d of this.dangers) if (now >= d.vu) {
      const o = d.suit ? s.actors.get(d.suit)?.pos ?? d.pos : d.pos;
      if (!inside(p as never, d.shape, o, d.yaw)) continue;
      // sort par le côté le plus court ; roule si l'impact est proche
      const f = d.shape.k === 'ligne' ? d.yaw + (wrap(yawTo(o, p.pos) - d.yaw) > 0 ? 1.57 : -1.57) : d.shape.k === 'anneau' ? yawTo(p.pos, o) : flat(o, p.pos) < 0.3 ? y + 1.57 : yawTo(o, p.pos);
      I.mx = Math.sin(f); I.mz = Math.cos(f);
      if (d.feu - now < 0.24 && now > this.roule) { this.roule = now + 0.9; I.pressed.add('roulade'); }
      return I;
    }
    if (!c) return I;
    if (dm > portee * 0.8) { I.mx = Math.sin(y); I.mz = Math.cos(y); I.sprint = dm > 9; }
    else { if (s.chance(0.01)) this.sens = -this.sens; I.mx = Math.sin(y + 1.57 * this.sens) * 0.3; I.mz = Math.cos(y + 1.57 * this.sens) * 0.3; I.pressed.add(s.chance(0.03) ? 'lourd' : 'leger'); }
    for (const k of ['s1', 's2', 's3', 's4'] as const) if (dm < 12 && s.chance(0.02)) I.pressed.add(k);
    if (p.hp < p.maxHp * 0.45) I.pressed.add('potion');
    return I;
  }
}
