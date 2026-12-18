package app.luzdapalavra.biblia;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Calendar;
import java.util.TimeZone;

public final class DailyVerseAlarm extends BroadcastReceiver {
    static final String CHANNEL = "versiculo_do_dia";
    static final String OPEN_ACTION = "app.luzdapalavra.biblia.ABRIR_VERSICULO_DO_DIA";
    static final String EXTRA_DAY = "dia";
    static final String EXTRA_PASSAGE = "passagem";

    private static final String ALARM_ACTION = "app.luzdapalavra.biblia.VERSICULO_DIARIO";
    private static final String REQUESTED = "solicitado";
    private static final String PROMPTED = "permissao_solicitada";
    private static final String LAST_DAY = "ultimo_dia_notificado";
    private static final int DELIVERY_HOUR = 8;
    private static final int NOTIFICATION_ID = 8023;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (ALARM_ACTION.equals(action) || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            refresh(context, false);
        }
    }

    static boolean requested(Context context) {
        return preferences(context).getBoolean(REQUESTED, false);
    }

    static void request(Context context) {
        preferences(context).edit().putBoolean(REQUESTED, true).apply();
        ensureChannel(context);
    }

    static boolean prompted(Context context) {
        return preferences(context).getBoolean(PROMPTED, false);
    }

    static void markPrompted(Context context) {
        preferences(context).edit().putBoolean(PROMPTED, true).apply();
    }

    static boolean systemAllowsNotifications(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (!manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
            return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
        }
        return true;
    }

    static void refresh(Context context, boolean notifyNow) {
        if (!requested(context)) return;
        AlarmManager manager = context.getSystemService(AlarmManager.class);
        PendingIntent alarm = alarmIntent(context);
        if (!systemAllowsNotifications(context)) {
            manager.cancel(alarm);
            return;
        }

        ensureChannel(context);
        Calendar now = Calendar.getInstance();
        long day = localDay(now);
        boolean pastDeliveryTime = now.get(Calendar.HOUR_OF_DAY) >= DELIVERY_HOUR;
        if ((notifyNow || pastDeliveryTime) && preferences(context).getLong(LAST_DAY, Long.MIN_VALUE) != day) {
            try {
                post(context, day);
                preferences(context).edit().putLong(LAST_DAY, day).apply();
            } catch (IOException | JSONException | SecurityException error) {
                Log.w("LuzDaPalavra", "Unable to display the daily verse", error);
            }
        }

        Calendar next = (Calendar) now.clone();
        next.set(Calendar.HOUR_OF_DAY, DELIVERY_HOUR);
        next.set(Calendar.MINUTE, 0);
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (pastDeliveryTime || preferences(context).getLong(LAST_DAY, Long.MIN_VALUE) == day) {
            next.add(Calendar.DAY_OF_MONTH, 1);
        }
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), alarm);
    }

    private static void post(Context context, long day) throws IOException, JSONException {
        JSONObject verse = dailyVerse(context, day);
        String text = verse.getString("text");
        Intent openReader = new Intent(context, BibleActivity.class).setAction(OPEN_ACTION)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(EXTRA_DAY, day)
                .putExtra(EXTRA_PASSAGE, verse.getString("passage"));
        PendingIntent open = PendingIntent.getActivity(context, 1, openReader,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            builder = new Notification.Builder(context, CHANNEL);
        } else {
            builder = new Notification.Builder(context)
                    .setPriority(Notification.PRIORITY_DEFAULT)
                    .setDefaults(Notification.DEFAULT_SOUND);
        }
        Notification notification = builder.setSmallIcon(R.drawable.daily_notification)
                .setContentTitle(context.getString(R.string.daily_notification_title, verse.getString("reference")))
                .setContentText(text)
                .setSubText(context.getString(R.string.daily_notification_edition))
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(open)
                .build();
        context.getSystemService(NotificationManager.class).notify(NOTIFICATION_ID, notification);
    }

    private static JSONObject dailyVerse(Context context, long day) throws IOException, JSONException {
        try (InputStream input = context.getAssets().open("biblia/versiculos-notificacoes.json");
                ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] chunk = new byte[4096];
            int length;
            while ((length = input.read(chunk)) != -1) bytes.write(chunk, 0, length);
            JSONArray verses = new JSONArray(bytes.toString("UTF-8"));
            int index = (int) ((day % verses.length() + verses.length()) % verses.length());
            return verses.getJSONObject(index);
        }
    }

    private static long localDay(Calendar local) {
        Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utc.clear();
        utc.set(local.get(Calendar.YEAR), local.get(Calendar.MONTH), local.get(Calendar.DAY_OF_MONTH));
        return utc.getTimeInMillis() / 86_400_000L;
    }

    private static PendingIntent alarmIntent(Context context) {
        Intent intent = new Intent(context, DailyVerseAlarm.class).setAction(ALARM_ACTION);
        return PendingIntent.getBroadcast(context, 2, intent, PendingIntent.FLAG_IMMUTABLE);
    }

    private static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL,
                    context.getString(R.string.daily_channel_name), NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription(context.getString(R.string.daily_channel_description));
            context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("versiculo_do_dia", Context.MODE_PRIVATE);
    }
}
