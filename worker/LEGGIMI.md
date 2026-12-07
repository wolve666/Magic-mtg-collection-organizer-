# Worker Cloudflare per le combo (Commander Spellbook)

Commander Spellbook non risponde direttamente alle app nel browser: questo Worker fa da ponte. Il piano gratuito di Cloudflare basta e avanza (100.000 richieste al giorno; le combo di una carta restano in cache per un giorno).

## Pubblicazione (una volta sola, circa 5 minuti)

1. Vai su https://dash.cloudflare.com e crea un account gratuito (o accedi).
2. Menu a sinistra **Compute (Workers)** → **Workers & Pages** → **Create** → **Create Worker** (modello "Hello World").
3. Nome: `libreria-combo` → **Deploy**.
4. Premi **Edit code**, cancella tutto il contenuto di `worker.js` nell'editor e incolla il file `worker.js` di questa cartella → **Deploy**.
5. Copia l'indirizzo del Worker, tipo `https://libreria-combo.TUONOME.workers.dev`. Aprendolo nel browser deve comparire `{"ok":true,...}`.
6. L'indirizzo `https://libreria-combo.wolve666.workers.dev` è già dentro l'app (dalla v3.6.1): non serve inserirlo. Se un giorno cambia, incollalo nella scheda **Combo** e premi **Salva**.

## Note

- Il Worker accetta solo l'app su `wolve666.github.io` (e `localhost` per le prove). Se un giorno l'app cambia indirizzo, aggiungilo in `ORIGINI` in cima al file.
- Passa solo due chiamate: combo di una carta (`/variants/`) e analisi del mazzo (`/find-my-combos`). Nessun dato personale viene salvato.
