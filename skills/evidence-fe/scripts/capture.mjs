import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { launch, sleep, stateFile } from './lib.mjs';
import { writeReport } from './report.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { mode: { type: 'string' }, case: { type: 'string', multiple: true } },
});
const mode = values.mode;
if (!positionals[0] || !['screenshot', 'video'].includes(mode)) {
  console.error('usage: capture.mjs <thu-muc> --mode screenshot|video [--case <id>]...');
  process.exit(2);
}

const VIDEO = mode === 'video';
const SIZE = { width: 1440, height: 900 };
const BAND = 72;
const LIMIT = 10 * 1024 * 1024;
const BUSY = '.ant-spin-spinning, .ant-skeleton-active, [aria-busy="true"]';

const dir = path.resolve(positionals[0]);
const plan = (await import(pathToFileURL(path.join(dir, 'cases.mjs')))).default;
const ids = plan.cases.map((item) => item.id);
const wrongIds = ids.filter((id, index) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || ids.indexOf(id) !== index);
if (wrongIds.length) throw new Error(`id phai la chu thuong khong dau, khong trung: ${wrongIds.join(', ')}`);
const unknown = (values.case ?? []).filter((id) => !ids.includes(id));
if (unknown.length) throw new Error(`khong co case: ${unknown.join(', ')}`);
const selected = plan.cases.filter((item) => !values.case || values.case.includes(item.id));

const mediaDir = path.join(dir, VIDEO ? 'videos' : 'shots');
const failDir = path.join(dir, 'fail');
const resultFile = path.join(dir, `result-${mode}.json`);
fs.mkdirSync(mediaDir, { recursive: true });

const git = (...args) => execFileSync('git', ['-C', plan.repo, ...args], { encoding: 'utf8' }).trim();
const meta = {
  title: plan.title,
  url: plan.url,
  branch: git('branch', '--show-current') || 'DETACHED',
  commit: git('rev-parse', '--short', 'HEAD'),
  dirty: git('status', '--porcelain').split('\n').filter(Boolean).length,
};

function hideInit(selectors) {
  const list = (suffix) => selectors.map((selector) => selector + suffix).join(',');
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    `${list('')}{color:transparent!important;background:#9ca3af!important;text-shadow:none!important}` +
    `${list(' *')}{visibility:hidden!important}`,
  );
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

function cursorInit() {
  if (window.top !== window) return;
  const cursor = document.createElement('div');
  cursor.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px)';
  cursor.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 2l14 11-6.5 1L9 21z" fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const attach = () => cursor.isConnected || document.documentElement?.append(cursor);
  addEventListener('mousemove', (event) => {
    attach();
    cursor.style.transform = `translate(${event.clientX - 5}px,${event.clientY - 2}px)`;
  }, true);
  addEventListener('mousedown', (event) => {
    const ring = document.createElement('div');
    ring.style.cssText = `position:fixed;left:${event.clientX - 22}px;top:${event.clientY - 22}px;width:44px;height:44px;border-radius:50%;border:3px solid #ef4444;box-sizing:border-box;z-index:2147483646;pointer-events:none`;
    document.documentElement.append(ring);
    ring.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 550 }).onfinish = () => ring.remove();
  }, true);
}

function drawMarks(boxes) {
  const root = document.createElement('div');
  root.id = 'evidence-marks';
  root.style.cssText = 'position:fixed;inset:0;z-index:2147483645;pointer-events:none';
  boxes.forEach((box, index) => {
    const pad = 4;
    const left = Math.max(2, box.x - pad);
    const top = Math.max(2, box.y - pad);
    const right = Math.min(innerWidth - 2, box.x + box.width + pad);
    const bottom = Math.min(innerHeight - 2, box.y + box.height + pad);
    const frame = document.createElement('div');
    frame.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${right - left}px;height:${bottom - top}px;box-sizing:border-box;border:3px solid #ef4444;border-radius:8px`;
    const badge = document.createElement('div');
    badge.textContent = index + 1;
    badge.style.cssText = `position:absolute;left:${Math.max(0, left - 13)}px;top:${Math.max(0, top - 13)}px;width:26px;height:26px;border-radius:50%;background:#ef4444;color:#fff;font:700 15px/26px -apple-system,Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff`;
    root.append(frame, badge);
  });
  document.documentElement.append(root);
}

function patchForVideo(page) {
  const proto = Object.getPrototypeOf(page.locator('body'));
  if (proto.evidencePatched) return;
  const { click, fill } = proto;
  proto.evidencePatched = true;
  proto.click = async function (options) {
    await this.scrollIntoViewIfNeeded(options?.timeout ? { timeout: options.timeout } : undefined);
    const box = await this.boundingBox();
    if (box) {
      const x = box.x + (options?.position?.x ?? box.width / 2);
      const y = box.y + (options?.position?.y ?? box.height / 2);
      await this.page().mouse.move(x, y, { steps: 24 });
      await sleep(250);
    }
    return click.call(this, options);
  };
  proto.fill = async function (value, options) {
    await this.click();
    await fill.call(this, '', options);
    if (value.length > 80) return fill.call(this, value, options);
    return this.pressSequentially(value, { delay: 45 });
  };
}

