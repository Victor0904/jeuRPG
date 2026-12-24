// CONTRATS de la simulation. Aucun import de three ici : la simulation tourne aussi dans Node (tests, équilibrage, robot joueur).
// Repère : Y vers le haut, mètres, secondes. yaw 0 regarde +Z, direction = (sin(yaw), 0, cos(yaw)). x = est, z = sud.

export type Vec3 = { x: number; y: number; z: number };

// ───────────── Identités
export type ClassId = 'guerrier' | 'voleur' | 'magicien' | 'demoniste' | 'pretre' | 'sylvarque' | 'forgerune' | 'chronolame';
export type RaceId = 'humain' | 'elfe' | 'orque';
export type Sex = 'f' | 'm';
export type ZoneId = 'valdore' | 'ambrelune' | 'fangebrume' | 'cendrecarlate' | 'givrefer' | 'obsidienne' | 'hautebrise';
export type DungeonId = 'cuivre_creux' | 'crypte' | 'ambre_noir' | 'racines' | 'galeries' | 'temple' | 'sang_soleil' | 'tombeau'
  | 'givrefer_mine' | 'loup_blanc' | 'forge' | 'trone' | 'faille';
export type Rank = 'normal' | 'elite' | 'rare' | 'ultra' | 'boss';
export type School = 'physique' | 'feu' | 'givre' | 'arcane' | 'ombre' | 'sacre' | 'nature' | 'sang' | 'foudre' | 'temps';
export type Rarity = 'commun' | 'inhabituel' | 'rare' | 'epique' | 'legendaire' | 'relique';
export type WeaponType = 'epee' | 'masse' | 'dague' | 'epee2m' | 'hache2m' | 'marteau2m' | 'lance' | 'baton' | 'baguette' | 'arc';
export type OffhandType = 'bouclier' | 'dague' | 'orbe' | 'livre';
export type ArmorType = 'tissu' | 'cuir' | 'mailles' | 'plaques';
export type Slot = 'tete' | 'cou' | 'epaules' | 'cape' | 'torse' | 'poignets' | 'mains' | 'ceinture' | 'jambes' | 'pieds'
  | 'anneau1' | 'anneau2' | 'bijou' | 'arme' | 'gauche';

// ───────────── Statistiques
/** puissance : multiplie tout dégât/soin. Les % sont en points (12 = 12 %). */
export interface Stats {
  puissance: number; vie: number; armure: number;
  critique: number; degatsCrit: number; hate: number; vitesse: number; volDeVie: number;
  reduction: number; soinsRecus: number; endurance: number; rupture: number; chance: number;
}
export type StatKey = keyof Stats;
/** add = ajout direct ; mul = pourcentage multiplicatif (10 = +10 %) */
export interface StatMod { stat: StatKey | 'degats' | School; add?: number; mul?: number }

// ───────────── Capacités (sorts, coups d'arme, attaques de monstres)
export type Shape =
  | { k: 'cercle'; r: number }
  | { k: 'anneau'; r: number; r2: number }        // r intérieur, r2 extérieur
  | { k: 'cone'; r: number; angle: number }       // angle total en degrés, vers le yaw du lanceur
  | { k: 'ligne'; len: number; w: number };       // part du lanceur vers son yaw

/** Effets appliqués à une cible. coef × puissance du lanceur = montant. */
export type Effect =
  | { t: 'degats'; coef: number; school: School; noCrit?: boolean; rupture?: number; pctMax?: number }
  | { t: 'soin'; coef: number; pctMax?: number }
  | { t: 'bouclier'; coef: number; dur: number }
  | { t: 'statut'; id: string; dur?: number; stacks?: number; self?: boolean; mul?: number } // self : s'applique au lanceur ; mul : multiplie dot et hot (posé par les talents)
  | { t: 'purge'; kind: 'buff' | 'debuff'; n: number }
  | { t: 'ressource'; amount: number; which?: 1 | 2; self?: boolean }
  | { t: 'repousse'; force: number } | { t: 'attire'; force: number }
  | { t: 'interrompt' }
  | { t: 'recharge'; ability: string; amount: number }                             // réduit un temps de recharge (s)
  | { t: 'execute'; under: number; coef: number; school: School };                 // dégâts bonus sous X % de vie

