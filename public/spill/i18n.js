'use strict';

// Native language names are intentional: people should be able to find their own language.
const LANGUAGES = [
  { code: 'no', flag: '🇳🇴', native: 'Norsk', locale: 'nb-NO', ready: true },
  { code: 'en', flag: '🇬🇧', native: 'English', locale: 'en-GB', ready: true },
  { code: 'sv', flag: '🇸🇪', native: 'Svenska', locale: 'sv-SE' },
  { code: 'de', flag: '🇩🇪', native: 'Deutsch', locale: 'de-DE' },
  { code: 'fr', flag: '🇫🇷', native: 'Français', locale: 'fr-FR' },
  { code: 'es', flag: '🇪🇸', native: 'Español', locale: 'es-ES' },
  { code: 'it', flag: '🇮🇹', native: 'Italiano', locale: 'it-IT' },
  { code: 'lt', flag: '🇱🇹', native: 'Lietuvių', locale: 'lt-LT' },
  { code: 'nl', flag: '🇳🇱', native: 'Nederlands', locale: 'nl-NL' },
  { code: 'pl', flag: '🇵🇱', native: 'Polski', locale: 'pl-PL' },
  { code: 'so', flag: '🇸🇴', native: 'Soomaali', locale: 'so-SO' },
  { code: 'zh', flag: '🇨🇳', native: '中文', locale: 'zh-CN' },
  { code: 'ja', flag: '🇯🇵', native: '日本語', locale: 'ja-JP' },
  { code: 'uk', flag: '🇺🇦', native: 'Українська', locale: 'uk-UA' },
];

