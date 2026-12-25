import fs from 'node:fs';
import { hasPasswordField, launch, saveState, sleep, stateFile } from './lib.mjs';

const args = process.argv.slice(2);
const checkOnly = args[0] === '--check';
const [url, as] = checkOnly ? args.slice(1) : args;
if (!url) {
  console.error('usage: login.mjs [--check] <url cua mot trang can dang nhap> [ten-tai-khoan]');
  process.exit(2);
}
const file = stateFile(url, as);

async function check() {
  if (!fs.existsSync(file)) {
    console.log(`NO_SESSION ${file}`);
    return 1;
  }
  const browser = await launch();
  try {
    const page = await (await browser.newContext({ storageState: file })).newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await sleep(1500);
    const moved = new URL(page.url()).pathname !== new URL(url).pathname;
    const loggedOut = moved || await hasPasswordField(page);
    console.log(`${loggedOut ? 'LOGGED_OUT' : 'OK'} ${page.url()} "${await page.title()}"`);
    return loggedOut ? 1 : 0;
  } finally {
    await browser.close();
  }
}

async function login() {
  const browser = await launch({ headless: false });
  const context = await browser.newContext({ viewport: null });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  console.log('WAITING dang nhap xong thi dong cua so Chrome nay');
  const deadline = Date.now() + 10 * 60 * 1000;
  let saved = false;
  while (browser.isConnected() && !page.isClosed() && Date.now() < deadline) {
    if (!(await hasPasswordField(page))) {
      const state = await context.storageState().catch(() => null);
      if (state) {
        saveState(file, state);
        saved = true;
      }
    }
    await sleep(1500);
  }
  await browser.close().catch(() => {});
  if (!saved) {
    console.log('NOT_SAVED chua dang nhap');
    return 1;
  }
  return check();
}

process.exitCode = await (checkOnly ? check() : login());