export type Action =
  | { t: 'coup'; shape: Shape; delay?: number; effects: Effect[]; vfx?: string }                                   // mêlée devant le lanceur
  | { t: 'projectile'; speed: number; radius: number; range: number; count?: number; spread?: number; pierce?: number;
      homing?: number; delay?: number; explode?: Shape; effects: Effect[]; vfx?: string; arc?: boolean }
  | { t: 'zone'; at: 'cible' | 'visee' | 'soi'; shape: Shape; delay?: number; dur?: number; tick?: number; follow?: boolean;
      effects: Effect[]; allies?: Effect[]; vfx?: string; telegraph?: TelegraphKind }
  | { t: 'elan'; dist: number; speed: number; iframes?: number; hit?: Effect[]; hitRadius?: number; back?: boolean; vfx?: string }
  | { t: 'teleporte'; dist: number; toTarget?: boolean; behind?: boolean; vfx?: string }
  | { t: 'soi'; effects: Effect[]; vfx?: string }
  | { t: 'chaine'; jumps: number; range: number; falloff: number; effects: Effect[]; vfx?: string }
  | { t: 'invoque'; def: string; count: number; dur: number; vfx?: string }
  | { t: 'special'; id: string; n?: number; vfx?: string; effects?: Effect[] };    // code dédié dans src/sim/specials.ts ; effects : montants lus par ce code, modifiés par les talents comme les autres

export type TelegraphKind = 'esquive' | 'parade' | 'refuge' | 'allie';

export type AnimTag =
  | 'attaque1' | 'attaque2' | 'attaque3' | 'attaque4' | 'lourde' | 'charge' | 'art'
  | 'incante' | 'lance_sort' | 'canalise' | 'invoque' | 'cri' | 'arc_tire' | 'arc_bande' | 'jette'
  | 'bloque' | 'pare' | 'roulade' | 'dash' | 'touche' | 'etourdi' | 'mort' | 'interagit' | 'boit' | 'apparait'
  | 'saut_attaque' | 'frappe_sol' | 'balayage' | 'morsure' | 'souffle' | 'queue' | 'rugit';

export interface AbilityDef {
  id: string; name: string; desc: string;           // desc peut contenir {0}, {1}… = coef des effets de dégâts/soin, en % de puissance
  icon: string; school: School; level: number;      // niveau de déblocage
  cost?: number; cost2?: number; gain?: number; gain2?: number;
  cd: number; charges?: number;
  cast?: number;                                    // incantation en s (0/absent = instantané)
  channel?: { dur: number; tick: number };          // les actions partent à chaque tick
  move?: number;                                    // multiplicateur de vitesse pendant cast/canal/animation (défaut 0.6 ; 1 = libre)
  lock: number;                                     // durée d'animation avant de pouvoir enchaîner (roulade et dash annulent)
  range: number;
  target: 'aucune' | 'ennemi' | 'visee' | 'direction';
  anim: AnimTag; actions: Action[]; tags?: string[];
}

/** Un type d'arme : combo léger, lourde (chargeable), art. */
export interface WeaponDef {
  type: WeaponType; name: string; ranged: boolean; twoHand: boolean;
  light: AbilityDef[]; heavy: AbilityDef; heavyCharged: AbilityDef; art: AbilityDef; chargeTime: number;
}

export interface StatusDef {
  id: string; name: string; desc: string; icon: string; kind: 'buff' | 'debuff'; dur: number; maxStacks?: number; school?: School;
  mods?: StatMod[];                                  // par cumul
  taken?: number;                                    // % de dégâts subis en plus (négatif = réduction), par cumul
  dot?: { coef: number; every: number; school: School }; hot?: { coef: number; every: number };
  slow?: number;                                     // % de ralentissement
  stun?: boolean; root?: boolean; silence?: boolean; fear?: boolean; invulnerable?: boolean; stealth?: boolean; unstoppable?: boolean;
  vfx?: string; hidden?: boolean;
}
export interface StatusInst { def: StatusDef; until: number; start: number; stacks: number; src: number; power: number; nextTick: number }

// ───────────── Talents
export type TalentEffect =
  | { t: 'stat'; mod: StatMod }                                                              // valeurs PAR RANG
  | { t: 'cap'; ability: string; field: 'degats' | 'cd' | 'cost' | 'cast' | 'range' | 'rayon' | 'charges' | 'duree' | 'nombre'; add?: number; mul?: number }
  | { t: 'ajout'; ability: string; effects: Effect[] }                                       // effets ajoutés aux touches de la capacité (coef × rang)
  | { t: 'declenche'; on: ProcTrigger; ability?: string; chance: number; icd?: number; effects?: Effect[]; actions?: Action[]; self?: boolean }
  | { t: 'debloque'; ability: string }
  | { t: 'special'; id: string; value: number };