function watch(page) {
  const active = new Set();
  const problems = new Set();
  page.on('request', (request) => {
    if (['websocket', 'eventsource'].includes(request.resourceType())) return;
    if (!/socket\.io/.test(request.url())) active.add(request);
  });
  page.on('requestfinished', (request) => active.delete(request));
  page.on('requestfailed', (request) => active.delete(request));
  page.on('response', (response) => {
    const request = response.request();
    if (response.status() >= 400 && ['xhr', 'fetch'].includes(request.resourceType())) {
      problems.add(`${response.status()} ${request.method()} ${new URL(response.url()).pathname}`);
    }
  });
  page.on('pageerror', (error) => problems.add(`JS: ${error.message.split('\n')[0]}`));
  const settle = async () => {
    const deadline = Date.now() + 10000;
    let quietSince = Date.now();
    while (Date.now() < deadline) {
      const busy = active.size > 0 || await page.locator(BUSY).filter({ visible: true }).count().catch(() => 1);
      if (busy) quietSince = Date.now();
      else if (Date.now() - quietSince >= 500) return;
      await sleep(100);
    }
  };
  return { problems, settle };
}

async function measure(marks) {
  if (!marks.length) return [];
  for (const mark of marks) {
    await mark.at.first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => {
      throw new Error(`khong thay vung "${mark.note}"`);
    });
  }
  await marks[0].at.first().scrollIntoViewIfNeeded();
  return Promise.all(marks.map(async (mark) => {
    const box = await mark.at.first().boundingBox();
    const inside = box && box.x < SIZE.width && box.y < SIZE.height && box.x + box.width > 0 && box.y + box.height > 0;
    if (!inside) throw new Error(`vung "${mark.note}" nam ngoai khung hinh`);
    return box;
  }));
}

async function startRecorder(page, folder) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    const file = path.join(folder, `${String(frames.length).padStart(6, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, at: Date.now() });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: SIZE.width, maxHeight: SIZE.height });
  return {
    frames,
    stop: async () => {
      await cdp.send('Page.stopScreencast').catch(() => {});
      return Date.now();
    },
  };
}

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));

async function renderBands(browser, folder, item, bands) {
  const page = await browser.newPage({ viewport: { width: SIZE.width, height: BAND } });
  for (const [index, band] of bands.entries()) {
    await page.setContent(`<body style="margin:0;height:${BAND}px;background:#111827;color:#fff;font-family:-apple-system,Arial,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 24px;box-sizing:border-box">
      <div style="font-size:13px;color:#9ca3af;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(item.title)} · Bước ${band.step}/${band.total}</div>
      <div style="font-size:20px;font-weight:600;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(band.text)}</div></body>`);
    band.file = path.join(folder, `band-${index}.png`);
    await page.screenshot({ path: band.file });
  }
  await page.close();
}

function encode(folder, frames, endAt, bands, output) {
  const start = frames[0].at;
  const lines = frames.flatMap((frame, index) => [
    `file '${frame.file}'`,
    `duration ${(Math.max(1, (frames[index + 1]?.at ?? endAt) - frame.at) / 1000).toFixed(3)}`,
  ]);
  lines.push(`file '${frames.at(-1).file}'`);
  const list = path.join(folder, 'frames.txt');
  fs.writeFileSync(list, lines.join('\n'));
  const seconds = (at) => Math.max(0, (at - start) / 1000).toFixed(3);
  const filters = [`[0:v]fps=25,scale=${SIZE.width}:${SIZE.height},setsar=1,pad=${SIZE.width}:${SIZE.height + BAND}:0:0:color=0x111827[v0]`];
  bands.forEach((band, index) => {
    const to = seconds(bands[index + 1]?.at ?? endAt + 1000);
    filters.push(`[v${index}][${index + 1}:v]overlay=0:${SIZE.height}:enable='gte(t,${seconds(band.at)})*lt(t,${to})'[v${index + 1}]`);
  });
  execFileSync('ffmpeg', [
    '-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list,
    ...bands.flatMap((band) => ['-i', band.file]),
    '-filter_complex', filters.join(';'), '-map', `[v${bands.length}]`,
    '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output,
  ], { stdio: ['ignore', 'ignore', 'inherit'] });
  return (endAt - start) / 1000;
}

