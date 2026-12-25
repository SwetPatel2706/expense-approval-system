/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import vercelConfig from './vercel.json' with { type: 'json' };
const dirname = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // The prefix keeps API calls apart from page URLs such as /expenses
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:5001',
        changeOrigin: true,
        rewrite: (url) => url.replace(/^\/api/, '')
      }
    }
  },
  // `vite preview` sends the headers of the hosted site, so that the end-to-end
  // test notices when the Content-Security-Policy blocks something
  preview: {
    headers: Object.fromEntries(vercelConfig.headers[0].headers.map(({ key, value }) => [key, value]))
  },
  test: {
    projects: [{
      extends: true,
      test: {
        name: 'unit',
        include: ['src/**/*.test.{ts,tsx}'],
        environment: 'jsdom'
      }
    }, {
      extends: true,
      plugins: [
      // The plugin will run tests for the stories defined in your Storybook config
      // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
      storybookTest({
        configDir: path.join(dirname, '.storybook')
      })],
      test: {
        name: 'storybook',
        browser: {
          enabled: true,
          headless: true,
          // E2E_CHANNEL=chrome uses an installed browser instead of Playwright's own
          provider: playwright({ launchOptions: { channel: process.env.E2E_CHANNEL } }),
          instances: [{
            browser: 'chromium'
          }]
        },
        setupFiles: ['.storybook/vitest.setup.ts']
      }
    }]
  }
});