export type ProcTrigger = 'touche' | 'critique' | 'tue' | 'roulade' | 'dash' | 'esquiveParfaite' | 'parade' | 'sort' | 'soin' | 'blesse' | 'vieBasse' | 'rupture';
export interface TalentDef {
  id: string; name: string; desc: string;            // {v} = valeur au rang courant
  icon: string; branch: 0 | 1 | 2; row: number; col: number; maxRank: number; requires?: string;
  need: number;                                      // points déjà dépensés dans la branche
  v?: number;                                        // valeur PAR RANG affichée à la place de {v} : {v} = v × rang (voir texteTalent dans src/data/classes)
  effects: TalentEffect[]; keystone?: boolean;
}

export interface ClassDef {
  id: ClassId; name: string; pitch: string; color: string; armor: ArmorType; weapons: WeaponType[]; offhands: OffhandType[];
  startWeapon: WeaponType; startOffhand?: OffhandType;
  res: { name: string; max: number; regen: number; color: string; start: number; decay?: number };
  res2?: { name: string; max: number; color: string };
  hpMul: number; armorMul: number;
  abilities: AbilityDef[]; ult: AbilityDef; branches: [string, string, string]; talents: TalentDef[];
  defaultBar: [string, string, string, string];
  ecole?: School;                                    // école des tirs d'arme magique (bâton, baguette) ; absent = celle de l'arme
}

// ───────────── Objets
export interface Item {
  uid: string; base: string; name: string; slot: Slot; rarity: Rarity; ilvl: number; reqLevel: number;
  armor?: ArmorType; weapon?: WeaponType; offhand?: OffhandType;
  stats: Partial<Stats>; power?: string;             // id d'un pouvoir légendaire (src/data/powers.ts)
  upgrade: number;                                   // +0 à +10
  look: ItemLook; value: number; classes?: ClassId[]; flavor?: string;
  set?: string;                                      // id d'ensemble (src/data/items.ts, SETS)
  verrou?: boolean;                                  // protégé par le joueur : ni vente, ni rebut, ni destruction (src/ui/panels/ordres.ts)
}
/** Ce que la vue affiche. model = clé de public/assets/equipement/catalogue.json ; tint = couleurs de matière. */
export interface ItemLook { model: string; tint?: [string, string]; glow?: string; icon: string }
export interface Consumable { id: string; name: string; desc: string; icon: string; effects: Effect[]; cd: number; value: number }

// ───────────── Monstres
export type AiKind = 'melee' | 'distance' | 'mage' | 'brute' | 'assassin' | 'nuee' | 'volant' | 'soigneur' | 'boss' | 'familier';
export interface MonsterDef {
  id: string; name: string; family: string; model: string; tint?: string; scale: number;   // model = clé de public/assets/monstres/catalogue.json
  radius: number; height: number; hp: number; dmg: number; speed: number;                   // hp, dmg = multiplicateurs de curves.ts
  ai: AiKind; aggro: number; abilities: AbilityDef[]; armor?: number; resist?: Partial<Record<School, number>>;
  /** objet d'arène destructible (baril, œuf, obélisque…) : aucune IA, aucun butin ; decor = objet du kit de donjon (public/assets/donjon) à afficher à la place de model, échelle scale */
  inerte?: boolean; decor?: string;
  xp: number; loot: string; flying?: number; zones?: ZoneId[]; dungeons?: DungeonId[]; rareNames?: string[]; codex: string;
}
export interface AffixDef { id: string; name: string; desc: string; status?: string; onHit?: Effect[]; onDeath?: Action[]; every?: { s: number; actions: Action[] } }

// ───────────── Acteurs vivants
export type ActorKind = 'joueur' | 'monstre' | 'boss' | 'familier' | 'pnj' | 'echo';
export type Locomotion = 'repos' | 'marche' | 'course' | 'sprint' | 'saut' | 'chute' | 'nage' | 'cheval' | 'dragon_sol' | 'dragon_vol';
export interface CastState { ability: AbilityDef; start: number; end: number; channel: boolean; nextTick: number; targetId: number; aim: Vec3 }
export interface Actor {
  id: number; kind: ActorKind; defId: string; name: string; level: number; rank: Rank; affixes: string[]; faction: 'heros' | 'ennemi' | 'neutre';
  pos: Vec3; prev: Vec3; vel: Vec3; yaw: number; prevYaw: number; pitch: number; radius: number; height: number; scale: number;
  onGround: boolean; loco: Locomotion; speedMul: number;
  hp: number; maxHp: number; shield: number; res: number; maxRes: number; res2: number; maxRes2: number; stamina: number;
  rupture: number; maxRupture: number; rompuUntil: number;                               // jauge de Rupture
  stats: Stats; statuses: StatusInst[]; cds: Map<string, { ready: number; charges: number }>;
  cast: CastState | null; busyUntil: number;
  /** animation d'action : la vue rejoue quand seq change */
  anim: { tag: AnimTag; seq: number; at: number; dur: number };
  iframeUntil: number; blocking: boolean; parryUntil: number;
  targetId: number; ownerId: number; combatUntil: number; dead: boolean; diedAt: number; spawnedAt: number;
  /** mémoire libre de l'IA ou du boss */
  ai: Record<string, any>;
}

