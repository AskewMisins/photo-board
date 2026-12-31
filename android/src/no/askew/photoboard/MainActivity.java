package no.askew.photoboard;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.ColorSpace;
import android.graphics.ImageDecoder;
import android.graphics.Insets;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Size;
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
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The page from the app itself (assets/photos.html) in a window. Four things the page can't do alone: show the
 * photos on this phone (only after a yes), take photos from a Share, put pictures in the gallery, open Android's
 * share menu.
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
        Trouble.watch(this);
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
                            "image/jpeg", null, new ByteArrayInputStream(small(f, 1920, 96)));
                    }
                    if (u.startsWith(HOME + "thumb/"))
                        return new WebResourceResponse("image/jpeg", null,
                            new ByteArrayInputStream(thumb(photo(u.substring(HOME.length() + 6)))));
                    if (u.startsWith(HOME + "big/"))
                        return new WebResourceResponse("image/jpeg", null,
                            new ByteArrayInputStream(small(photo(u.substring(HOME.length() + 4)), 1600, 88)));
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
                Trouble.note(MainActivity.this, d.didCrash() ? "the page crashed" : "Android stopped the page to free memory");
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
    private synchronized byte[] small(Uri f, int side, int quality) throws Exception {
        Bitmap b =
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), f), (d, info, src) -> {
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                d.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB));
                d.setTargetSampleSize(
                    Math.max(1, Math.max(info.getSize().getWidth(), info.getSize().getHeight()) / side));
            });
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, quality, o);
        b.recycle();
        return o.toByteArray();
    }

    private static Uri photo(String number) {
        return ContentUris.withAppendedId(
            MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL), Long.parseLong(number));
    }

    private byte[] thumb(Uri f) throws Exception {
        Bitmap b = getContentResolver().loadThumbnail(f, new Size(320, 320), null);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 82, o);
        b.recycle();
        return o.toByteArray();
    }

    private boolean settings;

    private boolean may(String what) {
        return checkSelfPermission(what) == PackageManager.PERMISSION_GRANTED;
    }

    /** all, some (Android 14: only the ones you chose), or none. */
    private String access() {
        if (may(Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_IMAGES
                                            : Manifest.permission.READ_EXTERNAL_STORAGE))
            return "all";
        return Build.VERSION.SDK_INT >= 34 && may(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED) ? "some"
                                                                                                       : "none";
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (settings) { // back from Android's settings: look again
            settings = false;
            library("no");
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] what, int[] how) {
        boolean again = what.length > 0 && shouldShowRequestPermissionRationale(what[0]);
        library(again || what.length == 0 ? "none" : "no"); // "no": Android won't ask a second time
    }

    /** The list for the picker: number, day and album of every photo. No names, no places. */
    private void library(String without) {
        new Thread(() -> {
            String js;
            try {
                JSONObject d = new JSONObject();
                String state = access();
                d.put("state", "none".equals(state) ? without : state);
                if (!"none".equals(state)) {
                    JSONArray photos = new JSONArray(), names = new JSONArray();
                    Map<String, Integer> albums = new HashMap<>();
                    try (Cursor c = getContentResolver().query(
                             MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL),
                             new String[] {"_id", "datetaken", "date_modified", "bucket_display_name", "_display_name"}, null, null,
                             null)) {
                        ArrayList<long[]> l = new ArrayList<>();
                        while (c != null && c.moveToNext()) {
                            String a = c.getString(3) == null ? "Other" : c.getString(3);
                            Integer k = albums.get(a);
                            if (k == null) {
                                albums.put(a, k = albums.size());
                                names.put(a);
                            }
                            long day = c.getLong(1);
                            if (day <= 0)
                                day = dayInName(c.getString(4));
                            l.add(new long[] {c.getLong(0), day > 0 ? day : c.getLong(2) * 1000, k});
                        }
                        l.sort((p, q) -> Long.compare(q[1], p[1]));
                        for (long[] p : l) photos.put(new JSONArray().put(p[0]).put(p[1]).put(p[2]));
                    }
                    d.put("names", names).put("photos", photos);
                }
                js = d.toString();
            } catch (Exception e) {
                Trouble.note(this, "the list of photos could not be read");
                js = "{\"state\":\"none\"}";
            }
            String s = js.replace("\u2028", " ").replace("\u2029", " ");
            runOnUiThread(() -> web.evaluateJavascript("libraryIs(" + s + ")", null));
        }).start();
    }

    private static final java.util.regex.Pattern DAY =
        java.util.regex.Pattern.compile("(?<![0-9])(20[0-9]{2})[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12][0-9]|3[01])(?![0-9])");

    /** Android doesn't know the day of many copied and WhatsApp photos, but their name often says it: IMG-20260628-WA0001. */
    private static long dayInName(String name) {
        java.util.regex.Matcher m = DAY.matcher(name == null ? "" : name);
        if (!m.find())
            return 0;
        long day = new java.util.GregorianCalendar(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)) - 1,
            Integer.parseInt(m.group(3)), 12, 0).getTimeInMillis();
        return day < System.currentTimeMillis() + 86400000L ? day : 0;
    }

    /** When was it taken? What the phone knows, what the photo itself says, its name, when the file was made. 0 = no idea. */
    private long day(Uri f) {
        try (Cursor c = getContentResolver().query(f, new String[] {"datetaken"}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getLong(0) > 0)
                return c.getLong(0);
        } catch (Exception ignored) {
        }
        try (InputStream i = getContentResolver().openInputStream(f)) {
            String s = new ExifInterface(i).getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL);
            if (s != null)
                return new java.text.SimpleDateFormat("yyyy:MM:dd HH:mm:ss", java.util.Locale.US).parse(s).getTime();
        } catch (Exception ignored) {
        }
        try (Cursor c = getContentResolver().query(f, new String[] {"_display_name"}, null, null, null)) {
            if (c != null && c.moveToFirst() && dayInName(c.getString(0)) > 0)
                return dayInName(c.getString(0));
        } catch (Exception ignored) {
        }
        try (Cursor c = getContentResolver().query(f, new String[] {"date_modified"}, null, null, null)) {
            if (c != null && c.moveToFirst())
                return c.getLong(0) * 1000;
        } catch (Exception ignored) {
        }
        return 0;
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
        public void library() {
            MainActivity.this.library("none");
        }

        /** Android's own question. With "some" it lets you choose other photos. */
        @JavascriptInterface
        public void allow() {
            runOnUiThread(()
                              -> requestPermissions(Build.VERSION.SDK_INT >= 34
                                      ? new String[] {Manifest.permission.READ_MEDIA_IMAGES,
                                          Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED}
                                      : new String[] {Build.VERSION.SDK_INT >= 33
                                              ? Manifest.permission.READ_MEDIA_IMAGES
                                              : Manifest.permission.READ_EXTERNAL_STORAGE},
                                  3));
        }

        @JavascriptInterface
        public void settings() {
            settings = true;
            runOnUiThread(()
                              -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                  Uri.fromParts("package", getPackageName(), null))));
        }

        /** The photos you picked, by number. */
        @JavascriptInterface
        public void take(String list) {
            synchronized (incoming) {
                for (String s : list.split(","))
                    if (s.matches("[0-9]{1,18}"))
                        incoming.add(photo(s));
            }
            runOnUiThread(MainActivity.this::tell);
        }

        /** Day and number of a photo that came in, for "By month". Stays on the phone. */
        @JavascriptInterface
        public String about(int n) {
            Uri f;
            synchronized (incoming) {
                if (n < 0 || n >= incoming.size())
                    return "";
                f = incoming.get(n);
            }
            String last = f.getLastPathSegment();
            return day(f) + "," + ("media".equals(f.getAuthority()) && last != null && last.matches("[0-9]+") ? last : "");
        }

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

        /** For the report: phone, Android, memory and why the app was closed last time. Only shown on the screen. */
        @JavascriptInterface
        public String facts() {
            return Trouble.facts(MainActivity.this);
        }

        @JavascriptInterface
        public void forget() {
            Trouble.forget(MainActivity.this);
        }

        @JavascriptInterface
        public void copy(String text) {
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Photo board", text));
        }

        /** Opens one of our own GitHub pages in the phone's browser. This app has no internet itself. */
        @JavascriptInterface
        public void open(String page) {
            if (!page.matches("(/[a-z]+){1,3}"))
                return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(
                        Intent.ACTION_VIEW, Uri.parse("https://github.com/AskewMisins/photo-board" + page)));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "This phone has no browser", Toast.LENGTH_LONG).show();
                }
            });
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
