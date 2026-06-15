import { test, expect } from '@mobilewright/test';

// The SAME test runs unchanged on any mobilecli backend (agent / adb) — only the
// server's backend selection differs. Target: the generic test app in ../app.
test.use({ platform: 'android', bundleId: 'dev.mobilewright.testapp' });

test('counter increments and text echoes', async ({ screen }) => {
  // tap → counter increments (verifies dump + tap + state)
  await expect(screen.getByText('Count: 0')).toBeVisible();
  await screen.getByText('TAP ME').tap();
  await expect(screen.getByText('Count: 1')).toBeVisible();

  // text entry → echo (verifies fill + tap + dump)
  await screen.getByLabel('input-field').fill('hello');
  await screen.getByText('ECHO').tap();
  await expect(screen.getByText('Echo: hello')).toBeVisible();
});
