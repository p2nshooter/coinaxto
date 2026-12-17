package dev.axto.wallet;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;

/**
 * AXTO Wallet: satu WebView yang memuat aplikasi wallet dari aset APK (https://appassets.androidplatform.net/www/).
 *
 * Keamanan:
 * - FLAG_SECURE: tidak bisa di-screenshot / direkam, pratinjau "aplikasi terbaru" kosong.
 * - Tidak ada akses berkas, tidak ada jendela baru, tidak membuka situs luar di dalam aplikasi (tautan → peramban sistem).
 * - Jaringan hanya ke host aset sendiri, node publik Base, dan unduh.axto.dev (versi terbaru, katalog Pasar NFT dan
 *   gambarnya — hanya dibaca, tanpa alamat wallet atau data pribadi); sama dengan CSP halaman, host lain ditolak di sini juga.
 * - Jembatan JS hanya salin/tempel/bagikan/buka tautan https/versi — tidak pernah menerima atau menyimpan kunci.
 * - Frasa & kunci privat disegel di halaman (WebCrypto, sandi pengguna); data tidak ikut cadangan/pindah HP.
 */
public class MainActivity extends Activity {
    private static final String HOST_ASET = "appassets.androidplatform.net";
    private static final String AWAL = "https://" + HOST_ASET + "/www/index.html";
    private static final Set<String> HOST_RPC = new HashSet<>(Arrays.asList(
            "base-rpc.publicnode.com", "mainnet.base.org", "base.llamarpc.com"));
    /** Berkas publik resmi AXTO Wallet: versi.json, katalog.json, gambar Pasar NFT. */
    private static final String HOST_UNDUH = "unduh.axto.dev";
    private static final int KODE_KAMERA = 7;
    private static final long HAPUS_PAPAN_KLIP_MS = 60_000;
    private static final int WARNA_LATAR = Color.rgb(0x0B, 0x12, 0x20);

