import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const safe = (text) => text.replace(/[^\w.-]+/g, '_');

export const stateFile = (url, as = 'default') =>
  path.join(os.homedir(), '.cache', 'evidence-fe', `${safe(new URL(url).host)}--${safe(as)}.json`);

export function saveState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(state), { mode: 0o600 });
}

export const launch = (options = {}) => chromium.launch({ channel: 'chrome', ...options });

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const hasPasswordField = (page) =>
  page.locator('input[type="password"]').first().isVisible().catch(() => false);
