# Libreria Carte

![versione](https://img.shields.io/badge/versione-3.15.0-e0791f) ![tipo](https://img.shields.io/badge/app-PWA-7aa2ff) ![piattaforme](https://img.shields.io/badge/Android%20%7C%20PC-installabile-4f5b73)

App personale per gestire una collezione di carte **Magic: The Gathering** organizzata in scatole: sai sempre **se possiedi una carta, in quale stampa e in quale scatola si trova**, prepari i mazzi spuntando le carte man mano che le prendi e stampi le etichette per le scatole.

Funziona nel browser e si installa come app su Android e su PC. I dati restano sul dispositivo e si sincronizzano in automatico tra i dispositivi tramite il cloud.

---

## Indice

- [Funzioni](#funzioni)
- [Installazione](#installazione)
- [Primi passi](#primi-passi)
- [Sincronizzazione e backup](#sincronizzazione-e-backup)
- [Struttura del progetto](#struttura-del-progetto)
- [Aggiornare l'app](#aggiornare-lapp)
- [Risoluzione dei problemi](#risoluzione-dei-problemi)
- [Limiti noti](#limiti-noti)
- [Cronologia delle versioni](#cronologia-delle-versioni)
- [Crediti e avvertenze](#crediti-e-avvertenze)

---

## Funzioni

### Home
- Totale delle carte, stampe diverse, espansioni, scatole e carte senza posizione.
- Indicatore dello **spazio di archivio** usato sul dispositivo.
- Una **tessera per ogni scatola**, con numero, quantità e barra di riempimento: toccandola si apre la Collezione già filtrata su quella scatola.
- Accesso rapido alle **Etichette**, con il numero di scatole da stampare.

### Prelievo mazzo
- Incolli una lista nel formato delle app di mazzi, per esempio `4 Lightning Bolt` oppure `1 Thor, God of Thunder (MSH) 45`.
- Per ogni carta vedi se la possiedi e in quale scatola si trova. Le righe sono ordinate per posizione, così fai un solo giro.
- Se la lista indica **edizione e numero**, viene cercata quella stampa precisa; se non la possiedi, vedi le altre edizioni disponibili.
- Spunta **presa / da prendere**, con la riga che si colora.
- I nomi scritti in modo impreciso vengono riconosciuti tramite Scryfall.

### Collezione
- Una sola barra compatta: ricerca per nome, numero di collezione, **Filtri**, **Aggiungi**, **Altre azioni**.
- Filtri per espansione, categoria e posizione, raggruppamento per espansione, categoria o posizione.
- Vista **a griglia** con le immagini e la targhetta della scatola, oppure **a elenco** per correggere le posizioni a mano.
- **Selezione multipla**: selezioni decine o centinaia di carte e assegni la stessa scatola in un colpo solo.
- **Anteprima 3D** della carta: si gira entrando e si inclina seguendo il dito; le copie foil hanno un riflesso iridescente.
- Importazione del CSV di UrzaGatherer, esportazione e importazione di backup in JSON.

### Scansiona (v3.8 – 3.9)
- **v3.33 · Destinazione**: dalla coda le carte vanno in **Collezione**, nella **Wishlist generale**, in un **nuovo mazzo** o in un mazzo o bozza che c'è già (per i mazzi si può aggiungerle anche alla collezione). Se Scryfall non risponde restano in coda.
- **v3.34 · Coda**: aprendo la coda sul telefono la fotocamera si ferma e riparte alla chiusura. Le stampe da scegliere hanno l'immagine; toccando la carta la vedi in grande. Le lingue sono solo italiano e inglese.
- **v3.36 · Camera fissa (PC)**: con una webcam montata su un supporto apri Scansiona, metti una carta sotto la camera e premi **Trova la carta**; poi cambi le carte e l'app le legge da sola. La sagoma si può anche trascinare e ingrandire con la rotella. Solo su PC, `camfissa.js`.
- **v3.32 · Immagine (veloce), solo su telefono**: la carta si riconosce dal disegno mentre la inquadri, senza foto e senza IA. Una piccola rete neurale nostra trova i bordi, la carta viene raddrizzata e confrontata con un archivio di tutte le carte (circa 17 MB, scaricato la prima volta e aggiornato da solo). La carta entra subito in coda; numero, sigla e lingua si leggono in sottofondo per scegliere la stampa, e se non bastano la riga resta "da controllare". Gli altri modi di lettura restano nel menu; su PC questo modo non c'è.
- Fotocamera posteriore con la sagoma della carta: in **Raffica** la lettura parte da sola quando la carta è ferma (vibrazione a ogni carta letta), in manuale con il tasto.
- Il testo si legge **sul telefono** con Tesseract.js (gratuito; al primo uso scarica il lettore, poi resta sul dispositivo). Legge solo due piccole zone: la riga in basso con **sigla, numero e lingua** e, per le carte vecchie, il **nome**.
- Stampa esatta da Scryfall (anche nella lingua letta, con il nome italiano); dal solo nome propone le stampe possibili da scegliere con un tocco.
- **Coda di conferma**: sicura / da controllare / già posseduta, foil, quantità e scatola per ogni carta; la stessa carta letta due volte di fila diventa ×2. La coda resta salvata se chiudi l'app.
- **Copie multiple**: ogni copia letta si somma alla riga con stessa stampa, foil e scatola (8 Fulmini = Fulmine ×8), anche se in mezzo passano altre carte. Una nuova copia conta dopo che la carta precedente è stata tolta o coperta.
- **Sto scansionando**: tutte le espansioni, un blocco (es. Tempest, Stronghold, Exodus) o una sola espansione. La ricerca resta dentro quelle espansioni (utile per le carte vecchie senza sigla) e una carta di fuori non entra in coda: compare un avviso con "Aggiungi comunque".
- Le carte confermate finiscono da sole nella loro espansione, in base alla sigla della stampa.
- **Foil** vale per tutte le carte successive finché non lo spegni; torcia se il telefono la supporta. Tasto rapido in Home e nella Collezione.
- **v3.17 · Tutto schermo**: sul telefono la fotocamera occupa tutto lo schermo (anche senza barra di stato), sagoma della carta più grande, comandi sopra l'immagine e ✕ per uscire.
- **v3.17 · Lettura migliore**: testo ingrandito alla misura giusta, seconda prova in bianco e nero, correzione delle confusioni tipiche (O/0, I/1), **controllo incrociato** tra numero e nome (se non corrispondono vince il nome) e ricerca per parole quando il nome è letto con errori.
- **v3.17 · IA come rinforzo**: se il testo non basta, la foto della carta va al Worker (`POST /vedi`, Workers AI con modello che vede le immagini) che legge nome, sigla, numero e lingua; l'app verifica sempre su Scryfall. Nuovo modo di lettura **Solo IA**.
- **v3.17 · Calibrazione**: in coda il tasto ✎ corregge una carta sbagliata cercando il nome giusto. Le correzioni (sigla letta male → sigla giusta, nome letto male → nome giusto) vengono **imparate** e usate da sole la volta dopo. Con **Calibrazione** attiva ogni lettura (testo letto, risultato, piccola foto e correzioni) va in un registro sul telefono, da esportare con "Esporta registro".

### Mazzi: colonne, riepilogo e cartelle (v3.18)
- Nuova vista **Per costo**: una colonna per ogni costo di mana (0, 1, 2… 7 o più) con le carte impilate e il numero di carte in alto; le terre stanno in una colonna a parte. Restano **Per tipo** ed **Elenco**.
- **Riga di riepilogo** sopra i tasti: creature, altre magie, terre e totale, con il badge del formato in uso (✓ tutte legali, ✕ e il numero di carte che non vanno bene, oppure carte presenti / richieste). Toccando il badge si va al riquadro Formato.
- **Cartelle**: con il tasto cartella accanto al nome metti un mazzo o una bozza in una cartella (vuoto = nessuna). Nell'elenco le cartelle si aprono e chiudono e si sincronizzano col cloud insieme al mazzo.
- **Ricerca** in cima all'elenco: trova i mazzi per nome, cartella o per una carta contenuta (nome italiano o inglese).
- Simboli di mana e delle espansioni presi da Scryfall (SVG ufficiali) in tutta l'app.

### Campo del mazzo (v3.7)
- Mentre scrivi compaiono i suggerimenti: nome anche in parte, in italiano o in inglese, con scatola se la possiedi. Invio aggiunge il primo.
- Incollando il link di un mazzo (Archidekt, Moxfield, TappedOut, MTGGoldfish, Deckstats, Scryfall) la lista viene importata tramite il Worker, con le stampe indicate dal sito. Moxfield blocca spesso le richieste automatiche: in quel caso esporta la lista e incollala.

### Spunti e Analisi mazzo (v3.6)
- **Spunti su una carta**: in una bozza o in un mazzo, doppio tocco su una carta o tasto **i**. Su PC si apre un pannello a destra accanto alla bozza, sul telefono un foglio dal basso (il tasto indietro lo chiude). Quattro schede: **Giocate insieme** (EDHREC: percentuale dei mazzi e sinergia), **Combo** e **Quasi combo** (Commander Spellbook: a quelle quasi complete manca un solo pezzo rispetto al mazzo), **Alternative** (carte simili da EDHREC completate con Scryfall, con tasto **Scambia**). Ogni carta mostra se la possiedi e in quale scatola, con **+ Bozza/Mazzo** e **✦** per la wishlist generale.
- **Analisi mazzo**: riquadri (carte, costo medio, terre, possedute, scatole da aprire, combo), ruoli rispetto ai riferimenti Commander dalle etichette di Scryfall, colori con le terre consigliate, carte da procurare, combo complete e quasi combo, carte consigliate sommando gli spunti EDHREC delle tue carte.
- Le combo passano da un **Worker Cloudflare gratuito**: istruzioni in `worker/LEGGIMI.md`. L'indirizzo si incolla nella scheda Combo.

### Barra laterale (v3.5)
- Più stretta. Il menu con i nomi si apre a tendina **sopra** la sezione, senza spostare niente, e si chiude toccando fuori o con il tasto indietro.
- Un tocco su un'altra icona apre quella sezione; un secondo tocco sull'icona già scelta apre il menu.
- Icone animate alla selezione: la casa saltella, le spunte si disegnano, le carte si aprono a ventaglio, i livelli delle espansioni si aprono e si reimpilano, la lente manda un riflesso, la nuvola fluttua e sincronizza.

### Formati, ban e bracket (v3.14)

- In ogni bozza e mazzo un riquadro **Formato**: il formato si sceglie a mano oppure resta automatico, suggerito dall'analisi delle carte (numero di carte, copie singole, leggendari, legalità).
- **Avvisi** per carte bandite, ristrette, non legali o con troppe copie nel formato, con un badge sulla carta (BAN, R, ✕, ×) e un riepilogo veloce degli altri formati. Dati di legalità da Scryfall, rinnovati ogni 3 giorni.
- Per Commander e Brawl, **bracket stimato** (sistema ufficiale 1-5): Game Changers, turni extra, distruzione di terre di massa, tutor e combo a 2 carte (Commander Spellbook). Lo stesso riquadro, più dettagliato, è nell'Analisi mazzo.

### Base di mana (v3.15)

- Nell'Analisi mazzo il riquadro **Base di mana**: terre nel mazzo e terre consigliate (regressioni di Frank Karsten su costo medio e pescate/accelerazioni economiche).
- **Fonti per colore**: quante fonti servono per lanciare in curva la magia più esigente di ogni colore (probabilità ipergeometrica, soglia 89 + costo %), confrontate con quelle del mazzo. Le fetch contano per i tipi che cercano.
- **Terre doppie adatte** ai colori del mazzo e legali nel suo formato (Scryfall, ordinate per popolarità), divise in stappate, condizionate e tappate, prima quelle che possiedi, con il tasto per aggiungerle.

### Cassetti e file (v3.13)

- Le posizioni si scrivono **C2-F3** (cassetto 2, fila 3); si può digitare anche `2-3`, `2.3` o `2 3`. Nella Ricerca `C2` mostra tutto il cassetto.
- Home → **Cassetti**: numero di cassetti, file per cassetto, capienza di ogni fila (anche fila per fila), conversione delle vecchie scatole con "Proponi in ordine" e "Annulla l'ultima conversione". Le impostazioni si sincronizzano con Firebase.
- Pressione lunga su una fila nella Home: capienza di quella fila.

### App per Android (v3.13)

L'APK (cartella `android/`, compilata da GitHub Actions) apre l'app di GitHub Pages: i contenuti si aggiornano da soli. Gli aggiornamenti dell'APK compaiono come finestra o come versione colorata in alto e si installano dentro l'app. Segreti del repo: `KEYSTORE_B64`, `KEYSTORE_PASS`. Per una nuova APK: cambia `android/versione.txt` (e `android/novita.txt`).

### Ricerca
- **Tre colonne** (v3.4): al centro le carte trovate su Scryfall, a destra, più stretta, le stampe che possiedi con la scatola. Toccando una carta si apre a sinistra la scheda completa: testo in italiano e inglese ufficiale, legalità, tutte le stampe divise per espansione e sottoespansione con la tua scatola, carte collegate, rulings. Dalla scheda aggiungi la stampa scelta alla collezione (scatola e foil) o a una bozza, un mazzo o la wishlist.
- **Filtri** stile Scryfall: colori (esattamente, almeno, al massimo, identità Commander), rarità, tipo e sottotipo, costo di mana, forza e costituzione, formato e "può essere comandante", testo delle regole, parola chiave, artista, possesso, ordinamento e campo per la sintassi Scryfall libera.
- Una riga per ogni stampa posseduta, con espansione, numero, quantità e posizione.
- Campi per restringere per set e numero di collezione.

### Etichette per le scatole
- **Loghi 1 × 1 cm**: un simbolo per ogni espansione presente in una scatola, da attaccare fuori.
- **Separatori 4 × 0,9 cm**: simbolo e nome completo, uno per espansione dentro la scatola.
- L'app ricorda cosa hai già stampato e propone solo le scatole **nuove o cambiate**.
- Stampa su A4 adesivo o salvataggio in PDF, con guide di taglio.

### Cloud
- **Sincronizzazione automatica** tra i dispositivi: ogni carta è sincronizzata singolarmente, vince la modifica più recente.
- **Backup automatico giornaliero** nel cloud, con gli ultimi 7 giorni sempre disponibili per il ripristino.

### Aspetto e comodità
- Tema **chiaro, scuro o automatico**.
- Simboli di mana e delle espansioni: SVG ufficiali di Scryfall (simboli.js); icone dei tipi di carta (Mana).
- Sfondi decorativi diversi per ogni pagina, colorati con il tema.
- **Swipe** orizzontale per passare da una scheda all'altra.
- **Tasto indietro** del telefono: chiude anteprime e pannelli, poi torna alla scheda precedente.
- Funzionamento **offline** e pulsante **Installa** dove il browser lo consente.
- Numero di versione sempre visibile accanto al titolo.

---

## Installazione

L'app è pubblicata con **GitHub Pages**.

1. Apri l'indirizzo dell'app nel browser: `https://TUOUTENTE.github.io/libreria-carte/`.
2. Installala:
   - **Android (Chrome)**: menu ⋮ → *Installa app* oppure il pulsante **Installa** in alto.
   - **PC (Chrome / Edge)**: icona di installazione nella barra degli indirizzi oppure il pulsante **Installa**.
3. Dopo l'installazione l'app si apre a schermo intero, con la sua icona, e funziona anche senza connessione.

> Le immagini delle carte e i dati di Scryfall richiedono internet: offline si vedono solo quelli già scaricati.

---

## Primi passi

### Importare la collezione
In **Collezione → Altre azioni → Importa** carica l'esportazione **CSV** di UrzaGatherer. Le colonne usate sono:

| Colonna | Uso |
|---|---|
| `Scryfall ID` | identifica la stampa esatta |
| `Name (English)` / `Name` | nome della carta |
| `Count` | quantità |
| `Foil count`, `Special foil count` | copie foil |
| `Set code`, `Set` | codice e nome dell'espansione |
| `Number` | numero di collezione |
| `Type` | categoria (creatura, terra, istantaneo…) |

Le facce posteriori delle carte doppie vengono unite automaticamente alla faccia frontale. Reimportare il file aggiorna le quantità e **conserva le posizioni** già assegnate.

### Assegnare le posizioni
- **Una carta alla volta**: in vista elenco, scrivi la scatola nel campo della posizione.
- **Molte carte insieme**: filtra (per esempio un'espansione), *Seleziona tutte le filtrate*, scrivi la scatola nella barra in basso e premi *Assegna*.
- **Aggiungendo carte**: nel pannello *Aggiungi* la posizione resta compilata finché non passi alla scatola successiva.

---

## Sincronizzazione e backup

La sincronizzazione usa **Firebase Realtime Database** con accesso tramite **email e password**.

### Configurazione di Firebase (una volta sola)
1. Crea un progetto su [console.firebase.google.com](https://console.firebase.google.com).
2. **Realtime Database** → crea il database (regione Europa, modalità bloccata) e pubblica queste regole:

```json
{
  "rules": {
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    }
  }
}
```

3. **Authentication** → abilita *Email/Password* e crea il tuo utente.
4. **Impostazioni progetto → Le tue app → Web**: copia il blocco `firebaseConfig` e inseriscilo in `cloud.js` (costante `FBCFG`).

La configurazione web di Firebase non è un segreto: i dati sono protetti dalle regole e dal login. Ogni utente può leggere e scrivere solo i propri dati.

### Uso
- Nella scheda **Cloud** inserisci email e password e premi *Accedi e sincronizza*: le volte successive l'app si ricollega da sola.
- Al primo collegamento di un dispositivo che ha già dati diversi, l'app chiede quale versione tenere.
- **Backup**: una copia al giorno, al primo collegamento della giornata. Si tengono gli ultimi 7 giorni; *Ripristina* riporta la collezione a quella data su tutti i dispositivi. *Fai un backup adesso* è utile prima di operazioni grosse.

### Dove stanno i dati
| Dove | Cosa |
|---|---|
| Dispositivo (IndexedDB) | copia completa della collezione, salvata in background |
| Cloud: `users/<uid>/cards` | una riga per stampa, sincronizzata in tempo reale |
| Cloud: `users/<uid>/bk`, `bkidx` | backup giornalieri e relativo indice |
| Dispositivo (localStorage) | preferenze (tema, vista), stato delle etichette stampate, vecchia copia di riserva |

---

## Struttura del progetto

| File | Contenuto |
|---|---|
| `index.html` | struttura delle pagine |
| `style.css` | grafica, temi chiaro/scuro, animazioni, stampa delle etichette |
| `app.js` | nucleo: dati, archivio IndexedDB, navigazione, swipe, Scryfall |
| `simboli.js` | simboli di mana e delle espansioni (SVG di Scryfall) |
| `home.js` | Home, statistiche, scatole, indicatore dello spazio |
| `prelievo.js` | lettura delle liste mazzo e stato presa / da prendere |
| `collezione.js` | Collezione, filtri, selezione multipla, importazione, anteprima 3D, pannelli |
| `ricerca.js` | ricerca per stampa |
| `scan.js` | Scansiona: fotocamera, lettura del testo, coda di conferma |
| `scanv.js` | Scansiona dall'immagine (solo telefono): archivio, riconoscimento, scelta della stampa |
| `visione.js`, `rete.bin` | bordi della carta (rete neurale), impronta dell'immagine e confronto |
| `strumenti/` | creazione dell'archivio delle carte, lanciata ogni settimana da GitHub (ramo `archivio`) |
| `etichette.js` | loghi e separatori per le scatole |
| `cloud.js` | sincronizzazione Firebase e backup |
| `ui.js` | tema, installazione, avvio |
| `sw.js` | copia offline (service worker) |
| `manifest.webmanifest` | dati per l'installazione come app |
| `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `libreria.ico` | icone |
| `bg-vetrata.png`, `bg-mana.png`, `bg-simbolo.png` | sfondi decorativi |

Il codice è JavaScript senza framework né passaggi di compilazione: i file si caricano così come sono.

---

## Aggiornare l'app

1. Carica su GitHub solo i file modificati, sostituendo quelli esistenti.
2. Attendi che il lavoro di pubblicazione in **Actions** sia completato (spunta verde).
3. Apri l'app: online scarica sempre la versione più recente. Controlla il numero accanto al titolo.

Se cambiano le **icone**, su Android e su PC serve disinstallare e reinstallare l'app; su Windows a volte anche un riavvio.

---

## Risoluzione dei problemi

| Problema | Soluzione |
|---|---|
| L'app resta ferma sul logo | apri l'indirizzo con `?reset=1`: cancella solo i dati di questa app sul dispositivo, che poi tornano dal cloud |
| Vuoi avviarla senza collegarti al cloud | apri l'indirizzo con `?safe=1` |
| Si vede ancora una versione vecchia | scheda **Cloud → Aggiorna l'app** oppure ricarica forzata (`Ctrl + Maiusc + R` su PC) |
| Compare una striscia rossa in basso | è il messaggio di errore: copialo per capire la causa |
| L'accesso non va a buon fine | controlla email e password in Firebase → Authentication e che le regole siano pubblicate |

---

## Limiti noti

- Se Scryfall non ha l'icona di un set, nelle etichette al suo posto viene stampato il codice del set.
- Le etichette vanno stampate **al 100%**, senza adattamento alla pagina, altrimenti le misure cambiano.
- Lo stato "già stampato" delle etichette è salvato sul singolo dispositivo.
- La griglia mostra fino a 600 carte alla volta, l'elenco fino a 1.000: per vedere le altre si usano filtri o raggruppamenti.
- Rimuovere un'importazione CSV non elimina le carte non più presenti nel file.

---

## Cronologia delle versioni

| Versione | Novità principali |
|---|---|
| 1.0 – 1.2 | prime schede Prelievo, Collezione e Ricerca; importazione CSV; filtri, categorie e anteprime da Scryfall |
| 1.3 – 1.5 | installazione come app (PWA), icone, numero di collezione, ricerca fissa, selezione multipla |
| 1.6 – 1.13 | sincronizzazione Firebase; correzioni di prestazioni e di avvio; ripristino con `?reset=1` e `?safe=1` |
| 1.7 – 1.8 | restyling blu chiaro/scuro, Home con le scatole, simboli delle espansioni, anteprima 3D, animazioni |
| 1.14 – 1.15 | indicatore della memoria, tasto indietro, anteprima centrata sul telefono, pulsante Installa |
| 2.0 | codice diviso in più file |
| 2.1 | etichette per le scatole |
| 2.2 | archivio locale IndexedDB e backup automatici nel cloud |
| 2.3 | Collezione compatta con pannelli a scomparsa |
| 2.4 | sfondi decorativi per pagina |
| 2.5 – 2.5.1 | swipe tra le schede e animazioni di passaggio più pulite |
| 3.37 | Scansione: l'edizione si riconosce anche dal simbolo, prima ancora di leggere la riga in basso |
| 3.36 | Camera fissa su PC: webcam su un supporto, la carta si trova da sola, la sagoma segue la pila che cresce, un bip a ogni carta |
| 3.35 | Scansione tarata su 103 carte vere: lingua ed edizione lette meglio e molto prima, telefono più riposato |
| 3.34 | Coda delle scansioni leggera anche con centinaia di carte, fotocamera in pausa mentre ci lavori, immagini delle stampe da scegliere, solo italiano e inglese |
| 3.33 | Dalla scansione direttamente in un mazzo nuovo o esistente, o nella wishlist |
| 3.32 | Scansione dall'immagine sul telefono: molto più veloce, con rete neurale nostra e archivio di tutte le carte |
| 3.31 | Ricerca nei negozi: per le carte non visibili, link alla pagina del negozio con il nome già copiato |
| 3.30 | Ricerca nei negozi: scegli offerte e quantità, il totale conta solo quelle |
| 3.29 | Ricerca nei negozi: filtro per lingua e foil / non foil |
| 3.28 | Negozi preferiti: lista gestita da te, ricerca in uno, in alcuni o in tutti insieme; prezzi salvati in modo stabile, senza riscaricarli a ogni apertura |
| 3.27 | Prezzi, vista Negozio: quantità e prezzi di un solo venditore CardTrader per carte scelte, mazzi e wishlist |
| 3.18 | Mazzi: vista per costo di mana, riga di riepilogo con legalità, cartelle e ricerca; simboli di mana e set da Scryfall |
| 3.17 | Scansiona a tutto schermo, lettura migliore con controllo incrociato e IA, calibrazione con correzioni imparate e registro esportabile |
| 3.9 | Scansiona: copie multiple sommate, scansione limitata a un blocco o a un'espansione |
| 3.8 | Scansiona: scansione a raffica con la fotocamera, lettura del testo sul telefono, stampa esatta da Scryfall, coda di conferma con scatola e foil |

---

## Crediti e avvertenze

- **Dati e immagini delle carte**: [Scryfall](https://scryfall.com), tramite la sua API pubblica.
- **Simboli di mana e delle espansioni**: [Scryfall](https://scryfall.com/docs/api/card-symbols) (elenchi tenuti sul dispositivo per una settimana).
- **Simboli del mana e dei tipi**: [Mana](https://mana.andrewgioia.com/) di Andrew Gioia.
- **Caratteri**: Cinzel e Inter, tramite Google Fonts.
- **Cloud**: Firebase di Google.
- Per le licenze di font e librerie si rimanda ai rispettivi progetti.

Questo è un progetto personale e non ufficiale, non affiliato né approvato da Wizards of the Coast. *Magic: The Gathering*, i simboli del mana e delle espansioni e le immagini delle carte sono proprietà di Wizards of the Coast.
