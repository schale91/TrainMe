package io.github.schale91.trainme;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Pausentimer als Vordergrunddienst. Zeigt die Restzeit in der Benachrichtigung (auch auf dem Sperrbildschirm)
 * und, wenn erlaubt, als verschiebbare Anzeige über allen anderen Apps. Am Ende: Ton, Vibration, Hinweis.
 */
public class PausenTimerService extends Service {
    static final String START = "start";
    static final String STOP = "stop";
    private static final String KANAL_LAUF = "pause_lauf";
    private static final String KANAL_ENDE = "pause_ende";
    private static final int ID_LAUF = 41;
    private static final int ID_ENDE = 42;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private long ende;
    private String titel = "Pause";
    private String text = "";
    private WindowManager fenster;
    private LinearLayout blase;
    private TextView zeitAnzeige;
    private TextView titelAnzeige;
    private boolean fertig;
    /** am Ende die Glocke von TrainMe (res/raw/pause_ende), sonst der Benachrichtigungston des Systems */
    private boolean glocke = true;
    /** letzte gemeldete Sichtbarkeit der Blase (View.VISIBLE, View.GONE ...) oder -1 */
    private int blaseSichtbar = -1;
    private int sichtbarMeldungen;
    /** Nach dem Ende bleibt die Uhr stehen und zählt hoch, bis man TrainMe öffnet, höchstens so lange */
    private static final long NACHLAUF_MS = 15 * 60 * 1000;
    /** Pause ist vorbei, die Uhr wartet darauf, dass man zu TrainMe zurückkehrt */
    static volatile boolean wartet;