const ENGLISH = {
  'Kan kjøpes nå': 'Buy now',
  'Eiendomstype': 'Property type',
  'Ingen ledige aksjer innenfor rekkevidde og budsjett.': 'No available shares within range and budget.',
  'Grunnleie per time etter ett minutt med papirarbeid': 'Base rent per hour after one minute of paperwork',
  'Ekstra grunnleie per time': 'Additional base rent per hour',
  'Tilbudet er endret. Sjekk pris og avstand.': 'Offer changed. Check price and distance.',
  'Budet ville gitt deg mer enn 100 % eierskap.': 'This bid would bring your ownership above 100%.',
  'Skylagring feilet. Logg ut likevel og risiker å miste siste fremgang?': 'Cloud save failed. Sign out anyway and risk losing recent progress?',
  'Venter på posisjon …': 'Waiting for location …',
  'Tillat posisjon i nettleseren og bruk HTTPS, eller velg testmodus.': 'Allow location access and use HTTPS, or choose test mode.',
  'Fant ikke posisjonen. Prøv igjen eller velg testmodus.': 'Location unavailable. Retry or choose test mode.',
  // Navigation and shared controls
  'Portefølje': 'Portfolio', 'Imperiet': 'Empire', 'Skills': 'Skills', 'Kart': 'Map', 'Liste': 'List',
  'Megler': 'Agents', 'Auksjoner': 'Auctions', 'Mine oppføringer': 'My Listings', 'Mine bud': 'My Bids',
  'Bank': 'Bank', 'Arrangement-tilbud': 'Event Offers', 'Eiendom': 'Property', 'Land': 'Land',
  'Imperium': 'Empire', 'Kjøp tomt': 'Buy Land', 'Kontinenter': 'Continents', 'Oppgaver': 'Tasks',
  'Venner': 'Friends', 'Om': 'About', 'Spillerprofil': 'Player Profile', 'Dashboard': 'Dashboard',
  'Buy Properties': 'Buy Properties', 'Marketplace': 'Marketplace', 'Shop': 'Shop', 'Leaderboard': 'Leaderboard',
  'Meny': 'Menu', 'Tilbake': 'Back', 'Innboks': 'Inbox', 'Lukk': 'Close', 'Lukk menyen': 'Close menu',
  'Support': 'Support', 'FAQ': 'FAQ', 'English': 'English',
  'Velg språk': 'Choose language', 'Valgt språk': 'Selected language', 'Tilgjengelig': 'Available',
  'Oversettelse pågår': 'Translation in progress', 'Valgt': 'Selected', 'Velg': 'Select',

  // Map, property purchases and travel
  'Eiendomsplasser': 'Property slots', 'Flere plasser': 'More slots', 'Papirarbeid': 'Paperwork',
  'Papirarbeid som venter': 'Pending paperwork', 'Fullfør papirarbeid': 'Finish paperwork',
  'Bytt mellom 2D og 3D': 'Switch between 2D and 3D', 'Zoom inn': 'Zoom in', 'Zoom ut': 'Zoom out',
  'Følg meg': 'Follow me', 'Globale kartnåler': 'Show properties worldwide', 'Del posisjonen min': 'Share my location',
  'Test uten å gå (trykk på kartet / piltaster)': 'Try without walking (tap the map / arrow keys)',
  'Gå rundt i den virkelige verden og kjøp eiendommene du passerer.': 'Walk around in the real world and buy the properties you pass.',
  'Gå til kartet': 'Go to the map', 'Åpne kartet og del posisjonen din for å se steder i nærheten.': 'Open the map and share your location to see nearby places.',
  'Velg på kartet': 'Choose on map', 'Trykk på kartet der megleren skal.': 'Tap the map to choose the agent’s destination.',
  'Send': 'Send', 'Vis stedet': 'View location', 'Kjøp billetter': 'Buy tickets', 'Ansett en megler': 'Hire an agent',
  'Er i': 'At', 'På vei til': 'Travelling to', 'Ledig og klar til å reise': 'Ready to travel',
  'Ingen ledige plasser: oppgrader Magnet': 'No free slots: upgrade Magnet',
  'Ikke på kjøpslisten: gå nærmere eller oppgrader Explorer': 'Not on the buy list: move closer or upgrade Explorer',
  'For mye papirarbeid venter': 'Too much paperwork is pending', 'Du solgte denne nylig. Vent en time': 'You sold this recently. Wait an hour',
  'Utenfor sirkelen': 'Outside your circle', 'eller send en megler': 'or send an agent',
  'Du eier alt!': 'You own it all!', 'Dine aksjer': 'Your shares', 'Eies av 🤖': 'Owned by 🤖',
  'Ledig': 'Available', 'Aksjer': 'Shares', 'Verdi': 'Value', 'Markedsverdi': 'Market value',
  'Aksjer solgt': 'Shares sold', 'Dine': 'Yours', 'Tilby for': 'Offer for', 'Kjøp mer': 'Buy more',
  'Kjøp aksjer': 'Buy shares', 'Gi tilbud': 'Make an offer', 'Kjøp': 'Buy', 'Oppgrader': 'Upgrade',
  'Maks nivå': 'Max level', 'Selg': 'Sell', 'Papirarbeid venter': 'Paperwork pending',
  'Ingen steder av denne typen i nærheten.': 'No places of this type nearby.',
  'Du har ikke nok cash.': 'You do not have enough cash.',
  'Du har ikke nok cash til å by.': 'You do not have enough cash to bid.',
  'Du eier allerede hele eiendommen.': 'You already own the whole property.',
  'Ingen papirer venter.': 'There is no pending paperwork.',
  'Kontantbeholderen er full. Bruk penger eller oppgrader Spekulant.': 'Your cash container is full. Spend cash or upgrade Speculator.',
  'Kontantbeholderen er full. Oppgrader Spekulant for større grense.': 'Your cash container is full. Upgrade Speculator to increase the limit.',
  'Serverens coin-konto er ikke klar ennå.': 'The server coin wallet is not ready yet.',
  'Hvor mye cash vil du fylle på?': 'How much cash do you want to add?',
  'Du fyller på': 'Top-up amount', 'Ny saldo': 'New balance', 'Beløp': 'Amount', 'Kostnad': 'Cost',
  'Lite': 'Small', 'Maks': 'Max', 'Kjøp cash': 'Buy cash',
  'Utenfor sirkelen: gå nærmere enn': 'Outside the circle: move within',
  'Prisene er spillestimater': 'Prices are game estimates',

  // Dashboard and profile
  'Porteføljeverdi (kjøpsverdi)': 'Portfolio value (purchase value)', 'Nivå': 'Level',
  'coins': 'coins', 'Cash i lomma': 'Cash on hand', 'Fyll på': 'Top up',
  'Kontantbeholder': 'Cash container', 'Beholdergrensen er nådd': 'Cash limit reached',
  'Åpne inventar': 'Open inventory', 'Inventory': 'Inventory', 'Se oppgaver': 'View tasks',
  'Oppgraderingene gjelder hele spillet ditt.': 'Upgrades affect your whole game.',
  'Gå til kartet ›': 'Go to map ›', 'Arrangementet': 'Event', 'Gratis 10 coins': 'Free 10 coins',
  '+50 % inntekt': '+50% income', 'Kjøp coins': 'Buy coins', 'Daglig belønning': 'Daily reward',
  'Tilpass profil': 'Edit profile', 'Velg nytt bilde': 'Choose a new picture', 'Navn': 'Name',
  'Om meg': 'About me', 'Ramme': 'Frame', 'Bakgrunn': 'Background', 'Lagre': 'Save', 'Avbryt': 'Cancel',
  'Spiller-ID': 'Player ID', 'Kopier': 'Copy', 'Første kjøp': 'First purchase', 'Samler': 'Collector',
  'Magnat': 'Tycoon', 'Landeier': 'Landowner', 'Globetrotter': 'Globetrotter',
  'Auksjonsvinner': 'Auction winner', 'Ble med': 'Joined', 'Imperiets verdi': 'Empire value',
  'Bytt avatar': 'Change avatar', 'Bytt ramme': 'Change frame', 'Bytt bakgrunn': 'Change background',
  'Velg avatar': 'Choose avatar', 'Velg ramme': 'Choose frame', 'Velg bakgrunn': 'Choose background',
  'Utseende': 'Appearance', 'Merker': 'Badges', 'Du har ikke merker ennå.': 'No badges earned yet.',
  'Velg en ferdig avatar, eller last opp ditt eget bilde.': 'Choose an avatar or upload your own picture.',
  'Rammen vises rundt avataren din overalt i spillet.': 'Your frame appears around your avatar throughout the game.',
  'Velg bakgrunnen på profilkortet ditt.': 'Choose the background for your profile card.',
  'Last opp bilde': 'Upload picture', 'Skriv litt om deg selv.': 'Write a little about yourself.',
  'Profilbildet er oppdatert.': 'Profile picture updated.',
  'Rediger': 'Edit', 'Klassisk': 'Classic', 'Byliv': 'City life', 'Huseier': 'Homeowner',
  'Global': 'Global', 'Verdensborger': 'Global citizen', 'Utforsker': 'Explorer', 'Diamant': 'Diamond',
  'Is': 'Ice', 'Skog': 'Forest', 'Glød': 'Ember',
  'Nattby': 'Night city', 'Pioner': 'Pioneer',
  'Eiendomsverdi': 'Property value', 'Tomteverdi': 'Land value', 'Eide eiendommer': 'Properties owned',
  'Eide tomter': 'Plots owned', 'Mine eiendommer': 'My properties', 'Du eier ingen eiendommer ennå. Trykk på Buy Properties nederst.': 'You do not own any properties yet. Open Buy Properties from the menu.',

  // Shop and upgrades
  'Pakketilbud': 'Bundle deals', 'Startpakke': 'Starter bundle', 'Investorpakke': 'Investor bundle',
  'Baronpakke': 'Baron bundle', 'VIP': 'VIP', 'Forvaltning': 'Management',
  'Inntektsforvalter': 'Income manager', 'Samler inn leien automatisk i 24 timer': 'Collects rent automatically for 24 hours',
  'Daglig belønning': 'Daily reward', 'Gratis coins': 'Free coins', 'Boostere og spillfigurer': 'Boosts and player characters',
  'Kjøp coins': 'Buy coins', 'Reisebilletter': 'Travel tickets', 'Kommer snart': 'Coming soon',
  'Nivå': 'Level', 'Magnet': 'Magnet', 'Spekulant': 'Speculator', 'Explorer': 'Explorer',
  'Øker eiendomsplassene med 15': 'Adds 15 property slots', 'Øker kontantbeholderen med 1 %': 'Increases the cash limit by 1%',
  'Utvider listen over kjøpseiendommer med 5': 'Adds 5 properties to the buy list',
  'Brukt': 'Used', 'Listen har': 'The list has', 'Plass til': 'Capacity',
  'Dobbel leie': 'Double rent', 'Lang rekkevidde': 'Extended range',
  'Dobler leien i 1 time': 'Doubles rent for 1 hour', 'Kjøp helt ut til': 'Buy from up to',
  'Se en video, få 10 coins': 'Watch a video, get 10 coins',
  'Videoer igjen i dag': 'Videos left today', 'Daglige belønninger': 'Daily rewards',
  'Hent': 'Claim', 'Hentet ✓': 'Claimed ✓', 'Hent belønning': 'Claim reward',
  'Hentet i dag': 'Claimed today', 'Hent daglig bonus': 'Claim daily bonus',
  'Dag': 'Day', 'Månedens oppdrag': 'Monthly challenge', 'Belønning': 'Reward',
  'Stillingen': 'Standings', 'Arrangement-tilbud': 'Event offers',
  'Send meglerne rundt i verden. Fra den ene siden av jorda til den andre tar det 1 dag og 15 timer. En billett kutter så mange timer, og er resten kortere, er megleren fremme med en gang.':
    'Send agents around the world. A trip from one side of Earth to the other takes 1 day and 15 hours. A ticket cuts that many hours off the trip; if less time remains, the agent arrives immediately.',

  // Marketplace, land and leaderboard
  'Motspillerne (🤖) er datastyrte til spillet får en felles server.': 'Opponents (🤖) are simulated until the game has a shared server.',
  'Tid igjen': 'Time left', 'Aksjer til salgs': 'Shares for sale', 'Bud': 'Bids',
  'Høyeste bud': 'Highest bid', 'Leder': 'Leading bidder', 'Verdi av aksjene': 'Share value',
  'Sted': 'Location', 'Aksjonærer': 'Shareholders', 'Mine oppføringer': 'My listings',
  'Mine bud': 'My bids', 'Trekk tilbake': 'Withdraw', 'Tidligere': 'Previous',
  'Du har ikke eiendommer å selge ennå.': 'You have no properties to sell yet.',
  'Du har ikke budt på noe ennå.': 'You have not placed any bids yet.',
  'Aksjer i tomter gir leie og teller i porteføljen.': 'Land shares earn rent and count toward your portfolio.',
  'Tomter andre steder': 'Plots elsewhere', 'By': 'City', 'Fylke': 'County',
  'Verdensdel': 'Continent', 'Globalt': 'Global', 'Søk etter spiller': 'Search players',
  'Eies av andre': 'Owned by others', 'Søk': 'Search',
  'Gi tilbud på de andre som eier': 'Make an offer to the other owners',
  'Du ligger på': 'You are ranked',

  // Tasks, event and seasons
  'Opplæring': 'Tutorial', 'Daglig': 'Daily', 'Ukentlig': 'Weekly', 'Milepæl': 'Milestone',
  'Vinterfest': 'Winter Festival', 'Vårslipp': 'Spring Event', 'Sommerfest': 'Summer Festival', 'Høstjakt': 'Autumn Hunt',
  'Slutter om': 'Ends in', 'Dagens handel': 'Daily deal', 'Husleiedag': 'Rent day',
  'Pausekino': 'Movie break', 'Handleuke': 'Shopping week', 'God uke': 'Good week',
  'Nabolaget': 'The neighborhood', 'Stigende stjerne': 'Rising star', 'Bydelsbaron': 'District tycoon',
  'Tilslaget': 'The winning bid', 'Festhandel': 'Festival shopping', 'Festbud': 'Festival bids',
  'Festreise': 'Festival trip', 'Første steg': 'First steps', 'Nøkkelen i hånda': 'The key is yours',
  'Leiefeber': 'Rent rush', 'Egen grunn': 'Your own land', 'Bedre rustet': 'Better equipped',
  'Første slag': 'First bid', 'Ut i verden': 'Out into the world',
  'Åpne kartet og finn deg selv.': 'Open the map and find yourself.',
  'Kjøp aksjer i din første eiendom.': 'Buy shares in your first property.',
  'Samle inn 500 000 kr i leie.': 'Collect 500,000 NOK in rent.',
  'Kjøp aksjer i en tomt.': 'Buy shares in a plot of land.',
  'Kjøp en oppgradering under Skills.': 'Buy an upgrade in Skills.',
  'Gi et bud på en auksjon.': 'Place a bid in an auction.',
  'Send en megler på reise.': 'Send an agent on a trip.',
  'Kjøp en ny eiendom.': 'Buy a new property.',
  'Samle inn 100 000 kr i leie.': 'Collect 100,000 NOK in rent.',
  'Se en video.': 'Watch a video.',
  'Kjøp 5 nye eiendommer.': 'Buy 5 new properties.',
  'Samle inn 1 000 000 kr i leie.': 'Collect 1,000,000 NOK in rent.',
  'Eie 5 eiendommer samtidig.': 'Own 5 properties at once.',
  'Nå porteføljenivå 3.': 'Reach portfolio level 3.',
  'Eie 20 eiendommer samtidig.': 'Own 20 properties at once.',
  'Vinn 3 auksjoner.': 'Win 3 auctions.',
  'Kjøp 3 eiendommer under arrangementet.': 'Buy 3 properties during the event.',
  'Gi 3 bud under arrangementet.': 'Place 3 bids during the event.',
  'Send en megler på reise under arrangementet.': 'Send an agent on a trip during the event.',
  'Fremgang': 'Progress', 'Mine land': 'My land', 'Oppgaver': 'Tasks',
  'Valuta': 'Currency', 'Eier': 'Owner', 'Budgiver': 'Bidder', 'Er du sikker?': 'Are you sure?',
  'Er du sikker på at du vil selge?': 'Are you sure you want to sell?',
  'Belønningsrekke': 'Reward streak', 'Hentet': 'Claimed', 'Ikke solgt': 'Not sold',
  'Auksjonen er over': 'The auction has ended', 'Du vant auksjonen': 'You won the auction',
  'Auksjonen ble avsluttet': 'The auction has ended', 'Du ble overbydd': 'You were outbid',
  'Spilleren finnes ikke': 'Player not found', 'Nærmeste kjente by brukes bare som prisreferanse.': 'The nearest indexed city is used only as a price reference.',
  'Norge': 'Norway', 'Sverige': 'Sweden', 'Danmark': 'Denmark', 'Storbritannia': 'United Kingdom',
  'Frankrike': 'France', 'Italia': 'Italy', 'Egypt': 'Egypt', 'Sør-Afrika': 'South Africa',
  'Emiratene': 'United Arab Emirates', 'Japan': 'Japan', 'Singapore': 'Singapore',
  'Australia': 'Australia', 'New Zealand': 'New Zealand', 'USA': 'United States', 'Brasil': 'Brazil',
  'Vestland': 'Vestland', 'Trøndelag': 'Trøndelag', 'Oslo': 'Oslo',
  'Natt i byen': 'City at night', 'Fjorden': 'The fjord', 'Solnedgang': 'Sunset', 'Nordlys': 'Northern lights',
  'Kopiert': 'Copied', 'Kunne ikke kopiere.': 'Could not copy.',
  'Utvidet rekkevidde': 'Extended range', 'Maks antall meglere nådd': 'Maximum number of agents reached',
  'Se stedet': 'View location', 'Tilbake': 'Back', 'Fyll på cash': 'Top up cash',
  'Prisindeks': 'Price index', 'Ingen treff.': 'No results.',
  'Eiendommer': 'Properties', 'Tomter': 'Plots', 'Verdi': 'Value',
  'Alle typer': 'All types', 'du': 'you', 'NOK': 'NOK',
  'Se oversikt': 'View overview', 'Verden': 'World', 'Hurtigsalg': 'Quick sale',
  'Innholdet er beskyttet': 'Content is protected',

  // Inbox, profile, about, help and menus
  'Innboks': 'Inbox', 'Ingen meldinger ennå.': 'No messages yet.',
  'Bli med i fellesskapet': 'Join the community', 'Spillhjelp': 'Game help',
  'Innstillinger': 'Settings', 'Annet': 'Other', 'Lys modus': 'Light mode',
  'Konto': 'Account', 'Logg ut': 'Log out',
  'Kom tilbake i morgen for neste belønning.': 'Come back tomorrow for your next reward.',
  'Språk': 'Language', 'Vilkår for bruk': 'Terms of use', 'Personvern': 'Privacy',
  'Cookies: godtatt': 'Cookies: accepted', 'Cookies: ikke godtatt': 'Cookies: declined',
  'Slett mine data': 'Delete my data', 'Lys': 'Light',
  'Om meg': 'About me', 'Spillfigur': 'Player character',
  'Jeg har lest og godtar regelverket og personvernet.': 'I have read and agree to the rules and privacy notice.',
  'Eksisterende spiller': 'Existing player', 'Ny spiller': 'New player', 'Velg spillernavn': 'Choose a player name',
  'Kjøp eiendommer i den virkelige verden.': 'Buy properties in the real world.',
  'Logg inn med Apple': 'Sign in with Apple', 'Logg inn med Facebook': 'Sign in with Facebook',
  'Logg inn med Google': 'Sign in with Google', 'Jeg har lest og godtar': 'I have read and agree to',
  'regelverket og personvernet': 'the rules and privacy notice', 'Support': 'Support',
  'Cookies': 'Cookies', 'Godta': 'Accept', 'Ikke godta': 'Decline', 'Les mer': 'Read more',
  'Laster': 'Loading', 'Testvideo': 'Test video', 'Her kommer en ekte reklamevideo senere.': 'A real ad will appear here later.',
  'Avbryt (ingen coins)': 'Cancel (no coins)',

  // Rules and privacy
  'Regelverk og personvern': 'Rules and privacy',
  'Utkast, sist oppdatert 26. desember 2026.': 'Draft, last updated December 26, 2026.',
  'Posisjon og koordinater': 'Location and coordinates',
  'Spillet leser posisjonen din bare etter at du har trykket «Del posisjonen min» og godkjent det i nettleseren. Den brukes til å vise figuren din og avgjøre hva du kan kjøpe.': 'The game accesses your location only after you tap “Share my location” and approve it in your browser. It is used to show your character and determine what you can buy.',
  'For å vite hvilken by, hvilket fylke og land du er i, sendes koordinatene dine til tjenesten BigDataCloud. Posisjonen din lagres ikke av spillet og sendes ikke til noen spillserver.': 'Your coordinates are sent to BigDataCloud to identify your city, county and country. The game does not store your live location or send it to a game server.',
  'Eiendomsprisene er spillestimater. Grunnpriser er kalibrert mot annonserte priser og offentlig statistikk, og lokale kvadratmeterpriser brukes som en grov faktor når slike tall finnes. Det er ikke en takst eller et tilbud om å kjøpe den virkelige eiendommen.': 'Property prices are game estimates. Base prices are calibrated against asking prices and public statistics, with local prices per square metre used as a rough adjustment where available. They are not valuations or offers to buy real property.',
  'Koordinatene til eiendommene dine og meglernes reisemål lagres på enheten din, sammen med navn på byer og land. De kan vise hvor du har vært.': 'Coordinates for your properties and agents’ destinations are stored on your device, along with city and country names. They may reveal where you have been.',
  'Du kan når som helst trekke tilbake tillatelsen i innstillingene i nettleseren.': 'You can revoke location permission at any time in your browser settings.',
  'Cookies og lagring': 'Cookies and storage',
  'Spillet setter ingen egne cookies, men bruker nettleserens lokale lagring. Fremgangen din lagres alltid, fordi spillet trenger det. Godtar du cookies, husker vi også samtykket og innloggingen, til du logger ut eller sletter dataene. Godtar du ikke, må du logge inn på nytt hver gang. Ingenting brukes til sporing eller reklame.': 'The game does not set its own cookies, but it uses your browser’s local storage. Your progress is always stored because the game needs it. If you accept cookies, we also remember your consent and sign-in until you log out or delete your data. If you decline, you must sign in again each time. Nothing is used for tracking or advertising.',
  'Personlige opplysninger': 'Personal information',
  'Spillernavn, profilbilde, «Om meg» og fremgang lagres bare i denne nettleseren. Vi selger dem ikke og bruker dem ikke til reklame. «Slett mine data» (under Om i menyen) fjerner alt.': 'Your player name, profile picture, bio and progress are stored only in this browser. We do not sell them or use them for advertising. “Delete my data” under About removes everything.',
  'Tjenester fra andre': 'Third-party services',
  'Kartet hentes fra OpenFreeMap, kartprogrammet fra unpkg og stedsnavn fra BigDataCloud. Disse tjenestene kan se IP-adressen din og hvilket område det gjelder.': 'The map comes from OpenFreeMap, the map library from unpkg, and place names from BigDataCloud. These services may see your IP address and the area being viewed.',
  'Alder': 'Age', 'Er du under 13 år, må en foresatt gi tillatelse før du spiller.': 'If you are under 13, a parent or guardian must give permission before you play.',
  'Sikkerhet ute': 'Stay safe outdoors',
  'Se deg for når du går. Ikke spill mens du kjører eller sykler. Du trenger aldri gå inn på privat eiendom for å kjøpe noe, og du skal ikke gjøre det.': 'Watch where you are going. Do not play while driving or cycling. You never need to enter private property to buy anything, and you must not do so.',
  'Regler i spillet': 'Game rules',
  'Ikke forfalsk posisjonen din eller utnytt feil. Velg navn, tekst og bilde som ikke krenker andre, og del ikke bilder av andre uten lov.': 'Do not spoof your location or exploit bugs. Choose a name, text and picture that do not harm others, and do not share pictures of others without permission.',
  'Kjøp for ekte penger er ikke aktivert. Når det kommer, må du være 18 år eller ha tillatelse fra en foresatt.': 'Real-money purchases are not enabled. If they are added, you must be 18 or have permission from a parent or guardian.',
  'Penger og coins i spillet har ingen verdi utenfor spillet. Et kjøp i spillet gir ingen rettigheter til den virkelige eiendommen.': 'In-game cash and coins have no value outside the game. Buying in the game gives you no rights to real property.',
  'Spillet finner ikke posisjonen min': 'The game cannot find my location',
  'Slå på stedstjenester, tillat posisjon for siden og gå gjerne utendørs. På mobil må siden åpnes med https.': 'Turn on location services, allow location access for this site, and try going outdoors. On mobile, the site must use HTTPS.',
  'Jeg får ikke kjøpt en eiendom': 'I cannot buy a property',
  'Den må være innenfor den blå sirkelen, og du må ha nok cash og en ledig plass.': 'It must be inside the blue circle, and you need enough cash and a free slot.',
  'Fremgangen er borte': 'My progress is gone',
  'Den lagres i nettleseren. Den følger ikke med til en annen enhet, og forsvinner hvis du sletter nettleserdata.': 'Progress is stored in this browser. It does not transfer to another device and is lost if you delete browser data.',
  'Kontakt oss': 'Contact us',

  // Data labels
  'Spisested': 'Restaurant', 'Butikk': 'Shop', 'Bankbygg': 'Bank building', 'Hotell': 'Hotel',
  'Kontor': 'Office', 'Kultur': 'Culture', 'Park og idrett': 'Park and sports', 'Helse': 'Healthcare',
  'Næringsbygg': 'Commercial property', 'Bolig': 'Home',
  'Afrika': 'Africa', 'Asia': 'Asia', 'Europa': 'Europe', 'Nord-Amerika': 'North America',
  'Sør-Amerika': 'South America', 'Oseania': 'Oceania',
  'Bronse': 'Bronze', 'Sølv': 'Silver', 'Gull': 'Gold', 'Platina': 'Platinum', 'Diamant': 'Diamond',
  'Norge': 'Norway',
  'Ingen eiendommer ennå.': 'No properties yet.',
  'Kjøp en eiendom først, så kan du oppgradere den her.': 'Buy a property first to upgrade it here.',
  'Inventaret er tomt. Kjøp noe i Shop.': 'Your inventory is empty. Buy something in the Shop.',
  'Finner ikke stedsnavn akkurat nå. Kontroller GPS og internett, og prøv igjen. Vi viser ikke en nærliggende storby som erstatning.': 'We cannot find this place name right now. Check GPS and internet, then try again. We will not substitute a nearby large city.',
  'Tomtene du kan kjøpe aksjer i, er byen, fylket, landet og verdensdelen du befinner deg i. Del posisjonen din på kartet først.': 'You can buy shares in the city, county, country and continent where you are. Share your location on the map first.',
  'Prøv posisjonen igjen': 'Try location again',
  'Fant ikke bynavnet ennå. Prøv igjen litt senere.': 'Could not find the place name yet. Try again shortly.',
  'Fyll på cash': 'Top up cash', 'Kjøp flere coins': 'Buy more coins',
  'Valgt': 'Selected', 'Tilgjengelig': 'Available', 'Oversettelse pågår': 'Translation in progress',
  'Versjon': 'Version', 'Av': 'Off', 'På': 'On', 'Norge': 'Norway',
  'Finner ikke stedsnavn akkurat nå. Kontroller GPS og internett, og prøv igjen. Vi viser ikke en nærliggende storby som erstatning.': 'We cannot find this place name right now. Check GPS and internet, then try again. We will not substitute a nearby large city.',
  'Prøv posisjonen igjen': 'Try location again',
  'Fant ikke bynavnet ennå. Prøv igjen litt senere.': 'Could not find the place name yet. Try again shortly.',
  'Kjøp 10 %': 'Buy 10%', 'Kjøp 25 %': 'Buy 25%', 'Kjøp 50 %': 'Buy 50%', 'Kjøp 100 %': 'Buy 100%',
  'Samle leie': 'Collect rent', 'Dine aksjer': 'Your shares', 'Bytt språk': 'Change language',
  'Oversettelse pågår': 'Translation in progress',
  'Testmodus: trykk på kartet eller bruk piltastene for å gå.': 'Test mode: tap the map or use the arrow keys to move.',
  'Start med å åpne kartet under Buy Properties. Oppgavene viser deg veien videre.': 'Start by opening the map under Buy Properties. Tasks will guide you.',
  'Ingen papirer venter.': 'There is no paperwork waiting.',
  'Gi bud': 'Place bid', 'Du leder': 'You are leading',
  'Alle typer': 'All types', 'Kjøp nye coins': 'Buy coins',
  'Gratis 10 coins': 'Free 10 coins', 'Oppgraderinger': 'Upgrades',
  'Alle oppgraderinger': 'All upgrades', 'alle tre oppgraderingene': 'all three upgrades',
  'Husleiedag': 'Rent day', 'Ingen spillere å vise ennå.': 'No players to show yet.',
  'Ingen meldinger ennå.': 'No messages yet.',
  'Vinterfest-pakken': 'Winter Festival bundle',
  'Du har': 'You have', 'coins. Oppgraderingene gjelder hele spillet ditt.': 'coins. These upgrades affect your whole game.',
  'Ny spillfigur': 'New character', 'Vises på kartet': 'Shown on the map',
  'I bruk på kartet': 'Currently in use on the map', 'Du eier denne': 'You own this',
  'Bli Bronse': 'Become Bronze', 'I bruk': 'In use', 'På auksjon': 'At auction',
  '1 × Dobbel leie og 1 × 10-timers billett': '1 × Double rent and 1 × 10-hour ticket',
  '10-timers billett': '10-hour ticket', '5-timers billett': '5-hour ticket', '24-timers billett': '24-hour ticket',
  'Vis': 'View', 'Auksjon': 'Auction', 'Hurtigsalg': 'Quick sale',
  'Oppgraderinger': 'Upgrades', 'Du har maks antall meglere': 'You have the maximum number of agents',
  'Oversettelse kommer senere': 'Translation coming later',
  'Ingen': 'None',
  'Magnet og Explorer': 'Magnet and Explorer',
  'alle tre oppgraderingene': 'all three upgrades',
  'alle tre oppgraderinger': 'all three upgrades',
  'Inviter venner': 'Invite friends',
  'Få 50 coins når en venn oppretter konto via lenken og bekrefter e-posten. Maks 5 venner.': 'Earn 50 coins when a friend creates an account through your link and confirms their email. Maximum 5 friends.',
  'Venner bekreftet': 'Friends confirmed',
  'Invitasjon sendt. Belønningen kommer når vennen bekrefter kontoen.': 'Invitation sent. The reward arrives when your friend confirms their account.',
  'Invitasjonen ble delt, men serverbelønningen er ikke klar ennå.': 'The invitation was shared, but server rewards are not ready yet.',
  'Gi bud': 'Place bid',
  'Alle invitasjoner brukt': 'All invites used',
  '50 coins per venn · Maks 5 venner': '50 coins per friend · Maximum 5 friends',
  'Del spillet med en venn og få coins når invitasjonen er sendt.': 'Share the game with a friend and earn coins when the invitation is sent.',
  'Du har nådd grensen på 5 invitasjoner.': 'You have reached the limit of 5 invites.',
  'Deling støttes ikke i denne nettleseren.': 'Sharing is not supported in this browser.',
  'Kunne ikke dele invitasjonen.': 'Could not share the invitation.',
  'Online-spiller': 'Online player',
  'Online-innlogging': 'Online sign-in',
  'Online-spillere': 'Online players',
  'Online-belønningen venter på serverkontroll av oppgaven.': 'The online reward is waiting for server verification of the task.',
  'Oppgavebelønninger blir aktivert når serveren kan kontrollere oppgavefremgangen.': 'Task rewards will be enabled once the server can verify task progress.',
  'Logg inn': 'Sign in',
  'Opprett konto': 'Create account',
  'Brukernavn': 'Username',
  'Velg brukernavn': 'Choose a username',
  'E-postadresse': 'Email address',
  'Passord': 'Password',
  'Minst 8 tegn': 'At least 8 characters',
  'Gjenta passord': 'Repeat password',
  'Godta cookies og lagring i nettleseren.': 'Accept cookies and browser storage.',
  'Lag en konto for å lagre spillet på nett.': 'Create an account to save your game online.',
  'eller logg inn med': 'or sign in with',
  'Apple': 'Apple',
  'Facebook': 'Facebook',
  'Google': 'Google',
  'Avbryt': 'Cancel',
  'Lukk': 'Close',
  'Velg et brukernavn.': 'Choose a username.',
  'Skriv inn e-postadressen din.': 'Enter your email address.',
  'Passordene stemmer ikke overens.': 'Passwords do not match.',
  'Du må godta cookies for å opprette konto.': 'Accept cookies to create an account.',
  'Opprett konto eller logg inn for å lagre spillet på nett.': 'Create an account or sign in to save your game online.',
  'Spillernavnet lages automatisk og kan endres i profilen senere.': 'Your player name is created automatically and can be changed later in your profile.',
  'E-post': 'Email',
  'Passord (minst 8 tegn)': 'Password (at least 8 characters)',
  'Logg inn online': 'Sign in online',
  'Opprett nettkonto': 'Create online account',
  'Online server er ikke koblet til ennå. Følg oppsettet i README.': 'The online server is not connected yet. Follow the setup guide in README.',
  'Skriv inn e-post og passord.': 'Enter your email and password.',
  'Passordet må ha minst 8 tegn.': 'Password must be at least 8 characters.',
  'Kunne ikke logge inn.': 'Could not sign in.',
  'Kunne ikke opprette konto.': 'Could not create account.',
  'Konto opprettet. Bekreft e-posten din, og logg deretter inn.': 'Account created. Confirm your email, then sign in.',
  'Kunne ikke hente nettkontoen.': 'Could not retrieve the online account.',
  'Kobler til spillserveren …': 'Connecting to the game server…',
  'Kunne ikke koble til spillserveren.': 'Could not connect to the game server.',
  'Tilkoblet spillserveren.': 'Connected to the game server.',
  'Skylagring feilet. Kontroller tilkoblingen.': 'Cloud save failed. Check your connection.',
  'Kunne ikke oppdatere online-status.': 'Could not update online status.',
  'Kunne ikke hente spillerlisten.': 'Could not load the player list.',
  'Koble til Supabase-serveren for å se spillere.': 'Connect the Supabase server to see players.',
  'Logg inn med nettkonto for å se andre spillere.': 'Sign in with an online account to see other players.',
  'Henter spillere …': 'Loading players…',
  'Online nå': 'Online now',
  'Offline': 'Offline',
  'Ingen andre spillere å vise ennå.': 'No other players to show yet.',
  'Nivå: Ingen': 'Level: None',
  'Nivå: Bronse': 'Level: Bronze',
  'Nivå: Sølv': 'Level: Silver',
  'Nivå: Gull': 'Level: Gold',
  'Nivå: Platina': 'Level: Platinum',
  'Nivå: Diamant': 'Level: Diamond',
  'Betaling er ikke koblet til ennå, så ingenting blir trukket eller levert.': 'Payments are not connected yet, so nothing will be charged or delivered.',
  'Du har sett dagens videoer. Kom tilbake i morgen.': 'You have watched today’s videos. Come back tomorrow.',
  'Vent til papirarbeidet er ferdig.': 'Wait for the paperwork to finish.',
  'Du kan ha 3 oppføringer samtidig.': 'You can have 3 listings at a time.',
  'Selger': 'Seller',
  'Overbydd': 'Outbid',
  'Meglere': 'Agents',
  'Den blå sirkelen': 'The blue circle',
  'Annet': 'Other',
  'Kontaktadressen er ikke satt opp ennå.': 'The contact address has not been configured yet.',
  'Slette spilleren og all fremgang på denne enheten?': 'Delete the player and all progress on this device?',
  'Ingen spiller er lagret på denne enheten. Velg «Ny spiller».': 'No player is saved on this device. Choose “New player”.',
  'Skriv inn et spillernavn.': 'Enter a player name.',
  'Du må godta regelverket først.': 'You must accept the rules first.',
  'Du må godta cookies først.': 'You must accept cookies first.',
  'Denne nettleseren støtter ikke GPS.': 'This browser does not support GPS.',
  'Ingen ledige plasser: oppgrader Magnet.': 'No free slots: upgrade Magnet.',
  'Boosten er allerede aktiv.': 'The boost is already active.',
  'Kontantbeholderen er full. Bruk penger eller oppgrader Spekulant.': 'Your cash container is full. Spend cash or upgrade Speculator.',
  'Du har ikke nok cash.': 'You do not have enough cash.',
  'Du har ikke nok cash til å by.': 'You do not have enough cash to bid.',
  'Du eier allerede hele eiendommen.': 'You already own the whole property.',
  'Vent til papirarbeidet er ferdig.': 'Wait for the paperwork to finish.',
  'Du kan ha 3 oppføringer samtidig.': 'You can have 3 listings at a time.',
  'Denne nettleseren støtter ikke GPS.': 'This browser does not support GPS.',
  'Du må tillate posisjon i nettleseren, og siden må åpnes med https.': 'Allow location access in your browser and open the site over HTTPS.',
  'Finner ikke posisjonen din ennå …': 'Still waiting for your location…',
  'Trykk på kartet der megleren skal.': 'Tap the map to set the agent’s destination.',
  'Ingen spillere å vise ennå.': 'There are no players to show yet.',
  'Aksjer i tomter gir leie og teller i porteføljen.': 'Land shares earn rent and count toward your portfolio.',
  'Vennelister, handel og bonus for invitasjoner kommer når spillet får en felles server.': 'Friends lists, trading and invite rewards will arrive when the game has a shared server.',
  'Samle poeng ved å kjøpe eiendommer (100), tomter (50), by på auksjoner (20) og sende meglere (50). De tre beste får coins når arrangementet er over.': 'Earn points by buying properties (100), plots (50), bidding in auctions (20), and sending agents (50). The top three receive coins when the event ends.',
  'Spillet finner ikke posisjonen min': 'The game cannot find my location',
  'Jeg får ikke kjøpt en eiendom': 'I cannot buy a property',
  'Hva er papirarbeid?': 'What is paperwork?',
  'Hvordan beregnes leien?': 'How is rent calculated?',
  'Hva er eiendomsprisene basert på?': 'How are property prices estimated?',
  'Hva teller i porteføljen?': 'What counts toward my portfolio?',
  'Fremgangen er borte': 'My progress is gone',
  'Den må være innenfor sirkelen din eller en meglers, stå på kjøpslisten, og du må ha nok cash og en ledig plass.': 'It must be within your circle or an agent’s, appear on the buy list, and you need enough cash and a free slot.',
  'Et nytt kjøp begynner å gi leie når papirarbeidet er ferdig etter ett minutt.': 'A new purchase starts earning rent after the one-minute paperwork period.',
  'Bare kjøpsverdien av eiendommer og tomter, ikke cash eller leie.': 'Only the purchase value of properties and land, not cash or rent.',
  'Du må godta regelverket først.': 'You must accept the rules first.',
  'Du må godta cookies først.': 'You must accept cookies first.',
  'Skriv inn et spillernavn.': 'Enter a player name.',
  'Denne spilleren finnes ikke på denne enheten.': 'This player is not saved on this device.',
  'language': 'Language',
};

