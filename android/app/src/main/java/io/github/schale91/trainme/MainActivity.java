package io.github.schale91.trainme;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** Ist TrainMe gerade im Vordergrund? Dann verschwindet die Pausenuhr am Ende von selbst. */
    static volatile boolean vorne;

    @Override
    public void onResume() {
        super.onResume();
        vorne = true;
        // Zurück in TrainMe: Eine abgelaufene Pausenuhr, die draußen gewartet hat, ist jetzt erledigt
        if (PausenTimerService.wartet) {
            try {
                startService(new Intent(this, PausenTimerService.class).setAction(PausenTimerService.STOP));
            } catch (Exception ignored) {
                // Dienst schon weg
            }
        }
    }

    @Override
    public void onPause() {
        vorne = false;
        super.onPause();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Eigene Erweiterung: Pausentimer, der auch im Hintergrund und über anderen Apps läuft
        registerPlugin(PausenTimerPlugin.class);
        // Koppeln mit der Lebenswelt über den Link trainme://koppeln
        registerPlugin(KopplungPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
