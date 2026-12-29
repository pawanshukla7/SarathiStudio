package in.sarathi.studio;

import android.content.Context;
import android.content.res.Configuration;

import org.json.JSONObject;

/** Material 3 light/dark palettes (same defaults as the AntiGem UI kit) for BOOT.theme and theme events. */
final class ThemeKit {
    private ThemeKit() {}

    static final String LIGHT =
        "{\"background\":\"#FEF7FF\",\"on-background\":\"#1D1B20\",\"surface\":\"#FEF7FF\",\"on-surface\":\"#1D1B20\"," +
        "\"surface-variant\":\"#E7E0EC\",\"on-surface-variant\":\"#49454F\",\"surface-container-lowest\":\"#FFFFFF\"," +
        "\"surface-container-low\":\"#F7F2FA\",\"surface-container\":\"#F3EDF7\",\"surface-container-high\":\"#ECE6F0\"," +
        "\"surface-container-highest\":\"#E6E0E9\",\"primary\":\"#6750A4\",\"on-primary\":\"#FFFFFF\"," +
        "\"primary-container\":\"#EADDFF\",\"on-primary-container\":\"#21005D\",\"secondary-container\":\"#E8DEF8\"," +
        "\"on-secondary-container\":\"#1D192B\",\"tertiary\":\"#7D5260\",\"outline\":\"#79747E\",\"outline-variant\":\"#CAC4D0\"," +
        "\"error\":\"#B3261E\",\"on-error\":\"#FFFFFF\",\"error-container\":\"#F9DEDC\",\"inverse-surface\":\"#322F35\"," +
        "\"inverse-on-surface\":\"#F5EFF7\",\"success\":\"#2E7D32\",\"warning\":\"#B26A00\",\"info\":\"#0B57D0\"}";

    static final String DARK =
        "{\"background\":\"#141218\",\"on-background\":\"#E6E0E9\",\"surface\":\"#141218\",\"on-surface\":\"#E6E0E9\"," +
        "\"surface-variant\":\"#49454F\",\"on-surface-variant\":\"#CAC4D0\",\"surface-container-lowest\":\"#0F0D13\"," +
        "\"surface-container-low\":\"#1D1B20\",\"surface-container\":\"#211F26\",\"surface-container-high\":\"#2B2930\"," +
        "\"surface-container-highest\":\"#36343B\",\"primary\":\"#D0BCFF\",\"on-primary\":\"#381E72\"," +
        "\"primary-container\":\"#4F378B\",\"on-primary-container\":\"#EADDFF\",\"secondary-container\":\"#4A4458\"," +
        "\"on-secondary-container\":\"#E8DEF8\",\"tertiary\":\"#7D5260\",\"outline\":\"#938F99\",\"outline-variant\":\"#49454F\"," +
        "\"error\":\"#F2B8B5\",\"on-error\":\"#601410\",\"error-container\":\"#8C1D18\",\"inverse-surface\":\"#322F35\"," +
        "\"inverse-on-surface\":\"#F5EFF7\",\"success\":\"#81C995\",\"warning\":\"#FDD663\",\"info\":\"#A8C7FA\"}";

    static boolean isDark(Context ctx) {
        int mode = ctx.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    static JSONObject theme(Context ctx) {
        boolean dark = isDark(ctx);
        JSONObject t = new JSONObject();
        try {
            t.put("dark", dark);
            t.put("colors", new JSONObject(dark ? DARK : LIGHT));
            t.put("appColor", "#0B5E57");
        } catch (Exception ignored) {
        }
        return t;
    }
}
