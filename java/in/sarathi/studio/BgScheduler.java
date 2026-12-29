package in.sarathi.studio;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PersistableBundle;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Iterator;
import java.util.Locale;

/** Stores background tasks registered by the web app (AntiGem.background) and schedules them with AlarmManager + JobScheduler. */
final class BgScheduler {
    private static final String PREFS = "sarathi_bg";
    private static final String KEY = "tasks";

    private BgScheduler() {}

    static synchronized JSONObject load(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String s = sp.getString(KEY, "{}");
        try {
            return new JSONObject(s);
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static synchronized void save(Context ctx, JSONObject obj) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, obj.toString()).apply();
    }

    static long parseDuration(String raw) {
        String s = String.valueOf(raw == null ? "" : raw).trim().toLowerCase(Locale.US);
        if (s.isEmpty()) return 15 * 60000L;
        long mult = 60000L;
        char last = s.charAt(s.length() - 1);
        if (Character.isLetter(last)) {
            s = s.substring(0, s.length() - 1).trim();
            switch (last) {
                case 's': mult = 1000L; break;
                case 'm': mult = 60000L; break;
                case 'h': mult = 3600000L; break;
                case 'd': mult = 86400000L; break;
                default: mult = 60000L; break;
            }
        }
        try {
            long v = (long) (Double.parseDouble(s) * mult);
            return Math.max(v, 1000L);
        } catch (Exception e) {
            return 15 * 60000L;
        }
    }

    static long computeNext(JSONObject opts, long now) {
        if (opts == null) return now + 15 * 60000L;
        try {
            if (opts.has("every") && !opts.isNull("every")) return now + parseDuration(opts.optString("every"));
            if (opts.has("delay") && !opts.isNull("delay")) return now + parseDuration(opts.optString("delay"));
            if (opts.has("at") && !opts.isNull("at")) {
                Object at = opts.opt("at");
                if (at instanceof Number) return Math.max(((Number) at).longValue(), now + 1200L);
                String s = String.valueOf(at).trim();
                if (s.matches("\\d{10,}")) return Math.max(Long.parseLong(s), now + 1200L);
                if (s.matches("\\d{1,2}:\\d{2}")) {
                    String[] hm = s.split(":");
                    int h = Math.min(23, Math.max(0, Integer.parseInt(hm[0])));
                    int m = Math.min(59, Math.max(0, Integer.parseInt(hm[1])));
                    Calendar c = Calendar.getInstance();
                    c.set(Calendar.HOUR_OF_DAY, h);
                    c.set(Calendar.MINUTE, m);
                    c.set(Calendar.SECOND, 0);
                    c.set(Calendar.MILLISECOND, 0);
                    if (c.getTimeInMillis() <= now) c.add(Calendar.DAY_OF_YEAR, 1);
                    return c.getTimeInMillis();
                }
            }
        } catch (Exception ignored) {
        }
        return now + 15 * 60000L;
    }

    static synchronized JSONObject register(Context ctx, String name, JSONObject opts) throws Exception {
        JSONObject tasks = load(ctx);
        long now = System.currentTimeMillis();
        long next = computeNext(opts, now);
        JSONObject t = new JSONObject();
        t.put("name", name);
        t.put("schedule", opts == null ? new JSONObject() : opts);
        t.put("next", next);
        JSONObject prev = tasks.optJSONObject(name);
        if (prev != null && prev.has("lastRun")) t.put("lastRun", prev.optLong("lastRun"));
        tasks.put(name, t);
        save(ctx, tasks);
        scheduleAlarm(ctx, name, next);
        JSONObject res = new JSONObject();
        res.put("name", name);
        res.put("schedule", opts == null ? new JSONObject() : opts);
        res.put("next", next);
        return res;
    }

    static synchronized JSONArray list(Context ctx) {
        JSONObject tasks = load(ctx);
        JSONArray arr = new JSONArray();
        Iterator<String> it = tasks.keys();
        while (it.hasNext()) {
            JSONObject t = tasks.optJSONObject(it.next());
            if (t == null) continue;
            JSONObject o = new JSONObject();
            try {
                o.put("name", t.optString("name"));
                o.put("schedule", t.optJSONObject("schedule") == null ? new JSONObject() : t.optJSONObject("schedule"));
                o.put("next", t.optLong("next"));
                if (t.has("lastRun")) o.put("lastRun", t.optLong("lastRun"));
            } catch (Exception ignored) {
            }
            arr.put(o);
        }
        return arr;
    }