async function runCase(browser, item) {
  const state = stateFile(plan.url, item.as);
  if (item.as && !fs.existsSync(state)) throw new Error(`chua co phien dang nhap cho tai khoan "${item.as}"`);
  const context = await browser.newContext({
    baseURL: plan.url,
    viewport: SIZE,
    deviceScaleFactor: VIDEO ? 1 : 2,
    locale: 'vi-VN',
    ...(fs.existsSync(state) ? { storageState: state } : {}),
    ...plan.context,
  });
  context.setDefaultTimeout(15000);
  if (plan.hide?.length) await context.addInitScript(hideInit, plan.hide);
  if (VIDEO) await context.addInitScript(cursorInit);
  const page = await context.newPage();
  if (VIDEO) patchForVideo(page);
  const { problems, settle } = watch(page);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-'));
  const result = { id: item.id, status: 'ok', at: new Date().toISOString(), steps: [], media: [] };
  const bands = [];
  let recorder;
  let current = 'mo trang';

  const clearMedia = () => {
    const mine = new RegExp(`^${item.id}(-\\d+)?\\.(png|mp4)$`);
    for (const file of fs.readdirSync(mediaDir)) if (mine.test(file)) fs.rmSync(path.join(mediaDir, file));
  };
  clearMedia();
  fs.rmSync(path.join(failDir, `${item.id}.png`), { force: true });

  const step = async (text, action, marks = []) => {
    const number = result.steps.length + 1;
    current = `buoc ${number} "${text}"`;
    if (VIDEO) {
      bands.push({ step: number, text, at: Date.now() });
      await sleep(700);
    }
    await action?.();
    await settle();
    const boxes = await measure(marks);
    if (boxes.length) await page.evaluate(drawMarks, boxes);
    const notes = marks.map((mark) => mark.note);
    const entry = { text, notes };
    if (VIDEO) {
      const label = notes.map((note, index) => `${index + 1}. ${note}`).join('  ·  ');
      if (label) bands.push({ step: number, text: label, at: Date.now() });
      await sleep(Math.min(6000, Math.max(1500, (label || text).length * 55)));
    } else {
      const name = `${item.id}-${number}.png`;
      await page.screenshot({ path: path.join(mediaDir, name), animations: 'disabled', caret: 'hide' });
      entry.image = `shots/${name}`;
      result.media.push(entry.image);
    }
    await page.evaluate(() => document.getElementById('evidence-marks')?.remove());
    result.steps.push(entry);
  };

  try {
    await page.goto(item.open ?? '/', { waitUntil: 'domcontentloaded' });
    await settle();
    if (VIDEO) recorder = await startRecorder(page, temp);
    await item.run({ page, step, context });
    if (!result.steps.length) throw new Error('case khong co buoc nao');
    if (VIDEO) {
      const endAt = await recorder.stop();
      bands.forEach((band) => { band.total = result.steps.length; });
      await renderBands(browser, temp, item, bands);
      const output = path.join(mediaDir, `${item.id}.mp4`);
      result.seconds = Math.round(encode(temp, recorder.frames, endAt, bands, output));
      result.media.push(`videos/${item.id}.mp4`);
      if (fs.statSync(output).size > LIMIT) result.tooBig = true;
    }
  } catch (error) {
    result.status = 'fail';
    clearMedia();
    result.media = [];
    result.error = `${current}: ${error.message.split('\n')[0]}`;
    fs.mkdirSync(failDir, { recursive: true });
    await page.screenshot({ path: path.join(failDir, `${item.id}.png`) }).catch(() => {});
    result.failImage = `fail/${item.id}.png`;
  }
  result.problems = [...problems];
  await context.close();
  fs.rmSync(temp, { recursive: true, force: true });
  return result;
}

const results = fs.existsSync(resultFile) ? JSON.parse(fs.readFileSync(resultFile, 'utf8')).cases : {};
for (const id of Object.keys(results)) if (!ids.includes(id)) delete results[id];
const browser = await launch();
let failed = 0;
try {
  for (const item of selected) {
    const result = await runCase(browser, item);
    results[item.id] = { ...result, commit: meta.commit };
    fs.writeFileSync(resultFile, JSON.stringify({ meta, cases: results }, null, 2));
    if (result.status === 'ok') {
      console.log(`${result.tooBig ? 'TOO_BIG' : 'OK'} ${item.id} ${VIDEO ? `${result.seconds}s` : `${result.media.length} anh`} ${result.media.join(' ')}`);
    } else {
      failed += 1;
      console.log(`FAIL ${item.id} ${result.error} -> ${result.failImage}`);
    }
    for (const problem of result.problems) console.log(`  ! ${problem}`);
  }
} finally {
  await browser.close();
}
console.log(`REPORT ${writeReport({ dir, mode, meta, cases: plan.cases, results })}`);
process.exitCode = failed ? 1 : 0;
