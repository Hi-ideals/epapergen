import fs from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { config } from '../config.js';
import { signPrintToken } from '../middleware/auth.js';

let browserPromise = null;

/** Possible browser locations, in order of preference. */
function browserCandidates() {
  const list = [];
  if (config.puppeteerExecutable) list.push(config.puppeteerExecutable);
  try {
    const p = puppeteer.executablePath(); // Chrome downloaded by Puppeteer (~/.cache/puppeteer)
    if (p) list.push(p);
  } catch { /* not downloaded */ }
  // any other Chrome version Puppeteer downloaded earlier (newest first), e.g. after an npm update
  for (const kind of ['chrome', 'chrome-headless-shell']) {
    const dir = path.join(process.env.PUPPETEER_CACHE_DIR || path.join(os.homedir(), '.cache', 'puppeteer'), kind);
    try {
      const versions = readdirSync(dir).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      for (const v of versions) {
        for (const exe of ['chrome-win64/chrome.exe', 'chrome-headless-shell-win64/chrome-headless-shell.exe', 'chrome-linux64/chrome',
          'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
          'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing']) {
          list.push(path.join(dir, v, exe));
        }
      }
    } catch { /* folder does not exist */ }
  }
  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const local = process.env.LOCALAPPDATA || '';
  list.push(
    `${pf}\\Google\\Chrome\\Application\\chrome.exe`,
    `${pf86}\\Google\\Chrome\\Application\\chrome.exe`,
    local && `${local}\\Google\\Chrome\\Application\\chrome.exe`,
    `${pf86}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${pf}\\Microsoft\\Edge\\Application\\msedge.exe`,
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  );
  return [...new Set(list.filter(Boolean))];
}

async function launchBrowser() {
  const found = browserCandidates().filter((p) => existsSync(p));
  if (config.puppeteerExecutable && !existsSync(config.puppeteerExecutable)) {
    console.warn(`[pdf] PUPPETEER_EXECUTABLE_PATH not found: ${config.puppeteerExecutable}. Trying other browsers.`);
  }
  if (!found.length) {
    throw new Error('No Chrome or Edge browser was found for making PDFs. In the server folder run:  npx puppeteer browsers install chrome  — then restart the server. (Or install Google Chrome, or set PUPPETEER_EXECUTABLE_PATH in server/.env to chrome.exe / msedge.exe.)');
  }
  let lastErr;
  for (const executablePath of found) {
    try {
      const b = await puppeteer.launch({
        headless: true,
        executablePath,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--font-render-hinting=none', '--disable-dev-shm-usage'],
      });
      console.log(`[pdf] using browser: ${executablePath}`);
      return b;
    } catch (e) {
      lastErr = e;
      console.warn(`[pdf] could not start ${executablePath}: ${e.message.split('\n')[0]}`);
    }
  }
  throw new Error(`Could not start Chrome/Edge for PDF rendering (${lastErr?.message.split('\n')[0]}).`);
}

async function getBrowser() {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null);
    if (b && b.connected) return b;
  }
  browserPromise = launchBrowser().catch((e) => {
    browserPromise = null;
    throw e;
  });
  return browserPromise;
}

export async function closeBrowser() {
  if (browserPromise) (await browserPromise.catch(() => null))?.close();
}

async function openPrintPage(exportJob) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  const token = signPrintToken({ exportId: exportJob.id, uid: exportJob.user_id });
  await page.goto(`${config.internalUrl}/print/render.html?token=${encodeURIComponent(token)}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.__PRINT_READY === true || !!window.__PRINT_ERROR', { timeout: 180000, polling: 200 });
  const err = await page.evaluate(() => window.__PRINT_ERROR || null);
  if (err) {
    await page.close();
    throw new Error(`Print renderer failed: ${err}\n${logs.slice(-10).join('\n')}`);
  }
  const size = await page.evaluate(() => window.__PRINT_SIZE);
  return { page, size };
}

/** Render a PDF (vector text, embedded fonts) for an export job; returns file name + size. */
export async function renderPdf(exportJob) {
  await fs.mkdir(config.exportsDir, { recursive: true });
  const { page, size } = await openPrintPage(exportJob);
  try {
    const fileName = `export_${exportJob.id}_${Date.now()}.pdf`;
    const out = path.join(config.exportsDir, fileName);
    await page.pdf({
      path: out,
      width: `${size.widthMm}mm`,
      height: `${size.heightMm}mm`,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      timeout: 0,
    });
    const st = await fs.stat(out);
    return { fileName, size: st.size };
  } finally {
    await page.close();
  }
}

/** Render one page to a high-DPI PNG (300 DPI default). */
export async function renderPng(exportJob, dpi = 300) {
  await fs.mkdir(config.exportsDir, { recursive: true });
  const { page, size } = await openPrintPage(exportJob);
  try {
    const scale = Math.min(6, Math.max(1, dpi / 96));
    await page.setViewport({ width: Math.ceil(size.width), height: Math.ceil(size.height), deviceScaleFactor: scale });
    await page.evaluate(() => document.fonts.ready);
    const fileName = `export_${exportJob.id}_${Date.now()}.png`;
    const out = path.join(config.exportsDir, fileName);
    await page.screenshot({ path: out, clip: { x: 0, y: 0, width: size.width, height: size.height }, omitBackground: false });
    const st = await fs.stat(out);
    return { fileName, size: st.size };
  } finally {
    await page.close();
  }
}

/** Run the shared layout engine in headless Chromium (real font measurement). */
export async function runEngineHeadless(input) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.goto(`${config.internalUrl}/print/engine.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction('window.__ENGINE_READY === true', { timeout: 60000 });
    return await page.evaluate((inp) => window.runEngine(inp), input);
  } finally {
    await page.close();
  }
}
