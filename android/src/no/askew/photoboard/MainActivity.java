package no.askew.photoboard;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.ColorSpace;
import android.graphics.ImageDecoder;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

/**
 * The page from the app itself (assets/photos.html) in a window. Three things the page can't do alone: take
 * photos from a Share, put pictures in the gallery, open Android's share menu.
 */
public class MainActivity extends Activity {
    static final String HOME =
        "https://photoboard.invalid/"; // never leaves the phone: every request is answered below
    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> waiting;
    private final ArrayList<Uri> incoming =
        new ArrayList<>(); // photos shared to the app; the page asks for them by number
    private int told = 0;
    private boolean ready = false;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.bg));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(),
                    in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in;
        });
        setContentView(root);
        bars();
        page();
        take(getIntent());
    }

    private void bars() {
        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
        root.setBackgroundColor(getColor(R.color.bg));
        getWindow().setStatusBarColor(getColor(R.color.bg));
        getWindow().setNavigationBarColor(getColor(R.color.bg));
        getWindow().getDecorView().setSystemUiVisibility(
            dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }

    private void page() {
        ready = false;
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // saved looks and the own cover picture
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // the chosen photos
        s.setTextZoom(100);
        web.addJavascriptInterface(new Phone(), "Phone");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !r.getUrl().toString().startsWith(HOME);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (u.startsWith("blob:") || u.startsWith("data:"))
                    return null;
                try {
                    if (u.equals(HOME))
                        return new WebResourceResponse("text/html", "utf-8", getAssets().open("photos.html"));
                    if (u.startsWith(HOME + "in/")) {
                        Uri f;
                        synchronized (incoming) {
                            f = incoming.get(Integer.parseInt(u.substring(HOME.length() + 3)));
                        }
                        return new WebResourceResponse(
                            "image/jpeg", null, new ByteArrayInputStream(small(f)));
                    }
                } catch (Exception e) {
                    android.util.Log.w("photoboard", "not opened", e);
                }
                return new WebResourceResponse(
                    "text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public void onPageFinished(WebView v, String u) {
                ready = true;
                tell();
            }

            @Override
            public boolean onRenderProcessGone(
                WebView v, RenderProcessGoneDetail d) { // out of memory: start clean instead of closing
                root.removeView(web);
                web.destroy();
                synchronized (incoming) {
                    told = incoming.size();
                }
                Toast
                    .makeText(MainActivity.this, "Too many big photos at once. Start again with fewer.",
                        Toast.LENGTH_LONG)
                    .show();
                page();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (waiting != null)
                    waiting.onReceiveValue(null);
                waiting = cb;
                try {
                    choose(1, false);
                } catch (ActivityNotFoundException e) {
                    waiting = null;
                    return false;
                }
                return true;
            }

            @Override
            public boolean onJsAlert(WebView v, String u, String m, JsResult r) {
                ask(m)
                    .setPositiveButton("OK", (d, w) -> r.confirm())
                    .setOnCancelListener(d -> r.cancel())
                    .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView v, String u, String m, JsResult r) {
                ask(m)
                    .setPositiveButton("Yes", (d, w) -> r.confirm())
                    .setNegativeButton("No", (d, w) -> r.cancel())
                    .setOnCancelListener(d -> r.cancel())
                    .show();
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView v, String u, String m, String old, JsPromptResult r) {
                EditText t = new EditText(MainActivity.this);
                t.setText(old);
                t.setSingleLine();
                int p = (int) (20 * getResources().getDisplayMetrics().density);
                FrameLayout box = new FrameLayout(MainActivity.this);
                box.setPadding(p, 0, p, 0);
                box.addView(t);
                ask(m)
                    .setView(box)
                    .setPositiveButton("OK", (d, w) -> r.confirm(t.getText().toString()))
                    .setNegativeButton("Cancel", (d, w) -> r.cancel())
                    .setOnCancelListener(d -> r.cancel())
                    .show();
                return true;
            }

            private AlertDialog.Builder ask(String m) {
                return new AlertDialog.Builder(MainActivity.this).setMessage(m);
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(HOME);
    }

    @Override
    protected void onActivityResult(int code, int result, Intent d) {
        ArrayList<Uri> l = new ArrayList<>();
        if (result == RESULT_OK && d != null) {
            if (d.getClipData() != null)
                for (int i = 0; i < d.getClipData().getItemCount(); i++)
                    l.add(d.getClipData().getItemAt(i).getUri());
            else if (d.getData() != null)
                l.add(d.getData());
        }
        if (code == 2) {
            synchronized (incoming) {
                incoming.addAll(l);
            }
            tell();
            return;
        }
        if (waiting == null)
            return;
        waiting.onReceiveValue(l.isEmpty() ? null : l.toArray(new Uri[0]));
        waiting = null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        take(i);
    }

    private void take(Intent i) {
        if (i == null || i.getBooleanExtra("taken", false))
            return;
        ArrayList<Uri> l = null;
        if (Intent.ACTION_SEND.equals(i.getAction())) {
            l = new ArrayList<>();
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null)
                l.add(u);
        }
        if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction()))
            l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
        if (l == null)
            return;
        i.putExtra("taken", true);
        synchronized (incoming) {
            for (Uri u : l)
                if (u != null && "content".equals(u.getScheme())
                    && !(getPackageName() + ".").startsWith(u.getAuthority() + "."))
                    incoming.add(u);
        }
        tell();
    }

    /**
     * Android opens the photo (also HEIC), turned the right way up and no bigger than needed. A 50 megapixel
     * photo never sits in memory whole.
     */
    private synchronized byte[] small(Uri f) throws Exception {
        Bitmap b =
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), f), (d, info, src) -> {
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                d.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB));
                d.setTargetSampleSize(
                    Math.max(1, Math.max(info.getSize().getWidth(), info.getSize().getHeight()) / 1920));
            });
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 96, o);
        b.recycle();
        return o.toByteArray();
    }

    private void choose(int code, boolean many) {
        Intent i;
        if (Build.VERSION.SDK_INT >= 33) {
            i = new Intent(MediaStore.ACTION_PICK_IMAGES);
            if (many)
                i.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, 40);
        } else
            i = new Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many);
        startActivityForResult(i.setType("image/*"), code);
    }

    private void tell() {
        if (!ready)
            return;
        int from, to;
        synchronized (incoming) {
            from = told;
            to = told = incoming.size();
        }
        if (to > from)
            web.evaluateJavascript("incoming(" + from + "," + to + ")", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("goBack()", r -> {
            if (!"true".equals(r))
                moveTaskToBack(true);
        });
    } // the photos stay when you only go home

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        bars();
        web.setBackgroundColor(getColor(R.color.bg));
    }

    class Phone {
        @JavascriptInterface
        public void pick() {
            runOnUiThread(() -> {
                try {
                    choose(2, true);
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "This phone has no photo picker", Toast.LENGTH_LONG)
                        .show();
                }
            });
        }

        /** One finished picture into the gallery, folder Pictures/Photo board. Gives back its address. */
        @JavascriptInterface
        public String save(String name, String data, double order) {
            Uri u = null;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Photo board");
                v.put(MediaStore.Images.Media.DATE_TAKEN,
                    (long) order); // only in the phone's own list, so they stand in order; not in the file
                v.put(MediaStore.Images.Media.IS_PENDING, 1);
                u = getContentResolver().insert(
                    MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
                try (OutputStream o = getContentResolver().openOutputStream(u)) {
                    o.write(Base64.decode(data, Base64.DEFAULT));
                }
                v.clear();
                v.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContentResolver().update(u, v, null, null);
                return u.toString();
            } catch (Exception e) {
                if (u != null)
                    try {
                        getContentResolver().delete(u, null, null);
                    } catch (Exception ignored) {
                    }
                return "";
            }
        }

        @JavascriptInterface
        public void share(String list) {
            ArrayList<Uri> l = new ArrayList<>();
            for (String s : list.split("\n"))
                if (s.startsWith("content://media/"))
                    l.add(Uri.parse(s));
            if (l.isEmpty())
                return;
            Intent i = new Intent(l.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE)
                           .setType("image/jpeg")
                           .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (l.size() == 1)
                i.putExtra(Intent.EXTRA_STREAM, l.get(0));
            else
                i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, l);
            ClipData c = ClipData.newRawUri("", l.get(0));
            for (int k = 1; k < l.size(); k++) c.addItem(new ClipData.Item(l.get(k)));
            i.setClipData(c);
            Intent c2 = Intent.createChooser(i, null).putExtra(
                Intent.EXTRA_EXCLUDE_COMPONENTS, new android.content.ComponentName[] {getComponentName()});
            runOnUiThread(() -> startActivity(c2));
        }
    }
}
