package in.sarathi.studio;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** AlarmManager callback: enqueues the background task job. */
public class BgAlarmReceiver extends BroadcastReceiver {
    static final String ACTION = "in.sarathi.studio.BG_TASK";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String name = intent.getStringExtra("name");
        if (name == null || name.isEmpty()) return;
        BgScheduler.startJob(context.getApplicationContext(), name, "alarm", 0);
    }
}
