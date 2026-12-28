# Tekenspel-vertaler

Speel Engelse edities van Pictomania en Doodle Dash met Nederlandse woorden.

- **De app** draait als pagina in Claude. Je fotografeert de kaarten; Claude leest ze en maakt er Nederlandse kaarten van die in het spel even goed werken.
- **De gastenpagina** laat medespelers meekijken zonder account: <https://pictomania.joriscoenen.nl/>. De telefoon van de speelleider speelt een kort geluid af, en elk toestel dat meeluistert toont dezelfde kaarten. Er is geen server; de opname blijft op het toestel.

## Indeling

| Map | Inhoud |
|---|---|
| `bron/` | Hier pas je dingen aan: `app.html`, `gast.html` en `geluid/` |
| `docs/` | Gebouwde gastenpagina, voor GitHub Pages |
| `app/` | Gebouwde app, om in Claude te plaatsen |
| `test/` | Proef met nagebootste galm en ruis |

Na een wijziging:

```sh
python3 bouw.py
node test/geluid.mjs
```

App en gastenpagina delen de geluidscode en de woordenlijst. Verandert daar iets, zet dan altijd allebei opnieuw online, anders verstaan ze elkaar niet.

## Hoe het geluid werkt

1. `pak.js` maakt de tekst klein: het voorspelt elk teken uit de vorige vier, voorgeoefend op Nederlandse woorden. Een ronde van drie kaarten wordt 80 tot 230 bytes.
2. `ofdm.js` stuurt dat over honderden tonen tegelijk (OFDM met QPSK en een turbocode), hoorbaar op 1,5–10 kHz of bijna onhoorbaar op 17,3–19,8 kHz. Elk blok bevat andere herstelinformatie. De ontvanger telt alles op wat hij hoort en is klaar zodra de controle klopt.
3. Een seintje van 5 tekens houdt "Toon woord", "Verberg woord" en "Ander woord" gelijk bij gasten die de kaart al hebben. Dat komt in de simulatie binnen 0,4 s (hoorbaar) of 0,7 s (bijna onhoorbaar) aan.
4. `tonen.js` is de trage reserve voor "Extra zeker": één of twee tonen tegelijk. Die kan tegen bewegen.

## Bronvermelding

`bron/oefenwoorden.txt` bevat woorden uit het woordenboek van [OpenTaal](https://opentaal.org) (Revised BSD of CC BY 3.0, zie `bron/oefenwoorden-LICENTIE.txt`).

Pictomania en Doodle Dash zijn van hun uitgevers. Dit is een hobbyproject dat daar los van staat.
