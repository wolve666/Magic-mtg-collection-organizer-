package it.educk.libreria;

import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.Window;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/* Ponte tra Libreria Carte e Android: aggiornamenti dentro l'app, stampa delle etichette,
   esportazione nella cartella Download, link esterni e colori delle barre di sistema */
@CapacitorPlugin(name = "Libreria")
public class LibreriaPlugin extends Plugin {

    /* versione dell'APK installata */
    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            r.put("versione", p.versionName);
        } catch (Exception e) {
            r.put("versione", "0.0.0");
        }
        call.resolve(r);
    }

    private File cartella() {
        File dir = new File(getContext().getCacheDir(), "aggiornamento");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    /* scarica la nuova APK nella memoria temporanea dell'app, cancellando quella precedente;
       manda l'evento "progresso" con p da 0 a 100 */
    @PluginMethod
    public void scaricaApk(PluginCall call) {
        final String indirizzo = call.getString("url");
        if (indirizzo == null) { call.reject("Indirizzo mancante"); return; }
        new Thread(() -> {
            File dir = cartella();
            File[] vecchi = dir.listFiles();
            if (vecchi != null) for (File f : vecchi) f.delete();
            File apk = new File(dir, "aggiornamento.apk");
            HttpURLConnection c = null;
            try {
                URL u = new URL(indirizzo);
                int salti = 0;
                while (true) {
                    c = (HttpURLConnection) u.openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(30000);
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400 && salti++ < 5) {
                        u = new URL(u, c.getHeaderField("Location"));
                        c.disconnect();
                        continue;
                    }
                    if (code != 200) throw new Exception("risposta " + code);
                    break;
                }
                long tot = c.getContentLengthLong(), letti = 0;
                int ultimo = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        letti += n;
                        int p = tot > 0 ? (int) (letti * 100 / tot) : -1;
                        if (p != ultimo) {
                            ultimo = p;
                            JSObject ev = new JSObject();
                            ev.put("p", p);
                            notifyListeners("progresso", ev);
                        }
                    }
                }
                call.resolve();
            } catch (Exception e) {
                apk.delete();
                call.reject("Download non riuscito: " + e.getMessage());
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    /* apre l'installatore di Android con l'APK scaricata;
       se manca il permesso, apre la schermata per concederlo e risponde "permesso" */
    @PluginMethod
    public void installaApk(PluginCall call) {
        File apk = new File(cartella(), "aggiornamento.apk");
        if (!apk.exists()) { call.reject("File non trovato"); return; }
        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(s);
            call.reject("permesso");
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Installazione non avviata: " + e.getMessage());
        }
    }

    /* apre un indirizzo nel browser del telefono */
    @PluginMethod
    public void apriLink(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(call.getString("url", "")));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /* colore della barra di stato e della barra di navigazione, con icone leggibili (chiare su fondo scuro e viceversa) */
    @PluginMethod
    public void barre(PluginCall call) {
        final String alto = call.getString("alto", "#2a211d"), basso = call.getString("basso", "#1d1714");
        getActivity().runOnUiThread(() -> {
            try {
                int a = Color.parseColor(alto), b = Color.parseColor(basso);
                Window w = getActivity().getWindow();
                w.setStatusBarColor(a);
                w.setNavigationBarColor(b);
                WindowInsetsControllerCompat c = new WindowInsetsControllerCompat(w, w.getDecorView());
                c.setAppearanceLightStatusBars(chiaro(a));
                c.setAppearanceLightNavigationBars(chiaro(b));
            } catch (Exception ignored) {}
            call.resolve();
        });
    }

    private static boolean chiaro(int c) {
        return (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) > 150;
    }

    /* stampa (o salva in PDF) la pagina: lo stile di stampa mostra solo le etichette */
    @PluginMethod
    public void stampa(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                WebView wv = getBridge().getWebView();
                PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter ad = wv.createPrintDocumentAdapter("Etichette Libreria Carte");
                pm.print("Etichette Libreria Carte", ad, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                call.resolve();
            } catch (Exception e) {
                call.reject("Stampa non avviata: " + e.getMessage());
            }
        });
    }

    /* salva un file di testo nella cartella Download del telefono (esportazione della collezione) */
    @PluginMethod
    public void salva(PluginCall call) {
        final String nome = call.getString("nome", "libreria.json"), testo = call.getString("testo", "");
        new Thread(() -> {
            try {
                byte[] dati = testo.getBytes(StandardCharsets.UTF_8);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, nome);
                    v.put(MediaStore.Downloads.MIME_TYPE, nome.endsWith(".json") ? "application/json" : "text/plain");
                    Uri u = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (u == null) throw new Exception("cartella Download non disponibile");
                    try (OutputStream o = getContext().getContentResolver().openOutputStream(u)) { o.write(dati); }
                } else {
                    File f = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), nome);
                    try (OutputStream o = new FileOutputStream(f)) { o.write(dati); }
                }
                JSObject r = new JSObject();
                r.put("nome", nome);
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        }).start();
    }
}
