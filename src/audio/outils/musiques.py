# Télécharge les musiques CC BY 4.0 retenues dans assets-src/audio-musique, une requête toutes les 4 s.
#   python src/audio/outils/musiques.py
import os, subprocess, time, urllib.parse
RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
DOSSIER = os.path.join(RACINE, 'assets-src', 'audio-musique')
B = 'https://www.scottbuckley.com.au/library/wp-content/uploads/'
B0 = 'https://www.scottbuckley.com.au/wp-content/audio/'
KM = 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/'
# titre : adresse. Auteurs : Scott Buckley (www.scottbuckley.com.au) et Kevin MacLeod (incompetech.com), tous en CC BY 4.0.
BUCKLEY = {
    'Wayfarer': B + '2021/09/sb_wayfarer.mp3', 'Echoes Of Home': B + '2025/05/EchoesOfHome.mp3', 'Reawakening': B + '2023/05/Reawakening.mp3',
    'Into The Wilds': B + '2024/11/IntoTheWilds.mp3', 'Memories Of Stone': B + '2026/02/MemoriesOfStone.mp3', 'Shadows and Dust': B + '2023/11/ShadowsAndDust.mp3',
    'Chronicle': B + '2018/04/chronicle.mp3', 'Path Through The Mountains': B + '2022/10/PathThroughTheMountains.mp3', 'Balefire': B + '2023/06/Balefire.mp3',
    'Ride The Wind': B + '2025/01/RideTheWind.mp3', 'Descent': B + '2018/04/descent.mp3', 'Decoherence': B + '2022/03/sb_decoherence.mp3',
    'Invocation': B0 + 'sb_invocation.mp3', 'Song Of The Forge': B + '2025/11/SongOfTheForge.mp3', 'Hour Of The Witch': B + '2022/10/HourOfTheWitch.mp3',
    'Celestial': B + '2021/06/sb_celestial.mp3', 'Hunted': B0 + 'sb_hunted.mp3', 'Juggernaut': B + '2022/07/Juggernaut.mp3', 'Goliath': B + '2021/08/sb_goliath.mp3',
    'Fate and Fortune': B + '2020/03/sb_fateandfortune.mp3', 'Permafrost': B + '2022/08/Permafrost.mp3',
}
MACLEOD = ['Village Consort', 'Midnight Tale', 'Ascending the Vale', 'Myst on the Moor', 'Mystery Bazaar', 'Night Vigil', 'Angevin', 'Return of the Mummy',
           'Clash Defiant', 'Corruption', 'Five Armies', 'Curse of the Scarab', 'Minstrel Guild', 'Lord of the Land']
PISTES = {**{t: ('Scott Buckley', u) for t, u in BUCKLEY.items()}, **{t: ('Kevin MacLeod', KM + urllib.parse.quote(t) + '.mp3') for t in MACLEOD}}

if __name__ == '__main__':
    os.makedirs(DOSSIER, exist_ok=True)
    for titre, (_, adresse) in PISTES.items():
        f = os.path.join(DOSSIER, titre + '.mp3')
        if os.path.exists(f): continue
        r = subprocess.run(['curl', '-sSfL', '-o', f + '.part', adresse], capture_output=True, text=True)
        if r.returncode: print('ÉCHEC', titre, r.stderr.strip())
        else: os.replace(f + '.part', f); print(titre, os.path.getsize(f) // 1024, 'Ko', flush=True)
        time.sleep(4)
