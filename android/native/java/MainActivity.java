package it.educk.libreria;

import android.os.Build;
import android.os.Bundle;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LibreriaPlugin.class);
        super.onCreate(savedInstanceState);
        /* anche le pagine servite dalla copia offline (service worker) ricevono il ponte con Android */
        if (Build.VERSION.SDK_INT >= 24) {
            try {
                ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                    @Override
                    public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                        try {
                            return getBridge().getLocalServer().shouldInterceptRequest(request);
                        } catch (Exception e) {
                            return null;
                        }
                    }
                });
            } catch (Exception ignored) {}
        }
    }
}
