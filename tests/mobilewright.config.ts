import { defineConfig } from 'mobilewright';
import type { MobilewrightConfig } from 'mobilewright';

const config: MobilewrightConfig = defineConfig({
  testDir: './src',
  testMatch: '**/*.test.ts',
  retries: 0,
  timeout: 60_000,
  driver: { type: 'mobilecli' },
  projects: [
    { name: 'android', use: { platform: 'android' }, testIgnore: '**/ios/**' },
  ],
});

export default config;
