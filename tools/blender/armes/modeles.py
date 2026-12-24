"""Registre de l'armurerie : type → fonctions, une par modèle, du palier 1 à la légendaire."""
ARMURERIE = {}
def arme(cle, type_, palier, label, **info):
    def deco(f):
        def fabrique():
            from forge import Modele
            m = Modele(cle, type_, palier, label, **info); f(m); return m
        ARMURERIE.setdefault(type_, []).append(fabrique); return f
    return deco
import modeles_melee, modeles_deuxmains, modeles_tir_magie, modeles_gauche  # noqa: E402,F401
