# Min LoL-Klone

En liten TypeScript- og Phaser 3-basert MOBA-prototype med én spiller mot en bot, minionbølger, tårn, evner og en enkel item shop.

## Kjør lokalt

```bash
npm ci
npm run dev
```

Bygg og typesjekk med:

```bash
npm run build
```

## Kontroller

- Høyreklikk på bakken: gå.
- Høyreklikk på fiende: angrep.
- `Q`, `W`, `E`, `R`: champion-evner.
- `F`: Flash.
- `B`: recall til base (4 sekunder).
- `P`: åpne/lukk item shop.

## Eiendomsbaronen

Et eget eiendomsspill på `/tycoon.html`: kjøp eiendommer, samle inn leie, oppgrader og selg når markedet er høyt. Eier du et helt strøk, dobles leien der. Fremgangen lagres i nettleseren. Koden ligger i `src/tycoon/`.

## Kartspillet

Åpne `public/kartspill.html` i nettleseren. Spillet bruker ekte kart og din posisjon (eller en testmodus), så det krever internett. På mobil må siden åpnes med `https`, for eksempel fra GitHub Pages på `/kartspill.html`.

Koden ligger i `public/spill/`:

- `data.js`: priser, oppgaver, byer, datamotspillere og andre faste tall.
- `core.js`: lagring, økonomi, oppgaver og arrangementer.
- `ui.js`: navigasjon, sidemeny og vinduer.
- `map.js`: kartet, aksjekjøp og meglere.
- `market.js`: auksjoner, tomter og toppliste.
- `pages.js`: Dashboard, Shop, Oppgaver, Kontinenter, Om og profil.
- `start.js`: loading, innlogging, cookies og oppstart.
- `i18n.js`: språkvelger og oversettelser.
- `network.js`: Supabase-innlogging, skylagring, server-wallet, betaling og belønningsvideoer.

Supabase brukes til spillerkontoer, skylagring, online-spillerliste og en serverstyrt coin-wallet. Ekte betaling og belønningsvideo krever at Edge Functions og Stripe/Google Ad Manager settes opp. Apple/Facebook/Google-knappene krever egne OAuth-legitimasjoner.

### Online-server

Følg [oppsettet for Supabase](supabase/README.md): kjør `supabase/schema.sql` på nytt for server-wallet-tabellene, deploy Edge Functions, og sett priser og leverandørnøkler i Supabase. `service_role`, Stripe-hemmeligheter og webhook-nøkler må bare ligge på serveren. Eiendomskjøp, cash, auksjoner, leieberegning og deler av oppgavefremgangen bruker fortsatt klienttilstand; se begrensningene i Supabase-oppsettet.

### Språk

Kartspillet har norsk og engelsk som valgbare språk. Språk velges under **Om → Språk** og lagres lokalt sammen med spilleren. De øvrige språkene vises i listen som «Oversettelse pågår» og kan ikke velges før hele spillet er oversatt.

### Prisgrunnlag

- Standardbolig har en grunnpris på 3 000 000 kr; bankbygg 15 000 000 kr. Andre næringstyper har egne grunnpriser i `public/spill/data.js`.
- Lokale prisfaktorer bruker et manuelt databilde per 26.12.2026 fra Numbeos bysenter-estimater (NOK/m²). Når en by mangler, brukes en grovere land-/verdensdelsfaktor.
- Grunnleien bruker et forenklet 4 % årlig bruttoavkastningsestimat med 1 000× akselerert spilltid. Det er en spillmodell, ikke faktisk utleieinntekt.
- FINN-annonser er prisantydninger, ikke salgspriser. Eksempler brukt ved kalibrering: [bolig på Gran til 3 mill.](https://www.finn.no/realestate/homes/ad.html?finnkode=478236134) og næringseiendommer på [FINN Næring](https://www.finn.no/realestate/businesssale/search.html). Eiendom Norges boligprisstatistikk og [SSB tabell 14310](https://www.ssb.no/statbank/table/14310/) brukes som kontrollpunkter.
- FINN-data skrapes ikke automatisk. Prisene er spillestimater, ikke verdivurderinger av faktiske eiendommer.
- Nye spillere starter med 5 000 000 kr. Prisversjon 3 konverterer eksisterende cash og eiendomsverdier én gang; spiller, coins og eierandeler beholdes.

## Arkitektur

- `src/data/champions.ts`: champion-statistikk og evner.
- `src/data/items.ts`: item shop-gjenstander.
- `src/main.ts`: spillmotor, bot-AI, minions, tårn, HUD og kontroller.
