# Libreria Carte per Android: come avere l'APK

L'APK si compila da sola con GitHub Actions (workflow **Compila APK Android**) ogni volta che cambia la cartella `android/`. Ci sono due casi.

## Senza segreti: APK di prova

Se i segreti di firma non ci sono, il workflow compila un'**APK di prova** firmata con la chiave di debug:

1. GitHub → scheda **Actions** → **Compila APK Android** → l'ultima esecuzione.
2. In fondo alla pagina, sezione **Artifacts**: scarica `LibreriaCarte-prova-v…` (serve essere collegati a GitHub). È uno zip con dentro `LibreriaCarte-prova.apk`.
3. Copia l'APK sul telefono e aprila (Android chiede di consentire l'installazione da quella app).

Il file resta disponibile 14 giorni. L'APK di prova **non** compare nelle release e **non** si aggiorna da sola: quando passerai alla versione ufficiale andrà disinstallata prima (i dati sono nel cloud, quindi tornano).

## Con i segreti: APK ufficiale e aggiornamenti dentro l'app

Con i due segreti il workflow firma l'APK con la tua chiave e pubblica la release `apk-v<versione>`: l'app la trova da sola e propone l'aggiornamento.

### 1. Crea la chiave di firma (una volta sola)

Serve `keytool`, che c'è in Java (JDK) o in Android Studio. Da un terminale (su Windows anche PowerShell):

```
keytool -genkeypair -v -keystore libreria.jks -alias libreria -keyalg RSA -keysize 2048 -validity 10000
```

Scegli una password (la stessa per chiave e archivio, se te la chiede due volte) e rispondi alle domande come vuoi.

> **Conserva `libreria.jks` e la password in un posto sicuro** (per esempio un gestore di password o una chiavetta). Se li perdi, le nuove APK non potranno aggiornare quella installata: andrà disinstallata e reinstallata. Non caricare mai il file `.jks` nel repository.

### 2. Trasforma la chiave in testo

- **Windows (PowerShell)**, nella cartella di `libreria.jks`:
  ```
  [Convert]::ToBase64String([IO.File]::ReadAllBytes("libreria.jks")) | Set-Clipboard
  ```
  Il testo è già copiato negli appunti.
- **Mac / Linux**: `base64 -i libreria.jks | tr -d '\n'` e copia il risultato.

### 3. Aggiungi i segreti su GitHub

Repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

| Nome | Valore |
|---|---|
| `KEYSTORE_B64` | il testo del punto 2 |
| `KEYSTORE_PASS` | la password della chiave |

### 4. Pubblica la prima release

Scheda **Actions** → **Compila APK Android** → **Run workflow**. In circa 5 minuti compare la release `apk-v1.0.0` con `LibreriaCarte.apk`.

## Nuove versioni dell'APK

Servono solo se cambia la parte nativa (cartella `android/`): i contenuti dell'app arrivano già da soli da GitHub Pages.

1. Cambia `android/versione.txt` (per esempio `1.0.1`) e scrivi le novità in `android/novita.txt`.
2. Carica le modifiche su `main`: il workflow pubblica la release `apk-v1.0.1`.

Se la versione non cambia, il workflow avvisa che la release esiste già e non la sovrascrive.