// ───────────── Intentions du joueur (produites par src/input, consommées par la simulation)
export type ActionSlot = 'leger' | 'lourd' | 'art' | 's1' | 's2' | 's3' | 's4' | 'ult' | 'roulade' | 'dash' | 'saut' | 'potion' | 'interagir' | 'monture' | 'verrou' | 'cibleG' | 'cibleD';
export interface Intent {
  mx: number; mz: number;                             // déplacement voulu, repère monde, longueur ≤ 1
  aimYaw: number; aimPitch: number;                   // direction de la caméra
  sprint: boolean; up: boolean; down: boolean;
  pressed: Set<ActionSlot>; held: Set<ActionSlot>; released: Set<ActionSlot>;   // pressed/released vidés après chaque pas
}

// ───────────── Événements émis par la simulation (vue, sons, interface)
export type SimEvent =
  | { t: 'degats'; src: number; dst: number; amount: number; crit: boolean; school: School; pos: Vec3; blocked?: boolean; absorbed?: number; ability?: string; heavy?: boolean }
  | { t: 'soin'; src: number; dst: number; amount: number; crit: boolean }
  | { t: 'evite'; dst: number; how: 'roulade' | 'parade' | 'immunise'; perfect: boolean; pos: Vec3 }
  | { t: 'mort'; id: number; killer: number; pos: Vec3 }
  /** capacité réellement lancée (après l'incantation), quelle que soit sa forme : NOYAU, à émettre dans launch() ; les pouvoirs d'objets en dépendent */
  | { t: 'lance'; id: number; ability: string; yaw: number; target: number }
  | { t: 'incante'; id: number; ability: string; dur: number } | { t: 'incante_fin'; id: number; ability: string; ok: boolean }
  | { t: 'capacite'; id: number; ability: string; school: School; vfx?: string; pos: Vec3; yaw: number; aim?: Vec3; action: Action }
  | { t: 'projectile'; pid: number; src: number; vfx: string; school: School; pos: Vec3; vel: Vec3; radius: number; arc?: boolean }
  | { t: 'projectile_fin'; pid: number; pos: Vec3; hit: boolean }
  | { t: 'telegraphe'; zid: number; src: number; shape: Shape; pos: Vec3; yaw: number; delay: number; kind: TelegraphKind; school: School; follow?: number }
  | { t: 'zone'; zid: number; src: number; shape: Shape; pos: Vec3; yaw: number; dur: number; vfx: string; school: School; follow?: number }
  | { t: 'zone_fin'; zid: number }
  | { t: 'eclair'; from: Vec3; to: Vec3; school: School; vfx?: string }
  | { t: 'statut'; id: number; status: string; on: boolean; stacks: number }
  | { t: 'invocation'; id: number } | { t: 'disparait'; id: number }
  | { t: 'roulade'; id: number } | { t: 'dash'; id: number } | { t: 'saut'; id: number } | { t: 'atterrit'; id: number; force: number } | { t: 'pas'; id: number }
  | { t: 'esquive_parfaite'; id: number } | { t: 'parade'; id: number; from: number }
  | { t: 'rompu'; id: number } | { t: 'phase'; id: number; phase: number; text?: string }
  | { t: 'boss_debut'; id: number; name: string; title: string } | { t: 'boss_fin'; id: number; win: boolean; first: boolean; underlevel: number }
  | { t: 'annonce'; text: string; tone: 'info' | 'danger' | 'succes' | 'legende' }
  | { t: 'butin'; drop: Drop } | { t: 'ramasse'; drop: Drop } | { t: 'or'; amount: number; pos?: Vec3 }
  | { t: 'xp'; amount: number } | { t: 'niveau'; level: number } | { t: 'sort_debloque'; ability: string }
  | { t: 'rencontre'; id: number; rank: Rank }
  | { t: 'zone_entre'; zone: ZoneId } | { t: 'lieu'; poi: string; name: string; first: boolean }
  | { t: 'espace'; space: 'monde' | DungeonId }         // changement de lieu : la vue recharge
  | { t: 'quete'; id: string; state: 'acceptee' | 'progres' | 'prete' | 'rendue'; text: string }
  | { t: 'monture'; id: number; mount: 'cheval' | 'dragon' | null }
  | { t: 'refus'; why: string }                         // action impossible : recharge, ressource, portée…
  | { t: 'joueur_mort' } | { t: 'reapparait' } | { t: 'ralenti'; dur: number; scale: number }
  | { t: 'casse'; i: number; asset: string; pos: Vec3 }     // objet de décor brisé (DungeonData.breakables)
  | { t: 'foudre'; pos: Vec3 } | { t: 'coffre'; pos: Vec3; id: string } | { t: 'porte'; id: string; open: boolean };