    private WebView web;
    private PermissionRequest izinTertunda;
    private final Handler utama = new Handler(Looper.getMainLooper());

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle simpanan) {
        super.onCreate(simpanan);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);

        FrameLayout wadah = new FrameLayout(this);
        wadah.setBackgroundColor(WARNA_LATAR);
        web = new WebView(this);
        web.setBackgroundColor(WARNA_LATAR);
        wadah.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(wadah);

        // Android 15 menggambar sampai tepi layar: beri ruang untuk bilah status, bilah navigasi, potongan layar & papan ketik.
        wadah.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setSupportZoom(false);
        WebView.setWebContentsDebuggingEnabled(false);

        web.addJavascriptInterface(new Jembatan(), "AxtoAndroid");
        web.setWebViewClient(new Klien());
        web.setWebChromeClient(new Krom());
        web.loadUrl(AWAL);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::kembali);
        }
    }

    /** Tombol kembali diteruskan ke halaman; bila halaman tidak memakainya, aplikasi pindah ke latar belakang. */
    private void kembali() {
        web.evaluateJavascript("window.axtoKembali ? window.axtoKembali() : false", hasil -> {
            if (!"true".equals(hasil)) moveTaskToBack(true);
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        kembali(); // Android 12 ke bawah
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause(); // halaman menjadi "tersembunyi" → wallet terkunci otomatis bila lama di latar belakang
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        utama.removeCallbacksAndMessages(null);
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int kode, String[] izin, int[] hasil) {
        if (kode != KODE_KAMERA || izinTertunda == null) return;
        PermissionRequest r = izinTertunda;
        izinTertunda = null;
        if (hasil.length > 0 && hasil[0] == PackageManager.PERMISSION_GRANTED) {
            r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        } else {
            r.deny();
        }
    }

    private void bukaLuar(Uri u) {
        if (!"https".equals(u.getScheme())) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) {
            // tidak ada peramban
        }
    }

    private static WebResourceResponse kosong(int status, String alasan) {
        return new WebResourceResponse("text/plain", "utf-8", status, alasan, new HashMap<>(),
                new ByteArrayInputStream(new byte[0]));
    }

    private static String jenisMime(String jalur) {
        if (jalur.endsWith(".html")) return "text/html";
        if (jalur.endsWith(".js")) return "text/javascript";
        if (jalur.endsWith(".css")) return "text/css";
        if (jalur.endsWith(".png")) return "image/png";
        if (jalur.endsWith(".svg")) return "image/svg+xml";
        if (jalur.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    /** Sajikan berkas aset dari APK (pengganti WebViewAssetLoader, tanpa pustaka tambahan). */
    private WebResourceResponse aset(String jalur) {
        if (jalur == null || !jalur.startsWith("/www/") || jalur.contains("..")) return kosong(404, "Not Found");
        try {
            InputStream isi = getAssets().open(jalur.substring(1));
            String mime = jenisMime(jalur);
            boolean teks = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("xml");
            Map<String, String> kepala = new HashMap<>();
            kepala.put("Cache-Control", "no-store");
            kepala.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(mime, teks ? "utf-8" : null, 200, "OK", kepala, isi);
        } catch (IOException e) {
            return kosong(404, "Not Found");
        }
    }

    private class Klien extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String host = u.getHost();
            if (HOST_ASET.equals(host) && "https".equals(u.getScheme())) return aset(u.getPath());
            if ("https".equals(u.getScheme()) && host != null && HOST_RPC.contains(host)) return null; // node publik Base
            if ("https".equals(u.getScheme()) && HOST_UNDUH.equals(host)) return null; // versi, katalog & gambar Pasar NFT
            return kosong(403, "Forbidden");
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST_ASET.equals(u.getHost())) return false;
            bukaLuar(u);
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Mesin halaman berhenti (mis. memori habis): mulai ulang dengan aman → layar kunci.
            recreate();
            return true;
        }
    }

    private class Krom extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest r) {
            utama.post(() -> {
                boolean hanyaKamera = r.getResources().length > 0;
                for (String jenis : r.getResources()) {
                    if (!PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(jenis)) hanyaKamera = false;
                }
                if (!hanyaKamera || !HOST_ASET.equals(r.getOrigin().getHost())) {
                    r.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                } else {
                    if (izinTertunda != null) izinTertunda.deny();
                    izinTertunda = r;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, KODE_KAMERA);
                }
            });
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest r) {
            if (izinTertunda == r) izinTertunda = null;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String asal, GeolocationPermissions.Callback cb) {
            cb.invoke(asal, false, false);
        }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            return false;
        }
    }

    /** Jembatan untuk halaman. Dipanggil dari utas JavaBridge; pekerjaan UI dijalankan di utas utama. */
    private class Jembatan {
        private <T> T diUtama(java.util.concurrent.Callable<T> kerja, T cadangan) {
            FutureTask<T> f = new FutureTask<>(kerja);
            utama.post(f);
            try {
                return f.get(3, TimeUnit.SECONDS);
            } catch (Exception e) {
                return cadangan;
            }
        }

        @JavascriptInterface
        public boolean salin(String teks, boolean rahasia) {
            return diUtama(() -> {
                ClipboardManager papan = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData data = ClipData.newPlainText(rahasia ? "AXTO Wallet (rahasia)" : "AXTO Wallet", teks);
                if (rahasia && Build.VERSION.SDK_INT >= 24) {
                    PersistableBundle tambahan = new PersistableBundle();
                    // Android 13+: isi tidak ditampilkan di pratinjau papan klip
                    tambahan.putBoolean("android.content.extra.IS_SENSITIVE", true);
                    data.getDescription().setExtras(tambahan);
                }
                papan.setPrimaryClip(data);
                if (rahasia) {
                    utama.postDelayed(() -> {
                        ClipData kini = papan.getPrimaryClip();
                        if (kini != null && kini.getItemCount() > 0
                                && teks.contentEquals(String.valueOf(kini.getItemAt(0).getText()))) {
                            if (Build.VERSION.SDK_INT >= 28) papan.clearPrimaryClip();
                            else papan.setPrimaryClip(ClipData.newPlainText("", ""));
                        }
                    }, HAPUS_PAPAN_KLIP_MS);
                }
                return true;
            }, false);
        }

        @JavascriptInterface
        public String tempel() {
            return diUtama(() -> {
                ClipboardManager papan = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData data = papan.getPrimaryClip();
                if (data == null || data.getItemCount() == 0) return "";
                CharSequence t = data.getItemAt(0).coerceToText(MainActivity.this);
                return t == null ? "" : t.toString();
            }, "");
        }

        @JavascriptInterface
        public void bagikan(String teks) {
            utama.post(() -> {
                Intent kirim = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, teks);
                try {
                    startActivity(Intent.createChooser(kirim, "Bagikan alamat"));
                } catch (Exception ignored) {
                    // tidak ada aplikasi berbagi
                }
            });
        }

        @JavascriptInterface
        public void buka(String url) {
            Uri u = Uri.parse(url);
            if ("https".equals(u.getScheme())) utama.post(() -> bukaLuar(u));
        }

        @JavascriptInterface
        public String versi() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (PackageManager.NameNotFoundException e) {
                return "?";
            }
        }
    }
}