    private final Runnable takt = new Runnable() {
        @Override
        public void run() {
            long rest = ende - System.currentTimeMillis();
            if (rest <= 0 && !fertig) beenden();
            if (fertig) {
                // Nachlauf: zeigt, wie lange die Pause schon vorbei ist
                if (-rest > NACHLAUF_MS) {
                    Protokoll.schreibe(PausenTimerService.this, "nachlauf_ende", "Uhr nach 15 Minuten ohne Rückkehr entfernt", null);
                    aufraeumen();
                    stopSelf();
                    return;
                }
                if (zeitAnzeige != null) zeitAnzeige.setText("+" + format(-rest - 999));
                handler.postDelayed(this, 1000);
                return;
            }
            if (zeitAnzeige != null) zeitAnzeige.setText(format(rest));
            handler.postDelayed(this, 250);
        }
    };

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        kanaele();
        if (intent == null || STOP.equals(intent.getAction())) {
            if (intent == null) Protokoll.schreibe(this, "dienst_neu_ohne_auftrag", "Pausentimer-Dienst von Android neu gestartet", null);
            else if (!fertig && ende > System.currentTimeMillis()) Protokoll.schreibe(this, "pause_gestoppt", "Pause in der App beendet", Protokoll.kv("rest_s", rest()));
            aufraeumen();
            stopSelf();
            return START_NOT_STICKY;
        }
        ende = intent.getLongExtra("ende", System.currentTimeMillis() + 90000);
        titel = intent.getStringExtra("titel") != null ? intent.getStringExtra("titel") : "Pause";
        text = intent.getStringExtra("text") != null ? intent.getStringExtra("text") : "";
        glocke = intent.getBooleanExtra("glocke", true);
        fertig = false;
        wartet = false;
        sichtbarMeldungen = 0;
        JSONObject g = Protokoll.geraet(this);
        try {
            g.put("rest_s", rest());
            g.put("blase_da", blase != null);
        } catch (Exception ignored) {
            // ohne
        }
        Protokoll.schreibe(this, "pause_start", "Pausentimer gestartet", g);
        Notification n = laufNotification();
        int typ = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0;
        try {
            ServiceCompat.startForeground(this, ID_LAUF, n, typ);
        } catch (Exception e) {
            // Ohne Vordergrunddienst kann Android den Timer jederzeit beenden: Grund mitschreiben
            Protokoll.schreibe(this, "dienst_fehler", "Vordergrunddienst nicht gestartet: " + e.getClass().getSimpleName() + ": " + e.getMessage(), null);
            aufraeumen();
            stopSelf();
            return START_NOT_STICKY;
        }
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.cancel(ID_ENDE);
        zeigeBlase();
        handler.removeCallbacks(takt);
        handler.post(takt);
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // TrainMe aus der Liste der letzten Apps gewischt: Der Dienst sollte weiterlaufen, manche Hersteller beenden ihn
        Protokoll.schreibe(this, "app_weggewischt", "TrainMe aus den letzten Apps entfernt", Protokoll.kv("rest_s", rest(), "blase", blase != null));
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (!fertig && ende > System.currentTimeMillis()) {
            Protokoll.schreibe(this, "dienst_beendet", "Pausentimer-Dienst vor Ende der Pause beendet", Protokoll.kv("rest_s", rest()));
        }
        aufraeumen();
        super.onDestroy();
    }

    private long rest() {
        return Math.max(0, Math.round((ende - System.currentTimeMillis()) / 1000.0));
    }

    /** Wird die Blase vom System verborgen oder wieder gezeigt? (z. B. wenn ein Hersteller Einblendungen im Hintergrund sperrt) */
    private void blaseSichtbarkeit(int v) {
        if (v == blaseSichtbar || fertig) return;
        blaseSichtbar = v;
        if (++sichtbarMeldungen > 20) return;
        Protokoll.schreibe(this, v == View.VISIBLE ? "blase_sichtbar" : "blase_verborgen", v == View.VISIBLE ? "Schwebende Uhr sichtbar" : "Schwebende Uhr vom System verborgen", Protokoll.kv("rest_s", rest(), "sichtbarkeit", v));
    }

    private void aufraeumen() {
        wartet = false;
        handler.removeCallbacksAndMessages(null);
        entferneBlase();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
    }

    private static String format(long ms) {
        long s = (ms + 999) / 1000;
        return String.format(Locale.GERMANY, "%d:%02d", s / 60, s % 60);
    }

    private PendingIntent oeffneApp() {
        Intent i = new Intent(this, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private void kanaele() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel lauf = new NotificationChannel(KANAL_LAUF, "Pausentimer", NotificationManager.IMPORTANCE_LOW);
        lauf.setDescription("Restzeit der Satzpause");
        lauf.setShowBadge(false);
        lauf.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(lauf);
        NotificationChannel endeKanal = new NotificationChannel(KANAL_ENDE, "Pause vorbei", NotificationManager.IMPORTANCE_HIGH);
        endeKanal.setDescription("Meldung, wenn der nächste Satz ansteht");
        endeKanal.enableVibration(true);
        endeKanal.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(endeKanal);
    }

    private Notification laufNotification() {
        return new NotificationCompat.Builder(this, KANAL_LAUF)
            .setSmallIcon(R.drawable.ic_timer)
            .setContentTitle(titel)
            .setContentText(text.isEmpty() ? "Nächster Satz gleich" : text)
            .setWhen(ende)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setColor(Color.parseColor("#7C6CFF"))
            .setContentIntent(oeffneApp())
            .build();
    }

    private void beenden() {
        if (fertig) return;
        Protokoll.schreibe(this, "pause_ende", "Pause vorbei, Ton und Vibration", Protokoll.kv("blase", blase != null));
        fertig = true;
        vibrieren();
        // Glocke von TrainMe, sonst (Töne aus oder Fehler) der Benachrichtigungston des Systems
        if (!(glocke && glockeSpielen())) {
            try {
                Ringtone r = RingtoneManager.getRingtone(this, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION));
                if (r != null) {
                    if (Build.VERSION.SDK_INT >= 21) r.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
                    r.play();
                }
            } catch (Exception ignored) {
                // ohne Ton
            }
        }
        Notification n = new NotificationCompat.Builder(this, KANAL_ENDE)
            .setSmallIcon(R.drawable.ic_timer)
            .setContentTitle("Pause vorbei")
            .setContentText(text.isEmpty() ? "Weiter mit dem nächsten Satz" : text)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setTimeoutAfter(60000)
            .setColor(Color.parseColor("#5EE6C4"))
            .setContentIntent(oeffneApp())
            .build();
        try {
            getSystemService(NotificationManager.class).notify(ID_ENDE, n);
        } catch (SecurityException ignored) {
            // Benachrichtigungen nicht erlaubt
        }
        if (zeitAnzeige != null && blase != null) {
            zeitAnzeige.setText("Los!");
            titelAnzeige.setText("Pause vorbei");
            ((GradientDrawable) blase.getBackground()).setColor(Color.parseColor("#1F9E83"));
        }
        if (MainActivity.vorne) {
            // TrainMe ist offen: die App zeigt den nächsten Satz selbst, die Uhr verschwindet nach kurzem „Los!“
            handler.removeCallbacks(takt);
            handler.postDelayed(() -> {
                aufraeumen();
                stopSelf();
            }, 4000);
            return;
        }
        // Außerhalb von TrainMe bleibt die Uhr stehen und zählt hoch, bis man zurückkommt (Wunsch des Inhabers)
        wartet = true;
        try {
            getSystemService(NotificationManager.class).notify(ID_LAUF, nachlaufNotification());
        } catch (SecurityException ignored) {
            // Benachrichtigungen nicht erlaubt
        }
    }

    private Notification nachlaufNotification() {
        return new NotificationCompat.Builder(this, KANAL_LAUF)
            .setSmallIcon(R.drawable.ic_timer)
            .setContentTitle("Pause vorbei")
            .setContentText(text.isEmpty() ? "Tippen, weiter mit dem nächsten Satz" : text)
            .setWhen(ende)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setColor(Color.parseColor("#1F9E83"))
            .setContentIntent(oeffneApp())
            .build();
    }

    /** Glockenschlag (Kenney „Impact Sounds“, CC0) als Wecker-Ton, damit er auch bei lautlosen Medien zu hören ist */
    private boolean glockeSpielen() {
        try {
            android.media.MediaPlayer mp = new android.media.MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            android.content.res.AssetFileDescriptor fd = getResources().openRawResourceFd(R.raw.pause_ende);
            mp.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
            fd.close();
            mp.setOnCompletionListener(android.media.MediaPlayer::release);
            mp.prepare();
            mp.start();
            return true;
        } catch (Exception e) {
            Protokoll.schreibe(this, "glocke_fehler", "Glocke nicht gespielt: " + e.getClass().getSimpleName() + ": " + e.getMessage(), null);
            return false;
        }
    }

    private void vibrieren() {
        Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        long[] muster = { 0, 300, 150, 300, 150, 500 };
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(muster, -1));
        else v.vibrate(muster, -1);
    }

    private int dp(float x) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, x, getResources().getDisplayMetrics());
    }

    @SuppressLint("ClickableViewAccessibility")
    private void zeigeBlase() {
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            Protokoll.schreibe(this, "blase_ohne_erlaubnis", "Keine Erlaubnis „Über anderen Apps einblenden“, schwebende Uhr nicht gezeigt", null);
            return;
        }
        if (blase != null) {
            titelAnzeige.setText(titel);
            ((GradientDrawable) blase.getBackground()).setColor(Color.parseColor("#EE2D2470"));
            return;
        }
        fenster = (WindowManager) getSystemService(WINDOW_SERVICE);
        blaseSichtbar = -1;
        blase = new LinearLayout(this) {
            @Override
            protected void onWindowVisibilityChanged(int v) {
                super.onWindowVisibilityChanged(v);
                blaseSichtbarkeit(v);
            }
        };
        blase.setOrientation(LinearLayout.VERTICAL);
        blase.setGravity(Gravity.CENTER);
        blase.setPadding(dp(16), dp(8), dp(16), dp(8));
        GradientDrawable hg = new GradientDrawable();
        hg.setCornerRadius(dp(22));
        hg.setColor(Color.parseColor("#EE2D2470"));
        hg.setStroke(dp(2), Color.parseColor("#7C6CFF"));
        blase.setBackground(hg);
        blase.setElevation(dp(8));

        titelAnzeige = new TextView(this);
        titelAnzeige.setText(titel);
        titelAnzeige.setTextColor(Color.parseColor("#C9C4F2"));
        titelAnzeige.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        titelAnzeige.setMaxLines(1);
        zeitAnzeige = new TextView(this);
        zeitAnzeige.setTextColor(Color.WHITE);
        zeitAnzeige.setTextSize(TypedValue.COMPLEX_UNIT_SP, 30);
        zeitAnzeige.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        zeitAnzeige.setText(format(ende - System.currentTimeMillis()));
        blase.addView(titelAnzeige);
        blase.addView(zeitAnzeige);

        int typ = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        final WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            typ,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        );
        lp.gravity = Gravity.TOP | Gravity.END;
        lp.x = dp(12);
        lp.y = dp(96);

        // Verschieben mit dem Finger, kurzes Tippen öffnet TrainMe
        blase.setOnTouchListener(new View.OnTouchListener() {
            float startX, startY;
            int lpX, lpY;
            boolean bewegt;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        startX = e.getRawX();
                        startY = e.getRawY();
                        lpX = lp.x;
                        lpY = lp.y;
                        bewegt = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = e.getRawX() - startX, dy = e.getRawY() - startY;
                        if (Math.abs(dx) + Math.abs(dy) > dp(6)) bewegt = true;
                        lp.x = lpX - (int) dx;
                        lp.y = lpY + (int) dy;
                        if (blase != null) fenster.updateViewLayout(blase, lp);
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (!bewegt) {
                            try {
                                oeffneApp().send();
                            } catch (PendingIntent.CanceledException ignored) {
                                // App lässt sich gerade nicht öffnen
                            }
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });
        try {
            fenster.addView(blase, lp);
            Protokoll.schreibe(this, "blase_gezeigt", "Schwebende Uhr eingeblendet", null);
        } catch (Exception e) {
            Protokoll.schreibe(this, "blase_fehler", "Schwebende Uhr nicht eingeblendet: " + e.getClass().getSimpleName() + ": " + e.getMessage(), null);
            blase = null;
        }
    }

    private void entferneBlase() {
        if (blase != null && fenster != null) {
            try {
                fenster.removeView(blase);
            } catch (Exception ignored) {
                // schon weg
            }
        }
        blase = null;
        zeitAnzeige = null;
        titelAnzeige = null;
    }
}
