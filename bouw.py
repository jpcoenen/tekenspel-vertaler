#!/usr/bin/env python3
"""Zet de bronnen samen tot twee losse pagina's: app/index.html (draait in Claude) en docs/index.html (GitHub Pages)."""
from pathlib import Path
H = Path(__file__).parent
G = H / 'bron/geluid'
lees = lambda p: p.read_text(encoding='utf-8').strip() + '\n'

geluid = ('const GELUID=(()=>{\n' + lees(G / 'pak.js') + lees(G / 'bericht.js')
          + 'const TOON=(()=>{\n' + lees(G / 'tonen.js') + 'return{golf,Ontvanger}})();\n'
          + 'const OFDM=(()=>{\n' + lees(G / 'ofdm.js') + 'return{zender,Ontvanger,omzetter,FS}})();\n'
          + 'return{maakBerichten,maakSein,leesBericht,TOON,OFDM,oefen:t=>{OEFEN=t.trim()}}})();\n')
woorden = ('<!-- Woorden uit het Nederlandse woordenboek van OpenTaal (BSD-3-Clause / CC BY 3.0), https://opentaal.org -->\n'
           '<script type="text/plain" id="oefen">' + lees(H / 'bron/oefenwoorden.txt').strip() + '</script>')

for bron, doel in (('app.html', 'app/index.html'), ('gast.html', 'docs/index.html')):
    t = (H / 'bron' / bron).read_text(encoding='utf-8')
    assert t.count('/*__GELUID__*/') == t.count('<!--__OEFENWOORDEN__-->') == 1, bron
    uit = H / doel
    uit.parent.mkdir(exist_ok=True)
    uit.write_text(t.replace('/*__GELUID__*/', geluid).replace('<!--__OEFENWOORDEN__-->', woorden), encoding='utf-8')
    print(doel, len(uit.read_bytes()) // 1024, 'kB')
