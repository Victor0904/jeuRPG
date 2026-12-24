"""TABLE DES ICÔNES : une recette par clé (syntaxe dans peintre.py). « =clé » reprend l'image d'une autre clé.
Chaque sort, talent et statut est choisi à la main d'après son nom et son effet ; deux clés d'une même classe ne se ressemblent pas."""

def bloc(prefixe, txt):
    r = {}
    for l in txt.strip().splitlines():
        l = l.split(' #')[0].strip()
        if l and l[0] != '#': k, v = l.split(None, 1); r[prefixe + k] = v
    return r

RECETTES = {}
A = lambda prefixe, txt: RECETTES.update(bloc(prefixe, txt))

# ═════════════ GUERRIER
A('sort/', '''
gue_balafre   sang:vitesse; quick-slash sang s1.3 e4; @epee_2 s1.02 x.47 y.53; +gouttes
gue_belier    physique:vitesse; ram-profile os p:cuir s1.2 x.53 y.52; +etincelles
gue_ost       sang:rayons; sonic-shout os p:sang s1.12; +poussiere +etincelles
gue_ronde     physique:volute; spinning-blades acier s1.1; +tour +etincelles
gue_muraille  physique:sol; defensive-wall pierre p:pierre s1.25 y.46 z1.2; @bouclier_2 s.92 y.55; +lueur:.36,.3
gue_brise     physique:halo; broken-shield fer p:cuir s1.02 r6; +eclats:acier
gue_curee     sang:fumee; death-skull os p:encre s.95 x.6 y.58; @hache2m_3 s1.35 x.4 y.42; +gouttes
gue_chute     physique:rayons; boot-stomp fer h-90,.16:pierre s1.12; +eclats
gue_refus     sang:rayons; life-support chair p:sang s1.08; +lueur:.35,.35
gue_maree     sang:volute; wave-crest sang p:sang s1.24; +gouttes
''')
A('talent/', '''
gue_t_sangchaud  sang:flammes; droplets sang s1.02; +braises
gue_t_gourmande  sang:halo; blade-bite os k2:acier p:encre s1.08; +gouttes
gue_t_plaies     sang:nu; triple-scratches sang s1.2 e2; +gouttes
gue_t_ivresse    laiton:volute; beer-horn os s1.05 h90,.12:or; +lueur
gue_t_moisson    sang:pluie; scythe acier k2:bois s1.15; +gouttes
gue_t_quartier   sang:nuit; executioner-hood tissu p:encre s1.1
gue_t_bain       sang:halo; @epee_4 r135 s1.15 y.34; splash sang s1.35 y.62; +gouttes
gue_t_ecu        laiton:volute; vibrating-shield laiton p:acier s1.1; +lueur:.5,.35
gue_t_riposte    physique:vitesse; @bouclier_3 s.95 x.36 y.44; @epee_2 s1.05 x.6 y.56; +etincelles
gue_t_pointes    physique:halo; spiked-shield fer p:noir s1.12; +etincelles
gue_t_pommeau    physique:rayons; @epee_2 s2.1 r180 x.16 y.86; +etincelles +lueur:.62,.4
gue_t_ecorce     physique:halo; layered-armor fer p:noir s1.12
gue_t_defi       sang:rayons; mailed-fist fer p:cuir s1.05; +etincelles
gue_t_citadelle  laiton:rayons; stone-tower pierre p:pierre s1.08 y.53; +poussiere
gue_t_allonge    physique:vitesse; steeltoe-boots cuir s1.05; +poussiere
gue_t_os         sang:halo; broken-bone os s1.15; +eclats:os
gue_t_onde       physique:sol; quake-stomp cuir s1.12 h-90,.15:pierre; +eclats
gue_t_breche     physique:halo; broken-wall pierre p:encre s1.18; +eclats
gue_t_charroi    laiton:vitesse; charging-bull cuir h-90,.33:pierre s1.12; +poussiere
gue_t_sillon     feu:sol; earth-spit pierre p:lave s1.18 y.55; +poussiere
gue_t_avalanche  physique:pluie; falling-rocks pierre s1.15; +eclats
''')
# ═════════════ VOLEUR
A('sort/', '''
vol_surin     sang:fumee; @dague_2 s1.2 x.47 y.53; +entaille:-150 +gouttes
vol_orgue     laiton:rayons; spiral-thrust acier s1.15; +lueur:.8,.8 +etincelles
vol_fiole     nature:fumee; poison-bottle verre p:venin s1.05 r-10; +gouttes:venin
vol_pas       ombre:fumee; hooded-assassin suie s1.12; +poussiere
vol_rideau    ombre:fumee; smoke-bomb argent p:suie s1.12; +poussiere
vol_fil       sang:nuit; maison/garrot argent k2,3:bois s1.12; +gouttes
vol_ronde     physique:volute; daggers acier h-90,-.16:acier s1.05; +tour
vol_contrat   ombre:halo; scroll-unfurled parchemin s1.08 x.46; @dague_4 s.85 r90 x.6 y.45; +gouttes
vol_sangfroid givre:nuit; ninja-mask noir p:peau s1.08; +neige
vol_mille     sang:volute; @dague_4 s1. x.4 y.46; @dague_3 f s1. x.6 y.46; +entailles +gouttes
''')
A('talent/', '''
vol_t_enduit    nature:halo; dripping-blade acier k2,4,5:venin s1.15; +gouttes:venin
vol_t_vitriol   nature:rayons; bubbling-flask verre p:venin s1.05; +gouttes:venin
vol_t_virulence nature:fumee; skull-crossed-bones os p:venin s1.08; +poussiere
vol_t_garrot    nature:nuit; maison/garrot venin k2,3:cuir s1.12 r40; +gouttes:venin
vol_t_contagion nature:volute; poison-gas venin p:encre s1.12; +poussiere
vol_t_antidote  nature:halo; snake-tongue feuille p:venin s1.12
vol_t_noir      ombre:volute; vile-fluid ombre p:venin s1.12; +gouttes:venin
vol_t_nuque     sang:halo; backstab suie k2,3:acier s1.12; +gouttes
vol_t_semelles  ombre:nuit; leather-boot cuir s1.08; +poussiere
vol_t_dents     givre:cristal; sharp-smile glace p:encre s1.1; +neige
vol_t_suie      ombre:nuit; dust-cloud argent s1.15; +poussiere
vol_t_occasion  laiton:nuit; eye-target or p:encre s1.12; +lueur:.62,.4
vol_t_double    ombre:halo; tied-scroll parchemin s.86 x.4 y.38; tied-scroll parchemin s.86 x.6 y.63; +gouttes
vol_t_ombre     ombre:fumee; two-shadows ombre s1.12; +poussiere
vol_t_poignet   physique:halo; sword-brandish peau k2:acier k3:or s1.12; +etincelles
vol_t_orgue     laiton:rayons; dagger-rose acier k2,4,9:tissu k3,7,10:feuille s1.12; +lueur
vol_t_cadence   laiton:volute; metronome bois p:cuir s1.08
vol_t_contre    physique:vitesse; sword-clash acier s1.15; +etincelles +lueur:.5,.5
vol_t_salut     laiton:halo; robin-hood-hat feuille s1.1; +lueur
vol_t_garde     physique:halo; crossed-sabres acier h-90,.18:or s1.1; +lueur
vol_t_maitre    laiton:rayons; @epee_4 s1.08; @epee_4 f s1.08; +lueur:.5,.42 +poussiere
''')
# ═════════════ MAGICIEN
A('sort/', '''
mag_brandon   feu:halo; burning-dot flamme s1.15; +braises
mag_echarde   givre:vitesse; crystal-bars glace r-48 s1.15; +neige
mag_saut      arcane:volute; teleport arcane s1.12; +poussiere
mag_couronne  givre:cristal; frozen-ring glace s1.15; +neige
mag_puits     arcane:nuit; vortex arcane p:encre s1.15; +poussiere
mag_tisons    feu:pluie; burning-meteor flamme s.5 x.74 y.26 e0; burning-meteor flamme s.56 x.3 y.36 e0; burning-meteor lave s.86 x.6 y.66 e0; +braises
mag_rayon     arcane:halo; prism argent p:arcane s1.12; +lueur:.35,.52
mag_manteau   givre:cristal; cloak glace p:glace s1.12; +neige
mag_resonance arcane:rayons; resonance arcane s1.12; +lueur:.5,.5
mag_astre     feu:rayons; burning-meteor lave s1.25; +braises +eclats:pierre
''')
A('talent/', '''
mag_t_souffre   feu:halo; fire-spell-cast peau k2,3,4:flamme s1.12; +braises
mag_t_mains     feu:flammes; hand lave s1.08; +braises
mag_t_bouffee   feu:volute; fluffy-flame flamme s1.1
mag_t_braises   feu:nuit; burning-embers flamme s1.12; +braises
mag_t_retour    feu:volute; flame-spin flamme s1.15; +braises
mag_t_cendre    feu:fumee; fire-silhouette suie p:lave s1.12; +braises
mag_t_brasier   feu:flammes; ifrit lave s1.15; +braises
mag_t_morsure   givre:cristal; bestial-fangs glace p:encre s1.1; +neige
mag_t_aiguilles givre:vitesse; ice-spear glace s1.15; +neige
mag_t_verglas   givre:sol; snowflake-2 glace s1.12; +neige
mag_t_quatrieme givre:rayons; ice-bolt glace s1.15; +neige
mag_t_banquise  givre:halo; icebergs glace p:eau s1.12
mag_t_cuirasse  givre:cristal; ice-shield glace p:eau s1.08; +eclats:glace
mag_t_zero      givre:rayons; frozen-orb glace p:encre s1.1; +neige +lueur:.5,.5
mag_t_acuite    arcane:halo; semi-closed-eye arcane p:suie s1.12; +lueur:.5,.45
mag_t_sources   arcane:nuit; droplet-splash eau s1.15; +poussiere
mag_t_contraste arcane:halo; triorb arcane k1:glace k2:lave k3:arcane s1.12
mag_t_horizon   arcane:nuit; ringed-planet ombre k2:or s1.12; +poussiere
mag_t_prisme    arcane:rayons; cut-diamond verre p:arcane s1.1; +lueur
mag_t_repli     arcane:volute; return-arrow arcane s1.1
mag_t_triade    arcane:rayons; burning-dot flamme s.62 x.3 y.36 r200; ice-bolt glace s.62 x.7 y.36; rolling-energy arcane s.62 x.5 y.7; +lueur:.5,.47
''')
# ═════════════ DÉMONISTE
A('sort/', '''
dem_lepre     ombre:fumee; infested-mass ombre p:venin s1.15
dem_trait     ombre:vitesse; evil-comet ombre p:encre s1.2; +poussiere
dem_pacte     feu:halo; imp-laugh rubis p:encre s1.12; +braises
dem_soif      sang:volute; jeweled-chalice argent p:sang s1.02; +gouttes
dem_masque    ombre:rayons; trap-mask os p:encre s1.1
dem_contagion ombre:volute; goo-explosion ombre p:venin s1.12; +gouttes:venin
dem_comete    feu:vitesse; fire-ray flamme s1.3; death-skull os p:encre s.46 x.66 y.64; +braises
dem_cercle    ombre:runes; pentacle ombre s.98 i
dem_dime      sang:halo; stigmata peau k2:sang s1.12; +gouttes
dem_porte     ombre:nuit; vortex venin s.6 y.6; dungeon-gate pierre s1.15; +braises
''')
A('talent/', '''
dem_t_moisi       ombre:halo; mushrooms-cluster ombre p:venin s1.1; +poussiere
dem_t_haleine     nature:fumee; goo-skull venin p:encre s1.1; +gouttes:venin
dem_t_agonie      ombre:halo; empty-hourglass os p:ombre s1.05
dem_t_langueur    ombre:nuit; manacles fer s1.1
dem_t_glaneur     ombre:rayons; grim-reaper suie p:encre s1.12; +poussiere
dem_t_gorgee      sang:halo; pouring-chalice argent p:sang s1.12; +gouttes
dem_t_grandmal    ombre:rayons; plague-doctor-profile cuir p:encre s1.12; +poussiere
dem_t_gages       laiton:halo; receive-money peau k2,3,4:or s1.12; +lueur
dem_t_clauses     feu:halo; scroll-quill parchemin k2:plume s1.1
dem_t_festin      sang:halo; meat chair k2,3:os s1.12; +gouttes
dem_t_deuxieme    feu:fumee; imp-laugh rubis p:encre s.72 x.35 y.38; imp-laugh rubis p:encre s.72 x.66 y.64; +braises
dem_t_fouet       sang:volute; whip cuir s1.12; +etincelles
dem_t_chair       ombre:halo; voodoo-doll tissu p:cuir s1.12
dem_t_seigneur    feu:rayons; devil-mask rubis p:encre s1.12; +braises
dem_t_impie       feu:fumee; burning-skull flamme p:encre s1.1; +braises
dem_t_mainsure    ombre:halo; evil-hand ombre s1.15
dem_t_sillage     feu:vitesse; fire-dash flamme s1.12; +braises
dem_t_dime        sang:nuit; sacrificial-dagger acier h135,.08:or s1.1; +gouttes
dem_t_fracture    feu:halo; skull-crack os p:lave s1.12; +eclats:os
dem_t_grandcercle ombre:runes; pentagram-rose ombre s1.08 i; +poussiere
dem_t_nuee        ombre:volute; spectre esprit s.66 x.32 y.3; spectre esprit f s.6 x.71 y.42; spectre esprit s.66 x.4 y.73; +poussiere
''')
# ═════════════ PRÊTRE
A('sort/', '''
pre_semonce  sacre:rayons; enlightenment lumiere k2:parchemin k3:cuir s1.12; +poussiere
pre_onction  sacre:rayons; drop ambre s1.; +lueur:.4,.6 +poussiere
pre_verdict  sacre:rayons; scales or s1.1; +lueur:.5,.2
pre_voeu     sacre:halo; bell-shield ivoire k2:lumiere s1.08; +poussiere
pre_psaume   ombre:flammes; burning-book ombre p:encre s1.12
pre_dalle    sacre:rayons; gothic-cross or s1.16 i; +lueur:.5,.5 +poussiere
pre_cloitre  sacre:nuit; silenced ivoire p:encre s1.08
pre_hampe    sacre:vitesse; sun-spear lumiere k2,3,4:or s1.15
pre_miroir   sacre:halo; mirror-mirror or k2,3,4,5:argent p:verre s1.08; +lueur:.4,.35
pre_zenith   sacre:rayons; heraldic-sun or p:lumiere s1.22; +poussiere
''')
A('talent/', '''
pre_t_voix       sacre:volute; ringing-bell or s1.1; +lueur:.45,.35
pre_t_souffle    sacre:nuit; meditation ivoire s1.1; +poussiere
pre_t_aube       sacre:pluie; sunrise or p:tissu s1.08; +lueur:.5,.45
pre_t_paume      sacre:rayons; magic-palm peau p:lumiere s1.1
pre_t_refraction sacre:vitesse; beam-wake lumiere s1.15; +lueur:.25,.25
pre_t_matin      sacre:halo; sun lumiere p:or s1.1
pre_t_midi       sacre:rayons; sun-priest or p:tissu s1.12; +poussiere
pre_t_albatre    sacre:halo; templar-shield ivoire p:or s1.08; +lueur
pre_t_parvis     sacre:sol; greek-temple ivoire p:or s1.05 y.48
pre_t_epines     sacre:rayons; crown-of-thorns or s1.15; +lueur
pre_t_interieur  sacre:halo; inner-self ivoire p:lumiere s1.12; +poussiere
pre_t_foi        sacre:halo; ankh or s1.08; +lueur
pre_t_refuge     sacre:cristal; heart-shield or p:chair s1.08
pre_t_cathedrale sacre:rayons; byzantin-temple ivoire p:or s1.15; +poussiere
pre_t_encre      ombre:halo; quill-ink ombre k2:verre k3:or s1.1; +gouttes:venin
pre_t_incipit    ombre:halo; open-book parchemin p:ombre s1.15; +poussiere
pre_t_aveux      ombre:rayons; imprisoned os s1.12
pre_t_nourrice   ombre:volute; bleeding-heart ombre p:sang s1.12
pre_t_litanie    ombre:rayons; prayer-beads ivoire s1.15
pre_t_profond    ombre:nuit; doorway pierre p:encre s1.12
pre_t_eclipse    ombre:rayons; eclipse-flare lumiere p:encre s1.2; +poussiere
''')
# ═════════════ SYLVARQUE
A('sort/', '''
syl_trait    nature:vitesse; winged-arrow plume k3:acier s1.15; +poussiere
syl_loup     temps:fumee; wolf-head esprit p:suie s1.18; +poussiere
syl_ronces   nature:sol; heavy-thorny-triskelion ronce s1.15
syl_volee    physique:vitesse; maison/fleche acier k1:bois k3,4,5:feuille r-28 s1. x.4 y.52; maison/fleche acier k1:bois k3,4,5:feuille r28 s1. x.55 y.62; maison/fleche acier k1:bois k3,4,5:feuille s1.05 x.5 y.5; +etincelles
syl_bond     nature:rayons; goat fourrure p:cuir s1.15; +poussiere
syl_racine   nature:vitesse; thorned-arrow ronce h-45,.12:acier s1.18; +poussiere
syl_meute    nature:nuit; wolf-howl fourrure p:suie s1.12
syl_seve     nature:halo; linden-leaf feuille s1.12; drop ambre s.55 x.6 y.64; +poussiere
syl_oeil     nature:pluie; eagle-head plume p:cuir s1.18; +lueur:.58,.33
syl_chasse   givre:fumee; wolf-head esprit f s.9 x.36 y.4; hunting-horn os k2,5:or k3,4:cuir s.82 x.6 y.68; +neige
''')
A('talent/', '''
syl_t_oeilclair nature:halo; beast-eye ambre p:encre s1.15; +lueur:.4,.35
syl_t_corde     physique:halo; @arc_3 s1.9 x.58 y.42; +lueur
syl_t_lointain  nature:nuit; bullseye bois p:tissu s1.12
syl_t_souffle   nature:halo; high-shot bois k3:acier s1.12
syl_t_ricochet  physique:vitesse; divert acier s1.12; +etincelles
syl_t_percant   nature:rayons; eagle-emblem ambre s1.12; +lueur:.5,.3
syl_t_plume     nature:rayons; two-feathers plume k2:fer s1.12; +poussiere
syl_t_soudee    nature:halo; paw fourrure p:cuir s1.1
syl_t_peau      nature:halo; animal-hide cuir s1.12; wolf-head fourrure s.52 y.52
syl_t_crocs     sang:halo; saber-tooth ivoire p:chair s1.08; +gouttes
syl_t_flair     nature:halo; sniffing-dog fourrure s1.12; +poussiere
syl_t_ordre     nature:vitesse; pointing cuir s1.1
syl_t_louve     nature:nuit; wolf-head esprit f s.92 x.62 y.38; wolf-head fourrure p:suie s.98 x.42 y.62
syl_t_coeur     nature:rayons; paw-heart chair p:fourrure s1.1; +poussiere
syl_t_amere     nature:halo; vine-leaf venin s1.15; +gouttes:venin
syl_t_epines    nature:halo; light-thorny-triskelion ronce s1.18
syl_t_barbes    nature:vitesse; barbed-arrow ronce h-45,.05:venin s1.15; +gouttes:venin
syl_t_profondes nature:sol; tree-roots bois s1.12
syl_t_semis     nature:halo; plant-seed feuille k1:bois s1.12; +poussiere
syl_t_ecorce    nature:halo; tree-face bois p:ronce s1.12
syl_t_foret     nature:rayons; shambling-mound bois p:feuille s1.15; +poussiere
''')
# ═════════════ FORGERUNE
A('sort/', '''
for_frappe  feu:rayons; @marteau2m_3 s1.45 r55 x.4 y.36; +braises +lueur:.62,.66 +etincelles
for_trempe  givre:fumee; metal-bar lave r-50 s.82 x.52 y.34; water-splash eau s1.18 y.63; +gouttes:eau
for_rune    feu:runes; maison/rune1 pierre p:lave s1.02; +braises
for_fonte   physique:halo; chest-armor noir p:fer s1.12; +lueur
for_lingot  feu:flammes; metal-bar lave s1.15; +braises
for_enclume physique:sol; anvil noir s1.12 r-10 y.46 e10; +eclats
for_ancrage feu:runes; anchor laiton s.98; +braises
for_souffle feu:flammes; furnace noir p:lave s1.08; +braises
for_alliage laiton:volute; foundry-bucket fer p:lave s1.12; +etincelles
for_coeur   feu:rayons; heart-organ lave s1.12; +braises +eclats:pierre
''')
A('talent/', '''
for_t_braise    feu:nuit; flame lave s1.08; +braises
for_t_soufflet  feu:halo; bellows cuir k2:laiton k3,4,5:bois s1.12; +braises
for_t_fusion    feu:halo; melting-metal fer p:lave s1.12; +etincelles
for_t_cuir      feu:flammes; leather-armor cuir p:lave s1.08; +braises
for_t_attise    feu:halo; anvil-impact noir k2:fer k3:flamme s1.12; +etincelles
for_t_vapeur    givre:fumee; steam-blast argent s1.15; +pluie
for_t_rougeblanc feu:rayons; @epee2m_leg s1.15; +braises +lueur:.7,.3
for_t_burin     laiton:halo; chisel acier k2:bois k5,6:laiton s1.12; +poussiere
for_t_pierre    laiton:halo; stone-tablet pierre s1.12 e9
for_t_ecriture  laiton:rayons; stone-crafting fer s1.1; +etincelles
for_t_jumelle   feu:halo; maison/rune1 pierre p:lave s.74 x.36 y.38; maison/rune2 pierre p:flamme s.74 x.65 y.64; +braises
for_t_marge     laiton:halo; bookmarklet parchemin p:cuir s1.12
for_t_paix      sacre:runes; peace-dove ivoire s1.05; +poussiere
for_t_oeuvre    laiton:rayons; gear-hammer or p:lave s1.12; +braises
for_t_epaisse   physique:halo; lamellar fer p:noir s1.15
for_t_levier    physique:rayons; biceps peau k2,3:fer s1.12; +etincelles
for_t_lourde    physique:pluie; anvil fer s1.1 r14 e12 y.52; +eclats
for_t_rivets    laiton:halo; nails fer s1.1; +etincelles
for_t_rebond    laiton:vitesse; hammer-drop fer s1.12; +etincelles
for_t_coquille  feu:fumee; turtle-shell pierre p:lave s1.08; +braises
for_t_pilon     feu:sol; @marteau2m_4 r96 s1.3 x.42 y.42; +eclats +braises +lueur:.62,.68
''')
# ═════════════ CHRONOLAME
A('sort/', '''
chr_entaille temps:halo; @epee_3 s1.02 x.46 y.54; +entailles
chr_pas      temps:vitesse; dodging temps s1.15
chr_sablier  temps:fumee; hourglass laiton p:temps r14 s1.; +eclats:verre
chr_rappel   temps:volute; backward-time temps s1.08; +poussiere
chr_salve    temps:vitesse; sword-array acier s1.18; +poussiere
chr_stase    temps:halo; time-trap laiton p:temps s1.1
chr_image    temps:fumee; shadow-follower temps s1.12
chr_aiguille temps:runes; heavy-timer acier s1.12; +lueur
chr_avance   temps:rayons; stopwatch laiton p:ivoire s1.05
chr_minuit   temps:nuit; clockwork or p:encre s1.18; +poussiere +lueur:.5,.5
''')
A('talent/', '''
chr_t_trace      temps:volute; @epee_3 s1.02 x.44 y.52 o.45; @epee_3 s1.08 x.58 y.5; +entailles
chr_t_encoche    temps:vitesse; serrated-slash argent s1.2; +poussiere
chr_t_retard     temps:nuit; time-bomb noir p:ivoire s1.05; +etincelles
chr_t_image      temps:halo; two-shadows temps s1.15
chr_t_cadran     temps:runes; solar-time or p:temps s1.05
chr_t_retour     temps:volute; echo-ripples temps s1.15
chr_t_troisfois  temps:rayons; triple-scratches temps s1.2; +poussiere
chr_t_avanthier  temps:halo; leather-armor cuir p:suie s1.12
chr_t_sable      laiton:halo; sands-of-time or p:verre s1.05; +poussiere
chr_t_dette      temps:nuit; pay-money peau k2,3,4,5:or s1.12
chr_t_interets   temps:halo; coins or s1.12; +lueur
chr_t_croisee    temps:runes; cross-flare temps s1.05
chr_t_seconde    temps:rayons; extra-time laiton p:temps s1.15
chr_t_creancier  temps:fumee; pocket-watch or p:ivoire s1.08; +lueur
chr_t_legere     temps:halo; feather plume s1.15
chr_t_grappille  temps:fumee; grab peau s1.1; +poussiere
chr_t_allure     temps:vitesse; wingfoot plume p:cuir s1.12
chr_t_foulee     temps:vitesse; sprint temps s1.15; +poussiere
chr_t_essouffle  temps:halo; lungs chair s1.1; +poussiere
chr_t_tournis    temps:volute; spinning-top laiton s.98
chr_t_pointe     temps:rayons; fast-arrow lumiere s1.2; +poussiere
''')
# ═════════════ ARMES : les vrais modèles du jeu
A('sort/', '''
epee_1       physique:halo; @epee_1 s1.02 x.47 y.53; +entaille
epee_2       physique:halo; @epee_2 f s1.02 x.53 y.53; +entaille:10
epee_3       physique:vitesse; @epee_2 r-20 s1.2 x.46 y.52; +etincelles
epee_4       physique:halo; @epee_3 s1.06; +entailles
epee_lourde  physique:rayons; @epee_3 r45 s1.12 x.48; +entaille:-60
epee_charge  laiton:rayons; @epee_4 s1.15; +lueur:.72,.28 +etincelles
epee_art     physique:volute; wind-slap argent s1.2 o.85; @epee_4 r25 s1.02; +poussiere
masse_1      physique:halo; @masse_2 s1.15; +entaille
masse_2      physique:halo; @masse_2 f s1.15; +entaille:10
masse_3      physique:sol; @masse_3 r90 s1.2 y.42; +eclats
masse_lourde physique:vitesse; @masse_3 r30 s1.2; +etincelles
masse_charge laiton:rayons; @masse_4 s1.2; +etincelles +lueur:.7,.3
masse_art    laiton:volute; ringing-bell or s.95 x.44 y.44; @masse_4 s1. x.6 y.6; +lueur:.55,.5
dague_1      physique:halo; @dague_1 s1.12; +entaille
dague_2      physique:halo; @dague_2 f s1.12; +entaille:10
dague_3      physique:vitesse; @dague_3 s1.15 r-35; +entaille:-120
dague_4      physique:halo; @dague_3 s1.05; @dague_3 f s1.05; +etincelles
dague_lourde physique:vitesse; @dague_4 r90 s1.2; +etincelles
dague_charge sang:vitesse; @dague_4 r45 s1.2; +gouttes
dague_art    physique:rayons; @dague_2 r-40 s.85 x.32 y.5; @dague_2 r40 s.85 x.68 y.5; @dague_2 s.95 y.45; +poussiere
epee2m_1     physique:halo; @epee2m_2 s1.1; +entaille
epee2m_2     physique:halo; @epee2m_2 f s1.1; +entaille:10
epee2m_3     physique:pluie; @epee2m_3 r135 s1.15; +etincelles
epee2m_lourde physique:volute; @epee2m_3 r45 s1.15; +entaille:-90
epee2m_charge laiton:halo; @epee2m_4 s1.1; +tour +etincelles
epee2m_art   physique:volute; @epee2m_4 r-20 s1.08; +tour:40 +entailles
hache2m_1    physique:halo; @hache2m_1 s1.2; +entaille
hache2m_2    physique:halo; @hache2m_2 f s1.2; +entaille:10
hache2m_3    sang:halo; @hache2m_2 r60 s1.25 x.45 y.42; +gouttes
hache2m_lourde physique:volute; @hache2m_3 r25 s1.22; +entaille:-100
hache2m_charge laiton:rayons; @hache2m_4 s1.25; +gouttes +lueur:.72,.3
hache2m_art  sang:sol; @hache2m_4 r85 s1.25 x.44 y.4; +eclats +gouttes
marteau2m_1  physique:halo; @marteau2m_1 s1.2; +entaille
marteau2m_2  physique:halo; @marteau2m_2 f s1.2; +entaille:10
marteau2m_3  physique:sol; @marteau2m_2 r90 s1.25 y.4; +eclats
marteau2m_lourde physique:pluie; @marteau2m_3 r65 s1.25; +etincelles
marteau2m_charge laiton:sol; earth-crack pierre p:lave s1.2 y.68; @marteau2m_4 r90 s1.15 x.42 y.36; +eclats
marteau2m_art feu:sol; earth-spit pierre p:lave s1.25 y.62; @marteau2m_3 r90 s1. x.4 y.32; +eclats
lance_1      physique:vitesse; @lance_1 s1.15; +etincelles
lance_2      physique:vitesse; @lance_2 s1. x.42 y.45; @lance_2 s1. x.6 y.6; +etincelles
lance_3      physique:halo; @lance_2 f s1.1; +entaille:10
lance_4      physique:vitesse; @lance_3 r-15 s1.25; +etincelles
lance_lourde physique:volute; @lance_3 s1.05; +tour
lance_charge laiton:rayons; @lance_4 s1.2; +lueur:.76,.24 +etincelles
lance_art    physique:vitesse; heron plume s.95 x.4 y.46; @lance_4 s1.1 x.6 y.58; +poussiere
baton_1      arcane:halo; @baton_1 s1.15 x.45 y.55; +lueur:.72,.28 +poussiere
baton_2      arcane:halo; @baton_2 f s1.15 x.55 y.55; +lueur:.28,.28 +poussiere
baton_3      foudre:volute; unstable-orb foudre s1.08; +eclairs
baton_lourde arcane:rayons; swirl-ring arcane s1.15; +poussiere
baton_charge arcane:vitesse; comet-spark arcane s1.18; +poussiere
baton_art    arcane:sol; @baton_4 r-45 s1.2 y.42; crystal-growth arcane s.7 y.76; +poussiere +lueur:.5,.25
baguette_1   arcane:halo; @baguette_1 s1.12; +lueur:.75,.25
baguette_2   arcane:halo; @baguette_2 f s1.12; +lueur:.22,.25
baguette_3   arcane:volute; @baguette_3 r25 s1.12; +poussiere
baguette_4   arcane:rayons; laser-sparks arcane s1.15; +poussiere
baguette_lourde arcane:volute; electric-whip arcane s1.2; +poussiere
baguette_charge arcane:vitesse; laser-precision arcane s1.2; +lueur:.62,.62
baguette_art laiton:nuit; @baguette_4 s1. x.45 y.55; +poussiere +braises +etincelles
arc_1        physique:vitesse; @arc_1 s1.6 x.42 y.36; maison/fleche fer k1:bois k3,4,5:plume s1.1; +etincelles
arc_2        physique:vitesse; @arc_2 r180 s1.6 x.58 y.62; maison/fleche fer k1:bois k3,4,5:plume r180 s1.1; +etincelles
arc_3        physique:vitesse; barbed-arrow fer s1.15; +etincelles
arc_lourde   physique:rayons; @arc_4 r60 s1.25; +entaille:-100
arc_charge   laiton:rayons; heavy-arrow bois k2:acier p:suie s1.1; +lueur:.72,.72
arc_art      physique:pluie; arrow-flights fer s1.2; +etincelles
''')
# ═════════════ BOSS, FAMILIERS ET MONSTRES
A('sort/', '''
grolk_appel        laiton:halo; war-pick fer h135,.0:bois s1.15; +etincelles
ossevain_levee     ombre:fumee; raise-skeleton os p:encre s1.12; +poussiere
sylvain_seve       nature:rayons; holy-oak feuille p:bois s1.15; +poussiere
nymvara_cantique   givre:volute; siren eau s1.12; +gouttes:eau
nymvara_noyade     givre:nuit; big-wave eau s1.2; +gouttes:eau
fenrath_hurlement  givre:nuit; wolf-howl fourrure p:encre s1.12; +neige
vulkhar_pacte      feu:runes; fire-ring flamme s1.12 i; +braises
ignaroth_verbe     feu:flammes; dragon-head noir p:lave s1.15; +braises
fam_morsure        temps:fumee; bestial-fangs esprit p:suie s1.12
fam_crachat        =sort/imp_boule
fam_poing          ombre:sol; punch-blast ombre p:encre s1.12
loup_morsure       sang:halo; fangs ivoire s1.05; +gouttes
loup_bond          physique:vitesse; direwolf fourrure s1.12; +poussiere
slime_gifle        nature:halo; gooey-impact venin s1.12; +gouttes:venin
slime_ecrase       nature:sol; splash venin s1.2; +gouttes:venin
gelette_gifle      =sort/slime_gifle
gelette_saut       =sort/slime_ecrase
puglin_gourdin     physique:halo; wood-club bois s1.15; +entaille
puglin_revers      physique:halo; wood-club bois f s1.15; +entaille:10
puglin_caillou     physique:vitesse; rock pierre s1.02; +eclats
mineur_pioche      physique:halo; war-pick fer h135,.0:bois s1.15; +entaille
mineur_seisme      physique:sol; mining pierre s1.15; +eclats
mineur_dynamite    feu:halo; dynamite tissu s1.1; +etincelles
rebouteux_tisane   nature:halo; pestle-mortar bois s1.12; +poussiere
rebouteux_fiole    nature:fumee; fizzing-flask verre p:venin s1.1; +gouttes:venin
rebouteux_recule   physique:vitesse; back-forth fer s1.1
chapardeur_vol     laiton:nuit; robber-hand peau p:suie s1.12
chapardeur_fumee   =sort/vol_rideau
bandit_taille      =sort/epee_1
bandit_estoc       =sort/epee_3
bandit_sable       laiton:fumee; dust-cloud laiton s1.15; +poussiere
arbaletrier_carreau physique:vitesse; crossbow bois s1.12; +etincelles
arbaletrier_volee  physique:pluie; arrow-flights bois s1.18
arbaletrier_repli  physique:vitesse; acrobatic cuir s1.12
guepe_dard         laiton:halo; wasp-sting ambre p:encre s1.12
guepe_pique        laiton:vitesse; bee ambre p:encre s1.12; +poussiere
chauve_croc        sang:nuit; pretty-fangs ivoire p:chair s1.15; +gouttes
chauve_cri         ombre:volute; sonic-screech suie s1.12
squelette_coup     ombre:halo; @epee_1 s1.08; +entaille
squelette_moulinet ombre:volute; @epee_1 r60 s1.08; +tour
garde_taille       ombre:halo; @epee_2 s1.08; +entaille
garde_bouclier     ombre:rayons; @bouclier_1 s1.02; +etincelles
garde_charge       ombre:vitesse; shield-bash fer s1.15; +poussiere
necro_trait        =sort/dem_trait
necro_releve       ombre:sol; raise-zombie suie p:venin s1.15; +poussiere
necro_fosse        ombre:nuit; hasty-grave pierre s1.12; +poussiere
zombie_griffe      nature:nuit; grasping-claws os s1.15; +gouttes
zombie_vomi        nature:fumee; vomiting venin s1.12; +gouttes:venin
imp_boule          feu:vitesse; fireball flamme s1.18; +braises
imp_blink          ombre:rayons; steam suie s1.12; +poussiere
imp_salve          feu:pluie; imp-laugh rubis p:lave s1.12; +braises
araignee_croc      ombre:nuit; spider-face noir p:sang s1.12
araignee_toile     nature:nuit; web-spit argent s1.18
araignee_bond      ombre:halo; hanging-spider noir s1.15
eclosette_croc     =sort/araignee_croc
eclosette_saut     =sort/araignee_bond
veuve_pattes       ombre:vitesse; masked-spider noir p:sang s1.12
veuve_ponte        ombre:halo; egg-clutch ivoire p:venin s1.12
veuve_nappe        nature:nuit; spider-web argent s1.15
veuve_chute        ombre:pluie; long-legged-spider noir s1.15
loupombre_croc     ombre:halo; fangs ivoire s1.05; +gouttes
loupombre_ruee     feu:vitesse; leaf-swirl cuivre s1.15; +poussiere
loupombre_recul    =sort/loup_bond
treant_branche     nature:halo; tree-branch bois s1.12
treant_racines     nature:sol; root-tip bois s1.15; +eclats:bois
treant_marteau     nature:sol; fist bois s1.05; +eclats:bois
mousse_seve        nature:halo; sprout feuille s1.1; +poussiere
mousse_spores      nature:fumee; mushroom-gills venin p:bois s1.12; +poussiere
mousse_epine       nature:vitesse; spine-arrow ronce s1.15
gelambre_gifle     laiton:halo; gooey-impact ambre s1.12
gelambre_flaque    laiton:sol; dripping-honey ambre s1.12
gelambre_ecrase    laiton:sol; splash ambre s1.2
cultiste_trait     arcane:nuit; moon arcane s1.05; +poussiere
cultiste_croissant arcane:volute; moon-claws arcane s1.1
cultiste_hymne     sang:rayons; cultist tissu p:encre s1.12
noye_griffe        nature:nuit; severed-hand esprit s1.12; +gouttes:eau
noye_agrippe       ombre:fumee; monster-grasp suie s1.12; +gouttes:eau
noye_noyade        givre:nuit; drowning eau s1.12; +gouttes:eau
naga_pointe        givre:vitesse; harpoon-trident laiton s1.15; +gouttes:eau
naga_queue         nature:volute; reptile-tail feuille s1.12
naga_lame          givre:halo; splashy-stream eau s1.18; +gouttes:eau
oracle_pluie       givre:pluie; raining eau s1.12
oracle_eau         givre:vitesse; water-bolt eau s1.18
oracle_bulle       givre:nuit; bubbles eau s1.12
oracle_ressac      givre:volute; big-wave eau f s1.18; +gouttes:eau
salamandre_crachat nature:vitesse; goo-spurt venin s1.12; +gouttes:venin
salamandre_mare    nature:sol; acid-blob venin s1.15; +gouttes:venin
salamandre_langue  nature:halo; lizard-tongue chair s1.12
vase_gifle         =sort/slime_gifle
vase_aspire        ombre:volute; vortex suie s1.12
vase_plongeon      nature:nuit; quicksand suie s1.12
glaire_gifle       =sort/slime_gifle
glaire_saut        =sort/slime_ecrase
follet_lueur       foudre:nuit; spark-spirit foudre s1.12; +poussiere
follet_eclat       foudre:rayons; spiky-explosion foudre s1.15
scorpion_pinces    laiton:halo; crab-claw cuivre s1.12
scorpion_dard      nature:halo; scorpion-tail noir s1.12; +gouttes:venin
scorpion_sable     =sort/bandit_sable
ver_morsure        laiton:fumee; worm-mouth chair p:encre s1.12
ver_plonge         laiton:sol; sand-snake cuir s1.12; +poussiere
ver_crachat        laiton:vitesse; falling-rocks pierre s1.12; +eclats
scarabee_mandibule laiton:halo; insect-jaws noir s1.12
scarabee_roule     laiton:vitesse; gold-scarab or p:noir s1.1; +poussiere
braise_explose     feu:rayons; bright-explosion lave s1.18; +braises
braise_ruee        feu:vitesse; scarab-beetle lave s1.12; +braises
momie_poing        ombre:halo; hand-bandage parchemin s1.12
momie_bandelettes  ombre:fumee; bandage-roll parchemin s1.12
momie_malediction  ombre:fumee; mummy-head parchemin p:encre s1.12
embaumeur_onguent  ombre:halo; egyptian-urns laiton s1.12; +poussiere
embaumeur_releve   ombre:rayons; sarcophagus or p:encre s1.12; +poussiere
embaumeur_scalpel  sang:nuit; scalpel acier s1.12; +gouttes
golem_poing        physique:rayons; fist pierre s1.08; +eclats
golem_seisme       physique:sol; earth-crack pierre s1.2; +eclats
golem_roc          physique:vitesse; asteroid pierre s1.12; +eclats
pillard_dague      =sort/dague_4
pillard_croix      sang:halo; crossed-slashes sang s1.2; +gouttes
pillard_mirage     laiton:fumee; two-shadows suie s1.12; +poussiere
pillard_couteau    physique:vitesse; thrown-knife acier s1.15
loupgivre_croc     givre:halo; fangs glace s1.05; +neige
loupgivre_bond     givre:vitesse; direwolf fourrure s1.12; +neige
loupgivre_souffle  givre:fumee; person-in-blizzard glace s1.12; +neige
lycan_griffe       sang:halo; claw-slashes ivoire s1.15; +gouttes
lycan_griffe2      sang:halo; claw-slashes ivoire f s1.15; +gouttes
lycan_eventre      sang:nuit; ragged-wound chair s1.15; +gouttes
lycan_bond         ombre:vitesse; werewolf fourrure s1.12
geant_massue       givre:halo; spiked-bat bois s1.12; +entaille
geant_pietine      givre:sol; stomp fourrure s1.12; +eclats:glace
geant_stalactites  givre:pluie; stalactites glace s1.18; +neige
orc_hache          physique:halo; @hache2m_2 s1.2; +entaille
orc_charge         sang:vitesse; charging-bull noir s1.12; +poussiere
orc_tourbillon     physique:volute; axe-swing fer s1.12; +tour
chaman_esprits     nature:fumee; totem-head bois p:venin s1.12; +poussiere
chaman_ferveur     sang:rayons; djembe cuir s1.12; +poussiere
chaman_foudre      foudre:pluie; power-lightning foudre s1.1; +eclairs
chaman_orage       foudre:nuit; lightning-trio foudre s1.15; +eclairs
esprit_eclat       givre:vitesse; ice-spear glace s1.15; +eclats:glace
esprit_nova        givre:rayons; icicles-aura glace s1.12; +neige
esprit_verglas     givre:sol; frozen-block glace s1.12; +neige
demon_taille       feu:halo; @epee2m_leg s1.08; +entaille
demon_fendoir      feu:pluie; @epee2m_leg r90 s1.12; +braises
demon_charge       feu:vitesse; cavalry noir s1.15; +braises
demon_cercle       feu:runes; heptagram flamme s1. i; +braises
impbraise_boule    feu:vitesse; burning-blobs lave s1.15; +braises
impbraise_saut     feu:rayons; imp lave s1.12; +braises
magma_trait        feu:vitesse; ember-shot lave s1.15; +braises
magma_geyser       feu:sol; eruption lave s1.12; +braises
magma_flaque       feu:sol; lava lave s1.12; +braises
lave_morsure       feu:halo; croc-jaws lave s1.12; +braises
lave_souffle       feu:flammes; fire-breath flamme s1.15; +braises
lave_queue         feu:volute; armadillo-tail noir p:lave s1.12; +braises
precheur_offrande  sang:nuit; heart-organ chair s1.05; +gouttes
precheur_flamme    feu:vitesse; dragon-breath flamme s1.15; +braises
precheur_ferveur   =sort/cultiste_hymne
precheur_bucher    feu:nuit; campfire flamme k2,3,4:bois s1.12; +braises
obsidienne_poing   feu:halo; mailed-fist noir p:lave s1.1; +eclats:noir
obsidienne_eclats  feu:rayons; shatter noir s1.15; +eclats:noir
obsidienne_faille  =talent/gue_t_sillon
mimic_claque       laiton:nuit; mimic-chest bois p:encre s1.12
mimic_langue       laiton:halo; tongue chair s1.12
mimic_pieces       laiton:vitesse; two-coins or s1.12; +lueur
caravanier_baton   physique:halo; wood-stick bois s1.15; +entaille
''')
# ═════════════ STATUTS
A('statut/', '''
saignement     sang:nuit; bleeding-wound sang s1.18; +gouttes
poison         nature:nuit; poison-bottle venin p:encre s1.1
brulure        feu:nuit; flame flamme s1.12; +braises
malediction    ombre:halo; skull-mask ombre p:encre s1.08; +poussiere
electrise      foudre:nuit; power-lightning foudre s1.15; +eclairs
transi         givre:nuit; snowflake-1 glace s1.12
gel            givre:cristal; frozen-body glace p:eau s1.1; +neige
ralenti        ardoise:nuit; snail cuir s1.12
etourdi        laiton:nuit; knocked-out-stars or s1.12
enracinement   nature:nuit; root-tip bois s1.15
peur           ombre:nuit; terror os p:encre s1.08
silence        ardoise:nuit; silenced os p:encre s1.08
affaibli       ardoise:nuit; broken-axe fer s1.12
aveugle        ardoise:fumee; blindfold tissu p:peau s1.12
vulnerable     sang:nuit; cracked-shield fer s1.08; +eclats:fer
armure_fendue  physique:nuit; slashed-shield fer p:cuir s1.08
plaie_infectee nature:nuit; open-wound chair p:venin s1.12; +gouttes:venin
engluer        nature:nuit; sticky-boot cuir s1.12; +gouttes:venin
fige           temps:cristal; frozen-block temps s1.12
rompu          laiton:rayons; shattered-sword acier s1.15; +eclats:acier
enrage         sang:flammes; enrage tissu p:encre s1.12; +braises
bouclier       sacre:halo; sbed/shield laiton s1.05; +lueur:.4,.35
regeneration   nature:rayons; three-leaves feuille s1.12; +poussiere
fortifie       physique:nuit; checked-shield fer p:noir s1.08
hate           laiton:vitesse; wingfoot plume p:cuir s1.12
foulee         nature:vitesse; run cuir s1.12
inarretable    laiton:rayons; buffalo-head cuir s1.12
invulnerable   sacre:rayons; energy-shield lumiere s1.12
furtif         ombre:nuit; cowled suie p:encre s1.12
elan_parfait   laiton:rayons; star-swirl lumiere s1.15; +poussiere
cri_ost        =sort/gue_ost
muraille       =sort/gue_muraille
maree_rouge    =sort/gue_maree
ivresse        =talent/gue_t_ivresse
riposte        =talent/gue_t_riposte
citadelle      =talent/gue_t_citadelle
charroi        =talent/gue_t_charroi
a_l_affut      ombre:nuit; semi-closed-eye ambre p:encre s1.12
ombre_suie     =sort/vol_rideau
contrat        =sort/vol_contrat
contrat_double =talent/vol_t_double
garrot         =sort/vol_fil
sang_froid     =sort/vol_sangfroid
nuque          =talent/vol_t_nuque
cadence        =talent/vol_t_cadence
contraste      =talent/mag_t_contraste
contraste_vif  arcane:rayons; triorb arcane k1:glace k2:lave k3:arcane s1.12; +lueur:.5,.5
manteau_rime   =sort/mag_manteau
resonance      =sort/mag_resonance
bouffee        =talent/mag_t_bouffee
verglas        =talent/mag_t_verglas
lepre          =sort/dem_lepre
agonie         =talent/dem_t_agonie
langueur       =talent/dem_t_langueur
fracture       =talent/dem_t_fracture
cercle_noir    =sort/dem_cercle
dime           =sort/dem_dime
fouet          =talent/dem_t_fouet
fouet_maitre   laiton:volute; whiplash cuir s1.2; +etincelles
grace          =sort/pre_onction
voeu           =sort/pre_voeu
psaume         =sort/pre_psaume
psaume_soin    ombre:rayons; heart-drop ombre p:encre s1.08; +poussiere
miroir         =sort/pre_miroir
zenith         =sort/pre_zenith
foi            =talent/pre_t_foi
midi           =talent/pre_t_midi
proie          nature:nuit; deer-head cuir s1.12; +lueur:.5,.3
flair          =talent/syl_t_flair
ronces         =sort/syl_ronces
racines_profondes =talent/syl_t_profondes
epine          nature:nuit; spine-arrow ronce s1.12; +gouttes:venin
cabri          =sort/syl_bond
hurlement      =sort/syl_meute
seve           =sort/syl_seve
oeil_dessus    =sort/syl_oeil
lointain       =talent/syl_t_lointain
plume          =talent/syl_t_plume
chauffe        feu:nuit; thermometer-hot lave s1.12
surchauffe     feu:rayons; burning-passion lave s1.12; +braises
plaque_fonte   =sort/for_fonte
ancrage        =sort/for_ancrage
alliage        =sort/for_alliage
coeur_volcan   =sort/for_coeur
fusion         =talent/for_t_fusion
ecriture       =talent/for_t_ecriture
paix           =talent/for_t_paix
rivets         =talent/for_t_rivets
plaie_differee =sort/chr_entaille
sablier        =sort/chr_sablier
celerite       temps:vitesse; windy-stripes temps s1.18; +poussiere
tournis        =talent/chr_t_tournis
remanence      =sort/chr_image
temps_avance   =sort/chr_avance
croisee        =talent/chr_t_croisee
paradoxe       temps:volute; infinity temps s1.12; +poussiere
pointe         =talent/chr_t_pointe
elixir_forge   feu:halo; biceps cuivre k2,3:fer s1.12; +braises
elixir_pierre  physique:cristal; stone-block pierre s1.08
elixir_vent    temps:volute; whirlwind esprit s1.12
tourte         =item/tourte
m_toile        =sort/veuve_nappe
m_festin       =sort/chauve_croc
m_ferveur      =sort/chaman_ferveur
m_rage         sang:rayons; angry-eyes rubis s1.2; +braises
m_garde        physique:nuit; @bouclier_1 s1.05
m_enfoui       laiton:sol; dig-hole pierre s1.12; +poussiere
m_bastion      physique:sol; @bouclier_4 s1.05; +lueur
m_meneur       laiton:nuit; rally-the-troops tissu s1.12
m_vengeur      sang:nuit; crossed-axes fer s1.12; +gouttes
m_epines       nature:nuit; spiked-shell ronce s1.12
m_chair        sang:halo; regeneration chair s1.12
m_transi       givre:halo; bestial-fangs glace s1.12; +neige
boss_fissure   laiton:rayons; cracked-disc fer s1.08; +eclats:fer
boss_garde     ombre:nuit; ribcage os p:encre s1.12
sursis         sacre:nuit; half-heart chair s1.08; +lueur:.4,.35
boss_absent    ombre:volute; invisible lumiere s1.1; +poussiere
boss_rage      sang:flammes; daemon-skull rubis p:encre s1.12; +braises
grand_froid    givre:pluie; thermometer-cold glace s1.12; +neige
malediction_royale ombre:rayons; pharoah or p:encre s1.12; +poussiere
''')
# ═════════════ OBJETS : rendus 3D ; le cadre de rareté est posé par l'interface, le fond reste donc neutre
import json, os, glob
_R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); _EQ = os.path.join(_R, 'public', 'assets', 'equipement')
POSE = {'lance': 's1.7 x.36 y.64', 'baton': 's1.42 x.42 y.58', 'arc': 's1.26', 'epee2m': 's1.12', 'hache2m': 's1.14', 'marteau2m': 's1.16', 'baguette': 's1.1', 'masse': 's1.08', 'epee': 's1.08', 'dague': 's1.06', 'cape': 's1.12 y.53', 'bouclier': 's.98', 'orbe': 's.96', 'livre': 's.98'}
POSE_A = {'ceinture': 's1.', 'jambes': 's1.16 y.54', 'pieds': 's.98', 'torse': 's1.34 y.6', 'epaules': 's.94', 'tete': 's.96', 'mains': 's1.', 'poignets': 's.96'}
def objets():
    r = {}; cat = {}
    for f in ('catalogue.armes.json', 'catalogue.armures.json'): cat.update(json.load(open(os.path.join(_EQ, f), encoding='utf8')))
    for m, k in cat.items():
        t = m.split('_')[0]; leg = m.endswith('_leg'); pose = POSE_A.get(k['slot']) if k.get('armor') else POSE.get(t, 's1.')
        r['item/' + m] = f"{'laiton:rayons' if leg else 'ardoise:halo'}; @{m} {pose}" + ('; +poussiere' if leg else '')
        if k.get('armor') or k['slot'] == 'cape': r['neutre/' + m] = r['item/' + m].replace('@' + m, f'@{m}.neutre')          # version sans teinte, colorée à la volée par le jeu
    for m in ('anneau_1', 'anneau_2', 'anneau_3'): r['item/' + m] = f'ardoise:halo; @{m} s.96 v1.5'
    for m in ('cou_1', 'cou_2'): r['item/' + m] = f'ardoise:halo; @{m} s1.36 y.36 v1.6'
    for m in ('cou_3', 'bijou_1', 'bijou_2', 'bijou_3'): r['item/' + m] = f'ardoise:halo; @{m} s.98 v1.45'
    for f in glob.glob(os.path.join(_R, 'assets-src', 'rendus', 'icones', 'pw_*.png')): m = os.path.basename(f)[:-4]; r['item/' + m] = f"laiton:rayons; @{m} {'s1.36 y.36' if m in ('pw_larme', 'pw_lunes') else 's.96'} v1.5; +poussiere"
    return r
