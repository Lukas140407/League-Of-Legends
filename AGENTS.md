# Prosjekt: 2.5D MOBA (League of Legends-inspirert)

## Teknisk stack
- TypeScript (streng typing) + Phaser 3 + Vite.
- Kjør `npm run build` etter større endringer for å bekrefte at koden kompilerer uten feil.

## Arkitektur
- `src/data/champions.ts`: Alle champions, stats og Q-W-E-R-evner.
- `src/data/items.ts`: Item Shop-gjenstander og stats.
- `src/main.ts`: Spillmotor, AI, tårn, minions, HUD og kontroller.

## Kontroller
- Høyreklikk: Bevegelse / Auto-attack på fiende
- Q / W / E / R: Champion-evner
- F: Flash
- B: Recall (4 sek til base)
- P: Åpne/lukke Item Shop
