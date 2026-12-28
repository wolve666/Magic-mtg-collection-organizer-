# Worker Cloudflare per le combo (Commander Spellbook)

Commander Spellbook non risponde direttamente alle app nel browser: questo Worker fa da ponte. Il piano gratuito di Cloudflare basta e avanza (100.000 richieste al giorno; le combo di una carta restano in cache per un giorno).

## Pubblicazione (una volta sola, circa 5 minuti)

1. Vai su https://dash.cloudflare.com e crea un account gratuito (o accedi).
2. Menu a sinistra **Compute (Workers)** → **Workers & Pages** → **Create** → **Create Worker** (modello "Hello World").
3. Nome: `libreria-combo` → **Deploy**.
4. Premi **Edit code**, cancella tutto il contenuto di `worker.js` nell'editor e incolla il file `worker.js` di questa cartella → **Deploy**.
5. Copia l'indirizzo del Worker, tipo `https://libreria-combo.TUONOME.workers.dev`. Aprendolo nel browser deve comparire `{"ok":true,...}`.
6. L'indirizzo `https://libreria-combo.wolve666.workers.dev` è già dentro l'app (dalla v3.6.1): non serve inserirlo. Se un giorno cambia, incollalo nella scheda **Combo** e premi **Salva**.

## Chiedi alla libreria (dalla v3.10.0, una volta sola)

1. Nel Worker `libreria-combo` premi **Edit code**, sostituisci tutto con il nuovo `worker.js` → **Deploy**.
2. Torna alla pagina del Worker → scheda **Bindings** (o Settings → Bindings) → **Add** → **Workers AI**.
3. Nome della variabile: `AI` (in maiuscolo) → **Add / Deploy**.

Il piano gratuito dà 10.000 neuroni al giorno: una domanda ne costa circa 50 (circa 180 domande al giorno). Se il modello grande non risponde, il Worker passa da solo a quello piccolo. Le domande già fatte restano salvate nell'app e non consumano di nuovo.

## IA nei Mazzi e Spiegami (dalla v3.11.0)

Basta ricopiare il nuovo `worker.js` (Edit code → incolla → Deploy): il collegamento `AI` resta quello già fatto.
Consumi indicativi: Costruisci circa 150-250 neuroni, Completa circa 100, Spiegami circa 60. Le risposte restano salvate nell'app.

## Bibliotecario e commento dell'analisi (dalla v3.12.0)

Ricopia il nuovo `worker.js` (Edit code → incolla → Deploy). Consumi indicativi: Nuove carte e Riordina circa 100-150 neuroni, Racconta circa 80, Commento del mazzo circa 150.

## Prezzi di un negozio da CardTrader (dalla v3.27.0)

1. Su CardTrader, nelle impostazioni del tuo profilo, copia il token API.
2. Cloudflare → Worker `libreria-combo` → **Settings** → **Variables and Secrets** → **Add**: tipo **Secret**, nome `CARDTRADER_TOKEN`, valore il token → **Deploy**.

Usa il tipo **Secret**: una variabile di testo verrebbe cancellata alla prossima pubblicazione da GitHub. Il token non va mai scritto nel repository. Il Worker fa solo letture (`/negozio/set` e `/negozio/offerte`), mai acquisti. Per ogni stampa CardTrader restituisce solo le offerte più economiche, quindi un negozio più caro può non comparire: l'app lo segnala.

## Note

- Il Worker accetta solo l'app su `wolve666.github.io` (e `localhost` per le prove). Se un giorno l'app cambia indirizzo, aggiungilo in `ORIGINI` in cima al file.
- Chiamate: combo di una carta (`/variants/`), analisi del mazzo (`/find-my-combos`), import mazzo (`/deck`) e domande all'IA (`/chiedi`). Nessun dato personale viene salvato: all'IA arriva solo il testo della domanda, mai la collezione.

## Pubblicazione automatica da GitHub (dalla v3.12.1)

Non serve più incollare `worker.js`: ogni modifica alla cartella `worker/` caricata su GitHub viene pubblicata da sola (GitHub Actions, file `.github/workflows/worker.yml`). Il collegamento `AI` è scritto in `wrangler.toml`, quindi resta sempre attivo.

Funziona solo dopo aver aggiunto **due segreti** al repository. Senza, il workflow resta verde ma salta la pubblicazione e lo segnala con un avviso giallo.

### 1. Token di Cloudflare

1. https://dash.cloudflare.com → icona del profilo in alto a destra → **Profile** → **API Tokens** → **Create Token**.
2. Accanto al modello **Edit Cloudflare Workers** premi **Use template**.
3. In **Account Resources** scegli il tuo account; in **Zone Resources** lascia **All zones** (non hai domini, va bene così).
4. **Continue to summary** → **Create Token** e copia il token (si vede una volta sola).

### 2. ID dell'account

Nella Dashboard → **Workers & Pages**: a destra c'è **Account ID** (32 caratteri) → copialo.

### 3. Segreti su GitHub

Repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

| Nome | Valore |
|---|---|
| `CLOUDFLARE_API_TOKEN` | il token del punto 1 |
| `CLOUDFLARE_ACCOUNT_ID` | l'ID del punto 2 |

### 4. Prova

Scheda **Actions** → **Pubblica Worker libreria-combo** → **Run workflow**. Dopo la pubblicazione il workflow apre l'indirizzo del Worker e controlla che risponda `{"ok":true,...}`: se è verde, il Worker online è uguale a quello del repository.