RECETTES.update(objets())
A('item/', '''
potion_vie        sang:halo; @potion_vie s.98 v1.35 r8; +lueur:.34,.44
potion_esprit     givre:halo; @potion_esprit s.98 v1.35 r8; +lueur:.32,.42
elixir_forge      feu:flammes; @elixir_forge s.98 v1.35 r8; +braises
elixir_pierre     physique:cristal; @elixir_pierre s.98 v1.35 r8
elixir_vent       temps:volute; @elixir_vent s1. v1.35 r8; +poussiere
tourte            laiton:halo; @tourte s1.04; +lueur:.36,.4
eclat_ambre       laiton:rayons; @eclat_ambre s1. v1.6; +lueur:.52,.28 +poussiere
or                laiton:halo; @or s1.04; +lueur:.4,.3
bourse            laiton:halo; @bourse s1.; +lueur:.66,.72
oeuf_dragon       feu:flammes; @oeuf_dragon s.98 v1.6; +braises
minerai_cuivre    ardoise:sol; @minerai_cuivre s1. v1.6
minerai_ambre     laiton:sol; @minerai_ambre s1. v1.6; +lueur:.4,.4
minerai_vase      nature:sol; @minerai_vase s1. v1.6
minerai_soleil    sang:sol; @minerai_soleil s1. v1.6; +lueur:.42,.42
minerai_givre     givre:sol; @minerai_givre s1. v1.6; +neige
minerai_obsidienne feu:sol; @minerai_obsidienne s1. v1.6; +braises
vide              ardoise:nu; swap-bag cuir s.9 o.35
''')