    static synchronized JSONObject getTask(Context ctx, String name) {
        return load(ctx).optJSONObject(name);
    }

    static synchronized void cancel(Context ctx, String name) {
        JSONObject tasks = load(ctx);
        if (name == null || name.isEmpty()) {
            Iterator<String> it = tasks.keys();
            while (it.hasNext()) cancelAlarm(ctx, it.next());
            save(ctx, new JSONObject());
            return;
        }
        tasks.remove(name);
        save(ctx, tasks);
        cancelAlarm(ctx, name);
    }

    static synchronized void onTaskFinished(Context ctx, String name, boolean ok) {
        JSONObject tasks = load(ctx);
        JSONObject t = tasks.optJSONObject(name);
        if (t == null) {
            cancelAlarm(ctx, name);
            return;
        }
        long now = System.currentTimeMillis();
        try {
            t.put("lastRun", now);
            // The task may have re-registered itself for its next run while it was executing
            // (e.g. sarathi-due calling syncDueAlarm). Leave that future occurrence alone.
            long scheduled = t.optLong("next", 0);
            if (scheduled > now + 1500L) {
                save(ctx, tasks);
                scheduleAlarm(ctx, name, scheduled);
                return;
            }
            JSONObject opts = t.optJSONObject("schedule");
            if (opts == null) opts = new JSONObject();
            boolean keep = false;
            long next = 0;
            if (opts.has("every") && !opts.isNull("every")) {
                next = now + parseDuration(opts.optString("every"));
                keep = true;
            } else if (opts.has("at") && !opts.isNull("repeat") && !opts.optString("repeat").isEmpty()) {
                next = computeNext(opts, now);
                keep = true;
            } else if (!ok) {
                next = now + 10 * 60000L;
                JSONObject retry = new JSONObject();
                retry.put("at", next);
                t.put("schedule", retry);
                keep = true;
            }
            if (keep) {
                t.put("next", next);
                tasks.put(name, t);
                save(ctx, tasks);
                scheduleAlarm(ctx, name, next);
            } else {
                tasks.remove(name);
                save(ctx, tasks);
                cancelAlarm(ctx, name);
            }
        } catch (Exception ignored) {
        }
    }

    static void scheduleAlarm(Context ctx, String name, long at) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, BgAlarmReceiver.class).setAction(BgAlarmReceiver.ACTION).putExtra("name", name);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, name.hashCode(), i, flags);
        long trigger = Math.max(at, System.currentTimeMillis() + 1000L);
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                if (am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi);
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi);
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi);
            }
        } catch (SecurityException se) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pi);
            } catch (Exception ignored) {
            }
        } catch (Exception ignored) {
        }
    }

    static void cancelAlarm(Context ctx, String name) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, BgAlarmReceiver.class).setAction(BgAlarmReceiver.ACTION).putExtra("name", name);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, name.hashCode(), i, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }

    static synchronized void rescheduleAll(Context ctx) {
        JSONObject tasks = load(ctx);
        long now = System.currentTimeMillis();
        Iterator<String> it = tasks.keys();
        while (it.hasNext()) {
            String name = it.next();
            JSONObject t = tasks.optJSONObject(name);
            if (t == null) continue;
            long next = t.optLong("next", 0);
            if (next <= now) next = now + 2000L;
            scheduleAlarm(ctx, name, next);
        }
    }

    static int jobId(String name) {
        return 1000 + (Math.abs(name.hashCode()) % 100000);
    }

    static void startJob(Context ctx, String name, String reason, long delayMs) {
        JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        int jobId = jobId(name);
        PersistableBundle ex = new PersistableBundle();
        ex.putString("name", name);
        ex.putString("reason", reason);
        JobInfo.Builder b = new JobInfo.Builder(jobId, new ComponentName(ctx, BgJobService.class));
        b.setExtras(ex);
        if (delayMs > 0) {
            b.setMinimumLatency(delayMs);
        } else if (Build.VERSION.SDK_INT >= 31) {
            try {
                b.setExpedited(true);
            } catch (Exception ignored) {
            }
        }
        try {
            js.cancel(jobId);
            js.schedule(b.build());
        } catch (Exception ignored) {
        }
    }
}