const EN_DYNAMIC = [
  [/^GPS aktiv (.+)$/, 'GPS active $1'],
  [/^Venner bekreftet (.+) av (.+)$/, '$1 of $2 friends confirmed'],
  [/^Invitert (.+) av (.+)$/, '$1 of $2 friends invited'],
  [/^Invitasjon sendt · \+(.+) coins$/, 'Invite sent · +$1 coins'],
  [/^Innlogging med (.+) er ikke koblet til ennå\. Bruk «Ny spiller» eller «Eksisterende spiller»\.?$/, 'Sign-in with $1 is not connected yet. Use “New player” or “Existing player”.'],
  [/^Boosten koster (.+) coins\.?$/, 'The boost costs $1 coins.'],
  [/^Ingen bød på (.+)\.$/, 'No one bid on $1.'],
  [/^Versjon (.+)$/, 'Version $1'],
  [/^Nivå (\d+)\/(\d+)$/, 'Level $1/$2'],
  [/^Nivå (\d+)$/, 'Level $1'],
  [/^Du har (.+) av (.+) cash\.$/, 'You have $1 of $2 cash.'],
  [/^Du mangler (.+) coins for dette beløpet\.$/, 'You need $1 more coins for this amount.'],
  [/^Nivå (.+) · maks (.+) per påfyll · pris (.+)–(.+) coins\.$/, 'Level $1 · max $2 per top-up · price $3–$4 coins.'],
  [/^Du trenger (.+) coins for å fylle på dette beløpet\.$/, 'You need $1 coins to top up this amount.'],
  [/^(.+) cash lagt til for (.+) coins\.$/, '$1 cash added for $2 coins.'],
  [/^Dag (\d+) er klar!$/, 'Day $1 is ready!'],
  [/^Dag (\d+)$/, 'Day $1'],
  [/^Dagens premie: (.+)$/, (_, reward) => `Today's reward: ${ENGLISH[reward] ?? reward}`],
  [/^Utenfor sirkelen: gå nærmere enn (.+), eller send en megler$/, 'Outside your circle: move within $1 or send an agent'],
  [/^Du eier (.+) · (.+) · Leie (.+)\/t$/, 'You own $1 · $2 · Rent $3/h'],
  [/^Du eier (.+) · (.+) · Papirarbeid (.+)$/, 'You own $1 · $2 · Paperwork $3'],
  [/^(.+) · (.+) m unna · Verdi (.+) · (.+) solgt$/, '$1 · $2 m away · Value $3 · $4 sold'],
  [/^(.+) · Verdi (.+) · (.+) solgt$/, '$1 · Value $2 · $3 sold'],
  [/^(.+) · (.+) m · (.+) · (.+) 🤖( · du (.+))?$/, '$1 · $2 m · $3 · $4 🤖$5'],
  [/^Utenfor sirkelen: gå nærmere enn (.+) m, eller send en megler$/, 'Outside your circle: move within $1 m or send an agent'],
  [/^Kjøp helt ut til (.+) m i (.+) timer$/, 'Buy up to $1 m away for $2 hours'],
  [/^Kjøp helt ut til (.+) m i (.+) time$/, 'Buy up to $1 m away for $2 hour'],
  [/^Øker eiendomsplassene med (.+)\. Brukt (.+) av (.+)$/, 'Adds $1 property slots. Used $2 of $3'],
  [/^Øker kontantbeholderen med (.+) %\. Plass til (.+)$/, 'Increases the cash limit by $1%. Capacity: $2'],
  [/^Utvider listen over kjøpseiendommer med (.+)\. Listen har (.+)$/, 'Adds $1 properties to the buy list. The list has $2'],
  [/^Samler leien automatisk i (.+) timer · (.+) 🪙$/, 'Automatically collects rent for $1 hours · $2 🪙'],
  [/^Samler leien automatisk i (.+) timer · (.+)$/, 'Automatically collects rent for $1 hours · $2'],
  [/^\+(.+) % leie · \+(.+) coins på daglig belønning$/, '+$1% rent · +$2 coins on daily rewards'],
  [/^\+(.+) % leie$/, '+$1% rent'],
  [/^Bli (.+) · (.+) 🪙$/, (_, rank, cost) => `Become ${ENGLISH[rank] ?? rank} · ${cost} 🪙`],
  [/^Du har (.+) coins\. Oppgraderingene gjelder hele spillet ditt\.$/, 'You have $1 coins. These upgrades affect your whole game.'],
  [/^Du har (.+) coins$/, 'You have $1 coins'],
  [/^\+(.+) kr\/t$/, '+$1 NOK/h'],
  [/^(.+) kr\/t$/, '$1 NOK/h'],
  [/^Samle leie: (.+)$/, 'Collect rent: $1'],
  [/^(.+) av (.+) videoer igjen i dag$/, '$1 of $2 videos left today'],
  [/^(.+) av (.+) videoer igjen$/, '$1 of $2 videos left'],
  [/^(.+)\/ (.+) videoer igjen i dag$/, '$1/$2 videos left today'],
  [/^Fremme om (.+)$/, 'Arrives in $1'],
  [/^Slutter om (.+)$/, 'Ends in $1'],
  [/^Neste belønning om (.+)$/, 'Next reward in $1'],
  [/^(.+) er på vei til (.+)\.$/, '$1 is travelling to $2.'],
  [/^(.+) er fremme i (.+)!$/, '$1 has arrived in $2!'],
  [/^(.+) er fremme i (.+)$/, '$1 has arrived in $2'],
  [/^(.+) er i (.+)$/, '$1 is in $2'],
  [/^Du endte på #(.+)( og fikk (.+) coins)?\.$/, 'You finished #$1$2.'],
  [/^Du ble overbydd på (.+)\. Pengene er tilbake\.$/, 'You were outbid on $1. Your cash has been returned.'],
  [/^Du fikk ikke (.+)\. Pengene er tilbake\.$/, 'You did not win $1. Your cash has been returned.'],
  [/^Tilbudet ble godtatt! Du kjøpte (.+) av (.+)\.$/, 'Offer accepted! You bought $1 of $2.'],
  [/^Tilbudet ble avslått\. Prøv et høyere bud\.$/, 'The offer was declined. Try a higher bid.'],
  [/^Du kjøpte (.+) av (.+)\.$/, 'You bought $1 of $2.'],
  [/^Du kjøpte (.+) av (.+)$/, 'You bought $1 of $2'],
  [/^Du kjøpte (.+)!$/, 'You bought $1!'],
  [/^Du kjøpte (.+)$/, 'You bought $1'],
  [/^Du vant (.+)!$/, 'You won $1!'],
  [/^(.+) ble solgt for (.+)\.(.*)$/, '$1 was sold for $2.$3'],
  [/^(.+) ble solgt for (.+)\.$/, '$1 was sold for $2.'],
  [/^(.+) kjøp igjen$/, '$1 purchases remaining'],
  [/^Oppgaver (.+)\/(.+)$/, 'Tasks $1/$2'],
  [/^Brukt (.+) av (.+)$/, 'Used $1 of $2'],
  [/^Listen har (.+)$/, 'List contains $1'],
  [/^Plass til (.+)$/, 'Capacity: $1'],
  [/^Fremgang (.+)$/, 'Progress $1'],
  [/^Du ligger på #(.+)$/, 'You are ranked #$1'],
  [/^Papirarbeid (.+)$/, 'Paperwork: $1'],
  [/^Leie (.+)$/, 'Rent $1'],
  [/^(.+) m unna$/, '$1 m away'],
  [/^(.+) kr igjen til nivå (.+)$/, '$1 remaining to reach level $2'],
  [/^(.+) igjen til nivå (.+)$/, '$1 remaining to reach level $2'],
  [/^(.+) gjenstander$/, '$1 items'],
  [/^(.+) gjenstand$/, '$1 item'],
  [/^(.+) av (.+) gjenstander$/, '$1 of $2 items'],
  [/^(.+) av (.+)$/, '$1 of $2'],
  [/^Kjøp (.+) · (.+)$/, 'Buy $1 · $2'],
  [/^Kjøp \((.+)\)$/, 'Buy ($1)'],
  [/^Oppgrader \((.+)\)$/, 'Upgrade ($1)'],
  [/^Selg \((.+)\)$/, 'Sell ($1)'],
  [/^Bruk (.+) t \((.+)\)$/, 'Use $1 h ($2)'],
  [/^Ansett en megler · (.+) 🪙$/, 'Hire an agent · $1 🪙'],
  [/^\d+ timer$/, (match) => `${match.match(/\d+/)[0]} hours`],
  [/^Hurtigsalg (.+)$/, 'Quick sale $1'],
  [/^Belønning: (.+)$/, (_, reward) => `Reward: ${reward.replaceAll('Dobbel leie', 'Double rent').replaceAll(' og ', ' and ').replace(/(\d+)-timers billett/g, '$1-hour ticket')}`],
  [/^NOK (.+)$/, 'NOK $1'],
  [/^Dag (.+) er klar!$/, 'Day $1 is ready!'],
  [/^(.+) av (.+) videoer igjen$/, '$1 of $2 videos left'],
  [/^(.+)\/(\d+) videoer igjen i dag$/, '$1/$2 videos left today'],
  [/^(.+) timer$/, '$1 hours'],
  [/^Magnet · nivå (.+)$/, 'Magnet · level $1'],
  [/^Speculator · nivå (.+)$/, 'Speculator · level $1'],
  [/^Spekulant · nivå (.+)$/, 'Speculator · level $1'],
  [/^Explorer · nivå (.+)$/, 'Explorer · level $1'],
  [/^Øker eiendomsplassene med (.+)\. Brukt (.+) av (.+)$/, 'Adds $1 property slots. Used $2 of $3'],
  [/^Øker kontantbeholderen med (.+) %\. Plass til (.+)$/, 'Increases the cash limit by $1%. Capacity: $2'],
  [/^Utvider listen over kjøpseiendommer med (.+)\. Listen har (.+)$/, 'Adds $1 properties to the buy list. The list has $2'],
  [/^Du har (.+) coins\. Oppgraderingene gjelder hele spillet ditt\.$/, 'You have $1 coins. These upgrades affect your whole game.'],
  [/^\+(.+) % leie · \+(.+) coins på daglig belønning$/, '+$1% rent · +$2 coins on daily rewards'],
  [/^(.+) coins · (.+) kr · Magnet$/, (_, coins, amount) => `${coins} coins · ${amount} NOK · Magnet`],
  [/^(.+) coins · (.+) kr · Magnet og Explorer$/, (_, coins, amount) => `${coins} coins · ${amount} NOK · Magnet and Explorer`],
  [/^(.+) coins · (.+) kr · alle tre oppgraderinger$/, (_, coins, amount) => `${coins} coins · ${amount} NOK · all three upgrades`],
  [/^(.+) % leie · (.+) coins på daglig belønning$/, '$1% rent · $2 coins on daily rewards'],
  [/^VIP PASS · Nivå: (.+)$/, (_, rank) => `VIP PASS · Level: ${ENGLISH[rank] ?? rank}`],
  [/^(.+)-timers billett × (.+)$/, '$1-hour ticket × $2'],
  [/^Gi bud · (.+)$/, 'Place bid · $1'],
  [/^Aktiv (.+)$/, 'Active $1'],
  [/^(.+) av (.+)$/, '$1 of $2'],
  [/^Du har (.+)$/, 'You have $1'],
  [/^(.+) × Dobbel leie og 1 × (.+)-timers billett$/, '$1 × Double rent and 1 × $2-hour ticket'],
  [/^(.+) × Dobbel leie$/, '$1 × Double rent'],
  [/^(.+) oppgaver (.+)\/(.+)$/, '$1 tasks $2/$3'],
  [/^(.+) · verdi (.+)$/, '$1 · value $2'],
  [/^Verdi (.+) · du eier (.+)$/, 'Value $1 · you own $2'],
  [/^På auksjon · verdi (.+)$/, 'At auction · value $1'],
  [/^Du har (.+) av (.+)$/, 'You have $1 of $2'],
  [/^Du eier (.+) av (.+)$/, 'You own $1 of $2'],
  [/^(.+) coins · (.+)$/, '$1 coins · $2'],
];

const LANGUAGE_INFO = (code) => LANGUAGES.find((item) => item.code === code) ?? LANGUAGES[0];
const currentLocale = () => state?.locale ?? 'no';
const intlLocale = () => LANGUAGE_INFO(currentLocale()).locale;
const ORIGINAL_TEXT = new WeakMap();
const ORIGINAL_ATTRIBUTES = new WeakMap();

function translateText(value) {
  const source = String(value ?? '');
  if (currentLocale() !== 'en') return source;
  const trimmed = source.trim();
  const decorated = trimmed.match(/^([^\p{L}\p{N}]+)\s+(.+)$/u);
  const prefix = decorated ? `${decorated[1]} ` : '';
  const candidate = decorated ? decorated[2] : trimmed;
  let translated = ENGLISH[candidate];
  if (!translated) {
    for (const [pattern, replacement] of EN_DYNAMIC) {
      if (pattern.test(candidate)) {
        translated = candidate.replace(pattern, replacement);
        break;
      }
    }
  }
  if (!translated) translated = candidate;
  if (translated === candidate) {
    // Translate safe labels embedded in generated descriptions without altering proper names.
    const fragments = [
      [' · Verdi ', ' · Value '], [' m unna', ' m away'], [' solgt', ' sold'],
      [' · du ', ' · you '], ['Dine aksjer', 'Your shares'], ['Eies av', 'Owned by'],
      ['Ledig', 'Available'], ['Verdi', 'Value'], ['Papirarbeid', 'Paperwork'],
      ['Slutt', 'Ends'], ['Ingen ledige plasser', 'No free slots'],
    ];
    translated = candidate;
    for (const [from, to] of fragments) translated = translated.replaceAll(from, to);
  }
  return source.replace(trimmed, prefix + translated);
}

function localizeNodeText(node, source) {
  const original = String(source ?? '');
  node.textContent = translateText(source);
  if (node.firstChild?.nodeType === Node.TEXT_NODE) ORIGINAL_TEXT.set(node.firstChild, original);
  return node;
}

function applyTranslations(root = document.body) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!node.nodeValue.trim()) continue;
    if (!ORIGINAL_TEXT.has(node)) ORIGINAL_TEXT.set(node, node.nodeValue);
    const original = ORIGINAL_TEXT.get(node);
    const leading = original.match(/^\s*/)?.[0] ?? '';
    const trailing = original.match(/\s*$/)?.[0] ?? '';
    node.nodeValue = leading + translateText(original.trim()) + trailing;
  }
  const attrs = ['placeholder', 'title', 'aria-label', 'alt'];
  for (const el of root.querySelectorAll('*')) {
    let originals = ORIGINAL_ATTRIBUTES.get(el);
    if (!originals) {
      originals = {};
      ORIGINAL_ATTRIBUTES.set(el, originals);
    }
    for (const attr of attrs) {
      if (!el.hasAttribute(attr)) continue;
      if (!(attr in originals)) originals[attr] = el.getAttribute(attr);
      el.setAttribute(attr, translateText(originals[attr]));
    }
  }
}

function setupTranslations() {
  document.documentElement.lang = currentLocale() === 'en' ? 'en' : 'no';
  applyTranslations();
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (!ORIGINAL_TEXT.has(node)) ORIGINAL_TEXT.set(node, node.nodeValue);
          node.nodeValue = translateText(ORIGINAL_TEXT.get(node));
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          applyTranslations(node);
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function changeLanguage(code) {
  if (!LANGUAGES.some((item) => item.code === code && item.ready)) return;
  state.locale = code;
  document.documentElement.lang = code === 'en' ? 'en' : 'no';
  save();
  closeSheet();
  const page = view.page;
  const tab = view.tab;
  applyTranslations();
  showPage(page, tab);
  applyTranslations();
}