# ═════════════ INTERFACE : actions et objets de quête, en tableaux peints
A('ui/', '''
roulade       physique:volute; acrobatic peau s1.12; +poussiere
dash          temps:vitesse; fire-dash temps s1.18; +poussiere
saut          physique:pluie; jump-across peau s1.15; +poussiere
monture       laiton:vitesse; horse-head cuir s1.12; +lueur:.36,.3
cheval        laiton:halo; horse-head cuir s1.12
dragon        feu:flammes; dragon-head cuivre s1.15; +braises
interagir     laiton:halo; grab peau s1.12; +lueur
leger         physique:vitesse; @epee_2 s1.08; +entaille
lourd         sang:rayons; @hache2m_2 s1.2; +entaille +etincelles
quete         laiton:halo; scroll-unfurled parchemin s1.1
tablette      physique:sol; stone-tablet pierre p:lave s1.08; +poussiere
plaque        physique:halo; rune-stone laiton p:suie s1.08; +lueur:.36,.3
cloche        laiton:rayons; @pw_cloche s.96; +lueur:.42,.36
champignon    nature:nuit; mushroom-gills tissu k2,3:os s1.12; +poussiere
coffret       laiton:sol; locked-chest bois p:laiton s1.12; +lueur:.5,.52
aleatoire     arcane:halo; dice-six-faces-five os p:encre s1.02 r14 i; +lueur
''')
# transparents : menus, jauges, carte
A('ui/', '''
sac           vide; knapsack cuir p:laiton s1.08 e4
personnage    vide; visored-helm acier p:laiton s1.08 e4
talents       vide; star-formation laiton s1.1 e4
grimoire      vide; spell-book cuir p:parchemin s1.08 e4
quetes        vide; scroll-quill parchemin p:cuir s1.08 e4
codex         vide; daemon-skull os p:encre s1.05 e4
carte         vide; treasure-map parchemin p:cuir s1.08 e4
options       vide; gears laiton s1.08 e4
aide          vide; maison/interrogation laiton s1.04 e5
sauvegarde    vide; hourglass laiton p:verre s1.05 e4
quitter       vide; exit-door bois p:laiton s1.08 e4
manette       vide; gamepad argent p:noir s1.12 e4
clavier       vide; keyboard argent p:noir s1.12 e4
souris        vide; maison/souris argent s1. e5
son           vide; speaker laiton s1.05 e4
muet          vide; speaker-off fer s1.05 e4
image         vide; palette bois p:laiton s1.05 e4
jeu           vide; crossed-swords acier s1.08 e4
transmo       vide; mirror-mirror laiton p:verre s1.08 e4
stats         vide; biceps cuivre s1.05 e4
or            vide; @or s1.12
xp            vide; polar-star ambre s1.05 e4
niveau        vide; rank-3 or s1.02 e4
vie           vide; hearts rubis s1.08 e4
endurance     vide; running-ninja feuille s1.08 e4
ultime        vide; lightning-frequency ambre s1.08 e4
rupture       vide; broken-shield fer s1.05 e4
verrou        vide; crosshair laiton s1.05 e3
cible         vide; archery-target tissu p:os s1.05 e4
parade        vide; sword-clash acier s1.05 e4
mort          vide; death-skull os p:encre s1.05 e4
sang          vide; droplets sang s1.05 e4
combat        vide; crossed-swords acier s1.08 e4
repos         vide; campfire bois k1:flamme s1.08 e4
temps         vide; sands-of-time laiton s1.05 e4
cadenas       vide; padlock laiton p:encre s1.02 e4
cadenas_ouvert vide; padlock-open laiton p:encre s1.02 e4
favori        vide; round-star or s1.05 e4
info          vide; info laiton s1.02 e4
alerte        vide; hazard-sign ambre p:encre s1.05 e4
recherche     vide; magnifying-glass laiton p:verre s1.05 e4
trier         vide; funnel laiton s1.02 e4
jeter         vide; trash-can fer s1.05 e4
recycler      vide; recycle laiton s1.05 e4
vendre        vide; sell-card parchemin p:cuir s1.05 e4
acheter       vide; buy-card parchemin p:cuir s1.05 e4
racheter      vide; coins or s1.05 e4
ameliorer     vide; anvil-impact fer s1.08 e4
equiper       vide; hanger laiton s1.05 e4
enchantement  vide; crystal-shine arcane s1.05 e3
oeil          vide; semi-closed-eye laiton s1.05 e4
butin         vide; open-treasure-chest bois p:laiton s1.08 e4
exclamation   vide; maison/exclamation ambre s1.02 e6
interrogation vide; maison/interrogation ambre s1.02 e6
quete_active  vide; maison/interrogation fer s1.02 e6
objectif      vide; maison/losange ambre s.98 e5
plus          vide; maison/plus laiton s.95 e5
moins         vide; maison/moins laiton s.95 e5
coche         vide; maison/coche feuille s1. e5
croix         vide; maison/croix rubis s.95 e5
mieux         vide; maison/monte feuille s.98 e5
pire          vide; maison/descend rubis s.98 e5
suivant       vide; maison/chevron laiton s.98 e5
precedent     vide; maison/chevron laiton s.98 f e5
joueur        vide; maison/joueur ambre s.95 e5
repere        vide; position-marker rubis s1.05 e4
nord          vide; compass laiton p:noir s1.05 e4
tombe         vide; tombstone pierre s1.05 e4
ennemi        vide; crossed-axes fer s1.05 e4
''')
A('poi/', '''
village    vide; village tissu k1:tissu s1.08 e4
capitale   vide; castle pierre s1.08 e4
donjon     vide; dungeon-gate fer p:encre s1.05 e4
mine       vide; mine-wagon bois p:laiton s1.08 e4
autel      vide; stone-tower temps s1.08 e4
camp       vide; camping-tent cuir s1.08 e4
ruines     vide; ancient-ruins pierre s1.08 e4
tour       vide; guarded-tower pierre s1.08 e4
champion   vide; horned-helm acier p:encre s1.05 e4
panorama   vide; binoculars laiton p:verre s1.05 e4
coffre     vide; locked-chest bois p:laiton s1.08 e4
faille     vide; magic-portal arcane s1.05 e3
''')
A('pnj/', '''
quete      =ui/exclamation
marchand   vide; shopping-bag cuir p:laiton s1.05 e4
forge      vide; anvil fer s1.08 e4
transmo    =ui/transmo
ecurie     vide; horseshoe fer s1.05 e4
garde      vide; @bouclier_2 s1.
habitant   vide; person parchemin s1.05 e4
failles    =poi/faille
''')
A('rang/', '''
normal     vide; daemon-skull fer p:encre s1. e4
elite      vide; laurels argent s1.08 e4
rare       vide; laurel-crown or s1.05 e4
ultra      vide; crowned-skull rubis p:encre s1.08 e4
boss       vide; imperial-crown or p:tissu s1.08 e4
''')
A('stat/', '''
puissance  =ui/stats
degats     vide; crossed-swords acier s1.08 e4
vie        =ui/vie
armure     vide; checked-shield acier p:noir s1.05 e4
critique   vide; on-target rubis s1.05 e4
degatsCrit vide; pointy-sword acier s1.08 e4
hate       vide; fast-arrow temps s1.05 e4
vitesse    vide; walking-boot cuir s1.08 e4
volDeVie   vide; fangs os p:sang s1.05 e4
reduction  vide; heart-shield fer p:rubis s1.05 e4
soinsRecus vide; health-increase feuille s1.05 e4
endurance  =ui/endurance
rupture    =ui/rupture
chance     vide; clover feuille s1.05 e4
''')
A('vide/', '''
tete       vide; visored-helm fer s1.05 e0 o.62
cou        vide; gem-pendant fer s1.05 e0 o.62
epaules    vide; spiked-shoulder-armor fer s1.05 e0 o.62
cape       vide; cape fer s1.05 e0 o.62
torse      vide; breastplate fer s1.05 e0 o.62
poignets   vide; bracers fer s1.05 e0 o.62
mains      vide; gauntlet fer s1.05 e0 o.62
ceinture   vide; belt fer s1.05 e0 o.62
jambes     vide; armored-pants fer s1.05 e0 o.62
pieds      vide; leg-armor fer s1.05 e0 o.62
anneau1    vide; ring fer s1. e0 o.62
anneau2    vide; big-diamond-ring fer s1. e0 o.62
bijou      vide; crystal-ball fer s1.05 e0 o.62
arme       vide; broadsword fer s1.05 e0 o.62
gauche     vide; round-shield fer s1. e0 o.62
potion     vide; maison/potion_trait fer s1. e0 o.62
sort       vide; polar-star fer s1. e0 o.62
''')
A('ecole/', '''
physique  physique:vitesse; crossed-swords acier s1.12; +etincelles
feu       feu:flammes; small-fire flamme s1.12; +braises
givre     givre:cristal; snowflake-2 glace s1.1; +neige
arcane    arcane:volute; crystal-shine arcane s1.12; +poussiere
ombre     ombre:fumee; shadow-grasp ombre s1.12; +poussiere
sacre     sacre:rayons; sun lumiere s1.12; +lueur
nature    nature:halo; three-leaves feuille s1.1; +poussiere
sang      sang:halo; droplets sang s1.05; +gouttes
foudre    foudre:pluie; lightning-tree foudre s1.12; +eclairs
temps     temps:runes; hourglass laiton p:temps s1.; +poussiere
''')
A('classe/', '''
guerrier    sang:rayons; @bouclier_3 s.86 x.42 y.5; @epee_4 s1.08 x.56 y.5; +etincelles
voleur      ombre:fumee; hood suie p:encre s1.12 y.4; @dague_3 s.8 r-8 x.36 y.68; @dague_3 s.8 r-82 x.66 y.68; +poussiere
magicien    arcane:runes; ringed-planet arcane s.82 x.62 y.36; @baton_2 s1.5 x.4 y.62; +poussiere
demoniste   ombre:flammes; daemon-skull os p:venin s1.1; +braises
pretre      sacre:rayons; angel-wings ivoire s1.15 y.46; ankh or s.72 y.56; +lueur:.5,.4
sylvarque   nature:halo; stag-head os s1.12; +poussiere
forgerune   feu:flammes; anvil noir s1.08 y.62; @marteau2m_3 s1.02 x.5 y.38; +braises
chronolame  temps:runes; hourglass laiton p:temps s.86; @epee2m_3 s1.16 x.52 y.5 o1; +poussiere
''')
A('race/', '''
humain  laiton:halo; visored-helm acier p:laiton s1.1; +lueur
elfe    nature:halo; elf-ear peau s1.12; +poussiere
orque   sang:fumee; orc-head feuille s1.12
''')
A('zone/', '''
valdore       sacre:rayons; wheat or s1.12; +lueur
ambrelune     feu:nuit; oak ambre s1.12; +braises
fangebrume    nature:fumee; swamp ronce s1.12; +poussiere
cendrecarlate laiton:vitesse; desert os s1.12; +etincelles
givrefer      givre:pluie; peaks glace s1.15; +neige
obsidienne    feu:flammes; smoking-volcano noir k2:lave s1.12; +braises
hautebrise    foudre:volute; castle-ruins pierre s1.1; +poussiere
''')
A('meteo/', '''
clair      vide; sun lumiere s1.1 e0
nuit       vide; maison/lune ivoire s1. e4
nuages     vide; maison/nuage fourrure s1.08 e5
brume      vide; fog argent s1.08 e3
pluie      vide; raining eau s1.08 e3
orage      vide; maison/nuage suie s1. y.38 e4; lightning-frequency foudre s.72 y.72 e2
neige      vide; snowing glace s1.08 e3
blizzard   vide; snowflake-2 glace s1.05 e3
sable      vide; sandstorm ambre s1.08 e3
cendres    vide; smoking-volcano noir k2:lave s1.05 e3
aurore     vide; maison/aurore temps s1.05 e0
''')
A('affixe/', '''
ardent      feu:flammes; burning-embers flamme s1.12; +braises
givrant     givre:cristal; frozen-orb glace s1.1; +neige
arcanique   arcane:volute; sunbeams arcane s1.12; +poussiere
meneur      laiton:rayons; rally-the-troops tissu s1.12; +lueur
reflet      ombre:nuit; two-shadows argent s1.12; +poussiere
volatil     laiton:halo; bright-explosion ambre s1.12; +etincelles
bastion     physique:sol; @bouclier_4 s1.02; +lueur
ombrepas    ombre:fumee; cloak-dagger suie k2:acier s1.12; +poussiere
foudroyant  foudre:pluie; lightning-storm foudre s1.12; +eclairs
vengeur     sang:nuit; crossed-axes fer s1.12; +gouttes
regenerant  sang:halo; regeneration chair s1.12; +lueur
epineux     nature:halo; spiked-shell ronce s1.12
vortex      ombre:volute; vortex eau s1.15; +poussiere
geolier     physique:nuit; imprisoned fer s1.12
''')
# ═════════════ TOUCHES ET BOUTONS : ardoise cerclée de laiton, marque en émail ; « vide:LxH » recadre
_D, _L, _T, _P = (f'maison/s_{n} noir k2:laiton d e6' for n in ('disque', 'large', 'tranche', 'pave')); _C = 'maison/s_carre noir k2:laiton d e6'
B = lambda socle, marque, cadre='256x256': f'vide:{cadre}; {socle} s1.06; {marque} d e3'
RECETTES |= {'manette/' + k: v for k, v in {
    'croix': B(_D, 'maison/m_croix glace s1.1'), 'rond': B(_D, 'maison/m_rond rubis s1.1'), 'carre': B(_D, 'maison/m_carre arcane s1.1'), 'triangle': B(_D, 'maison/m_triangle feuille s1.1 y.48'),
    'l1': B(_T, 'texte/L1 ivoire s1.1', '256x200'), 'r1': B(_T, 'texte/R1 ivoire s1.1', '256x200'),
    'l2': B('maison/s_gachette noir k2:laiton d e6', 'texte/L2 ivoire s1.1 y.57'), 'r2': B('maison/s_gachette noir k2:laiton d e6', 'texte/R2 ivoire s1.1 y.57'),
    'l3': B(_D, 'texte/L3 ivoire s1. y.45; maison/m_enfonce ambre s1. y.44'), 'r3': B(_D, 'texte/R3 ivoire s1. y.45; maison/m_enfonce ambre s1. y.44'),
    'stick_g': B(_D, 'maison/m_fleches laiton s.8; texte/L ivoire s1.05'), 'stick_d': B(_D, 'maison/m_fleches laiton s.8; texte/R ivoire s1.05'),
    'dpad': B(_D, 'maison/m_dpad argent s.92'), 'haut': B(_D, 'maison/m_dpad fer h90,.1:ambre s.92'), 'droite': B(_D, 'maison/m_dpad fer h0,.1:ambre s.92'), 'bas': B(_D, 'maison/m_dpad fer h270,.1:ambre s.92'), 'gauche': B(_D, 'maison/m_dpad fer h180,.1:ambre s.92'),
    'pave': B(_P, 'maison/m_pave ivoire s1.1', '256x176'), 'options': B('maison/s_pilule noir k2:laiton d e6', 'maison/m_options ivoire s1.1', '224x150'),
}.items()}
_S = 'vide:192x256; maison/souris noir'
RECETTES |= {'touche/' + k: v for k, v in {
    'souris': _S + ' k4:laiton d s1.02 e6', 'souris_g': _S + ' k2:ambre d s1.02 e6', 'souris_d': _S + ' k3:ambre d s1.02 e6', 'souris_m': _S + ' k4:ambre d s1.02 e6',
    'souris_4': _S + ' d s1.02 e6; maison/souris_cote fer k2:ambre d s1.02 e3', 'souris_5': _S + ' d s1.02 e6; maison/souris_cote fer k1:ambre d s1.02 e3',
    'espace': B(_L, 'maison/m_espace ivoire s1.1', '256x180'), 'maj': B(_L, 'maison/m_maj ivoire s1.1', '256x180'), 'tab': B(_L, 'maison/m_tab ivoire s1.1', '256x180'), 'entree': B(_L, 'maison/m_entree ivoire s1.1', '256x180'),
    'fleche_h': B(_C, 'maison/m_fleche ivoire'), 'fleche_d': B(_C, 'maison/m_fleche ivoire r90'), 'fleche_b': B(_C, 'maison/m_fleche ivoire r180'), 'fleche_g': B(_C, 'maison/m_fleche ivoire r270'), 'vierge': 'vide; ' + _C + ' s1.1 e0',
}.items()}