export interface Drop { id: number; pos: Vec3; item?: Item; gold?: number; consumable?: { id: string; n: number }; at: number;
  /** objet de quête au sol : ramassé en marchant dessus, icon = clé d'icône */
  quest?: { id: string; obj: number; name: string; icon: string } }

// ───────────── Ordres venus de l'interface (sim.cmd)
export type Command =
  | { t: 'equiper'; uid: string; slot?: Slot } | { t: 'desequiper'; slot: Slot } | { t: 'jeter'; uid: string }
  | { t: 'vendre'; uid: string } | { t: 'vendre_rebut'; max: Rarity } | { t: 'acheter'; index: number } | { t: 'ameliorer'; uid: string }
  | { t: 'transmo'; slot: Slot; model: string | null } | { t: 'consommer'; id: string }
  | { t: 'talent'; id: string } | { t: 'talents_reset' } | { t: 'barre'; index: 0 | 1 | 2 | 3; ability: string }
  | { t: 'quete_accepte'; id: string } | { t: 'quete_rend'; id: string; choice?: number } | { t: 'quete_abandon'; id: string } | { t: 'quete_suit'; id: string | null }
  | { t: 'entrer'; dungeon: DungeonId; heroic?: boolean; tier?: number } | { t: 'sortir' } | { t: 'voyager'; poi: string }
  | { t: 'reapparaitre' } | { t: 'monture'; mount: 'cheval' | 'dragon' } | { t: 'monture_look'; mount: 'cheval' | 'dragon'; look: string }
  | { t: 'verrouiller'; uid: string } | { t: 'ranger'; uids: string[] } | { t: 'monture_prend'; look: string };   // fenêtres du sac et de l'écurie (src/ui/panels/ordres.ts)
export interface CmdResult { ok: boolean; why?: string }

// ───────────── Lieu courant : relief, collisions, visibilité (monde ouvert ou donjon)
export interface Space {
  id: 'monde' | DungeonId;
  heightAt(x: number, z: number): number;              // sol marchable
  waterAt(x: number, z: number): number;               // altitude de l'eau, -Infinity sinon
  /** pousse le cylindre hors des obstacles, modifie p ; renvoie true si touché */
  collide(p: Vec3, radius: number, height: number): boolean;
  /** vrai si rien ne coupe la ligne (yeux à 1,5 m déjà inclus par l'appelant) */
  sight(a: Vec3, b: Vec3): boolean;
  /** distance libre depuis a dans la direction d (normalisée), max m : sert à la caméra */
  ray(a: Vec3, d: Vec3, max: number): number;
}

// ───────────── Progression du joueur (sauvegardée)
export interface PlayerState {
  name: string; cls: ClassId; race: RaceId; sex: Sex; look: { skin: number; hair: number; hairColor: string; eyes: string; beard?: number };
  level: number; xp: number; gold: number; bag: Item[]; bagSize: number; equip: Partial<Record<Slot, Item>>;
  transmo: Partial<Record<Slot, string>>; looks: string[];                  // modèles débloqués
  consumables: Record<string, number>; talents: Record<string, number>; bar: [string, string, string, string];
  quests: Record<string, { state: 'active' | 'prete' | 'rendue'; counts: number[] }>; tracked: string | null;
  discovered: string[]; waypoints: string[]; opened: string[];               // coffres
  mounts: { cheval: string | null; dragon: string | null; looks: string[] };
  codex: Record<string, { kills: number; best: Rank }>; bosses: Record<string, { kills: number; heroic: number; bestUnder: number; bestTime: number }>;
  faille: number; pity: { rare: number; ultra: number; legendaire: number };
  pos: Vec3; yaw: number; time: number; playtime: number; stats: Record<string, number>;   // compteurs libres (morts, parades…)
  /** étal du marchand (src/sim/shop.ts) : renouvelé quand playtime dépasse until */
  shop?: { until: number; level: number; stock: { item?: Item; consumable?: { id: string; n: number }; price: number; sold?: boolean; rachat?: boolean }[] };
}
