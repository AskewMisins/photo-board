package no.askew.photoboard;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import java.util.Locale;

/**
 * Remembers why the app stopped, for "Report a problem". It stays on this phone. Only the kind of error and the
 * place in the program are kept, never the text of the error, because that can hold the address of a photo.
 */
final class Trouble {
    private static final long WEEK = 7 * 86_400_000L;
    private static boolean watching = false;

    private static SharedPreferences box(Context c) {
        return c.getSharedPreferences("trouble", Context.MODE_PRIVATE);
    }

    static void watch(Context c) {
        if (watching)
            return;
        watching = true;
        Context app = c.getApplicationContext();
        Thread.UncaughtExceptionHandler android = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try {
                note(app, describe(e));
            } catch (Throwable ignored) {
            }
            if (android != null)
                android.uncaughtException(t, e);
        });
    }

    static String describe(Throwable e) {
        StringBuilder s = new StringBuilder();
        for (int deep = 0; e != null && deep < 3; deep++, e = e.getCause()) {
            s.append(deep > 0 ? " because of " : "").append(e.getClass().getName());
            StackTraceElement[] at = e.getStackTrace();
            for (int i = 0; i < Math.min(5, at.length); i++)
                s.append(i == 0 ? " at " : " < ")
                    .append(at[i].getClassName().replaceAll(".*\\.", ""))
                    .append('.')
                    .append(at[i].getMethodName())
                    .append(':')
                    .append(at[i].getLineNumber());
        }
        return s.toString();
    }

    static void note(Context c, String what) {
        box(c).edit().putString("what", what).putLong("when", System.currentTimeMillis()).commit();
    }

    static void forget(Context c) {
        box(c).edit().clear().putLong("cleared", System.currentTimeMillis()).apply();
    }

    static String facts(Context c) {
        StringBuilder s = new StringBuilder();
        s.append("Phone: ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL);
        s.append("\nAndroid: ").append(Build.VERSION.RELEASE).append(" (").append(Build.VERSION.SDK_INT).append(")");
        ActivityManager am = c.getSystemService(ActivityManager.class);
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        am.getMemoryInfo(m);
        s.append("\nMemory: ").append(gb(m.availMem)).append(" free of ").append(gb(m.totalMem));
        s.append("\nStorage: ")
            .append(gb(new StatFs(Environment.getDataDirectory().getPath()).getAvailableBytes()))
            .append(" free");
        SharedPreferences b = box(c);
        long now = System.currentTimeMillis(), after = Math.max(now - WEEK, b.getLong("cleared", 0));
        if (b.getLong("when", 0) > after)
            s.append("\nLast crash, ").append(ago(now - b.getLong("when", 0))).append(" ago: ").append(b.getString("what", ""));
        if (Build.VERSION.SDK_INT >= 30)
            for (ApplicationExitInfo i : am.getHistoricalProcessExitReasons(null, 0, 12))
                if (i.getTimestamp() > after && c.getPackageName().equals(i.getProcessName())) // not Android's helpers for the page
                    s.append("\nClosed ").append(ago(now - i.getTimestamp())).append(" ago: ").append(reason(i));
        return s.toString();
    }

    private static String reason(ApplicationExitInfo i) {
        if (Build.VERSION.SDK_INT < 30)
            return "";
        switch (i.getReason()) {
            case ApplicationExitInfo.REASON_ANR:
                return "it didn't answer any more";
            case ApplicationExitInfo.REASON_CRASH:
                return "crash";
            case ApplicationExitInfo.REASON_CRASH_NATIVE:
                return "crash inside the web engine or a driver";
            case ApplicationExitInfo.REASON_LOW_MEMORY:
                return "the phone needed the memory";
            case ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE:
                return "it used too much of the phone";
            case ApplicationExitInfo.REASON_USER_REQUESTED:
            case ApplicationExitInfo.REASON_USER_STOPPED:
            case 15: // Android 14 and newer: the app was switched off or updated
            case 16:
                return "closed by hand or by an update";
            case ApplicationExitInfo.REASON_SIGNALED:
                return "stopped by the phone (signal " + i.getStatus() + ")";
            case ApplicationExitInfo.REASON_EXIT_SELF:
                return "closed itself";
            default:
                return "other reason (" + i.getReason() + ")";
        }
    }

    private static String gb(long b) {
        return String.format(Locale.ROOT, "%.1f GB", b / 1073741824.0);
    }

    private static String ago(long ms) {
        long m = ms / 60_000;
        return m < 60 ? m + " min" : m < 2880 ? m / 60 + " h" : m / 1440 + " days";
    }
}
