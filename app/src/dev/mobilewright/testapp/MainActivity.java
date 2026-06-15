package dev.mobilewright.testapp;

import android.app.Activity;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Deterministic UI for validating the mobilecli on-device agent:
 *  - a counter button (tap),
 *  - an editable field (text entry),
 *  - a long-press target,
 *  - a long scrollable list (swipe / gesture),
 *  - labelled text/content-descriptions so locators can find everything.
 *
 * Built programmatically so the APK needs no resource layout — keeps the
 * command-line (no-Gradle) build simple.
 */
public class MainActivity extends Activity {

    private int count = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(32, 64, 32, 32);

        // ── Counter ───────────────────────────────────────────────
        final TextView counter = new TextView(this);
        counter.setText("Count: 0");
        counter.setContentDescription("counter");
        counter.setTextSize(24);
        root.addView(counter);

        Button tapBtn = new Button(this);
        tapBtn.setText("TAP ME");
        tapBtn.setContentDescription("tap-button");
        tapBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                count++;
                counter.setText("Count: " + count);
            }
        });
        root.addView(tapBtn);

        // ── Text entry ────────────────────────────────────────────
        final EditText input = new EditText(this);
        input.setHint("type here");
        input.setContentDescription("input-field");
        root.addView(input);

        final TextView echo = new TextView(this);
        echo.setText("Echo: ");
        echo.setContentDescription("echo");
        root.addView(echo);

        Button echoBtn = new Button(this);
        echoBtn.setText("ECHO");
        echoBtn.setContentDescription("echo-button");
        echoBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                echo.setText("Echo: " + input.getText().toString());
            }
        });
        root.addView(echoBtn);

        // ── Long press ────────────────────────────────────────────
        final TextView longStatus = new TextView(this);
        longStatus.setText("Long: idle");
        longStatus.setContentDescription("long-status");
        root.addView(longStatus);

        Button longBtn = new Button(this);
        longBtn.setText("LONG PRESS HERE");
        longBtn.setContentDescription("long-button");
        longBtn.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) {
                longStatus.setText("Long: pressed");
                return true;
            }
        });
        root.addView(longBtn);

        // ── Scrollable list ───────────────────────────────────────
        final TextView visibility = new TextView(this);
        visibility.setText("Bottom marker not shown");
        visibility.setContentDescription("scroll-status");
        root.addView(visibility);

        ScrollView scroll = new ScrollView(this);
        scroll.setContentDescription("scroll-view");
        LinearLayout listCol = new LinearLayout(this);
        listCol.setOrientation(LinearLayout.VERTICAL);
        for (int i = 1; i <= 30; i++) {
            TextView item = new TextView(this);
            item.setText("Item " + i);
            item.setContentDescription("item-" + i);
            item.setTextSize(20);
            item.setPadding(0, 24, 0, 24);
            item.setGravity(Gravity.CENTER_VERTICAL);
            listCol.addView(item);
        }
        scroll.addView(listCol);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 600);
        scroll.setLayoutParams(lp);
        root.addView(scroll);

        setContentView(root);
    }
}
