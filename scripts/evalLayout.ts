/**
 * Codebooks — 5-Device Mobile Smoke Test & Site-Wide Layout / Design System Eval
 *
 * Drives real headless Chrome/Edge via Chrome DevTools Protocol (zero extra npm deps)
 * against the live local Hono API + Vite build, executing:
 *  1) 5 Mobile Devices (Android & iPhone) × 5 Distinct User Personas
 *  2) Desktop (1440×900) + Mobile Structural & Design System Rubric (7 pillars, 0–100)
 *
 * Usage:
 *   npm run eval:layout
 *   tsx scripts/evalLayout.ts --screenshots-dir <dir> --json-out <path>
 */

import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export interface DevicePersonaSpec {
  id: string;
  deviceName: string;
  os: 'Android' | 'iOS' | 'Desktop';
  width: number;
  height: number;
  deviceScaleFactor: number;
  mobile: boolean;
  userAgent: string;
  personaName: string;
  personaProfile: string;
  language: 'en' | 'pt-BR';
  theme: 'light' | 'dark';
  journey: 'impatient-skimmer' | 'commuter-reader' | 'night-owl-lead' | 'url-power-user' | 'a11y-perfectionist' | 'desktop-audit';
}

export interface ScreenAuditMetrics {
  screenLabel: string;
  url: string;
  viewport: { width: number; height: number };
  scrollWidth: number;
  clientWidth: number;
  horizontalOverflowPx: number;
  scrollHeight: number;
  interactiveCount: number;
  crampedTapTargets: Array<{ label: string; width: number; height: number }>;
  tinyTextNodes: Array<{ text: string; fontSize: number }>;
  overlappingButtonsCount: number;
  rawMarkdownLeaks: string[];
  unstyledNativeControls: number;
  loadedFonts: string[];
  bodyBg: string;
  bodyColor: string;
  aboveTheFoldShelfVisible: boolean;
  zeroBlurLoadingVerified?: boolean;
  scrollLockedDuringLoading?: boolean;
  screenshotFile?: string;
}

export interface PersonaSmokeResult {
  spec: DevicePersonaSpec;
  passed: boolean;
  stepsCompleted: string[];
  failures: string[];
  consoleErrors: string[];
  screens: ScreenAuditMetrics[];
}

export interface PillarScore {
  id: string;
  name: string;
  score: number;
  maxScore: number;
  findings: string[];
}

export interface LayoutDesignEvalReport {
  generatedAt: string;
  overallScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  pillars: PillarScore[];
  personaResults: PersonaSmokeResult[];
}

export const DEVICE_PERSONAS: DevicePersonaSpec[] = [
  {
    id: 'galaxy-s24-compact',
    deviceName: 'Samsung Galaxy S24 (Compact Android)',
    os: 'Android',
    width: 360,
    height: 800,
    deviceScaleFactor: 3,
    mobile: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    personaName: 'Lucas — Impatient Dev Skimmer',
    personaProfile: 'PT-BR · Light · Scrolls fast, tests Trending & cancels slow loading',
    language: 'pt-BR',
    theme: 'light',
    journey: 'impatient-skimmer',
  },
  {
    id: 'iphone-se-3',
    deviceName: 'iPhone SE (3rd Gen · Small iOS)',
    os: 'iOS',
    width: 375,
    height: 667,
    deviceScaleFactor: 2,
    mobile: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
    personaName: 'Sofia — Commuter One-Hand Reader',
    personaProfile: 'EN · Light · Tight screen height, switches to Grid, opens Book & Reader',
    language: 'en',
    theme: 'light',
    journey: 'commuter-reader',
  },
  {
    id: 'iphone-15-pro',
    deviceName: 'iPhone 15 Pro (Flagship iOS)',
    os: 'iOS',
    width: 393,
    height: 852,
    deviceScaleFactor: 3,
    mobile: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    personaName: 'Mateus — Night Owl Tech Lead',
    personaProfile: 'EN · Dark · Filters Trending & explores Collections / Roadmaps',
    language: 'en',
    theme: 'dark',
    journey: 'night-owl-lead',
  },
  {
    id: 'pixel-8',
    deviceName: 'Google Pixel 8 (Flagship Android)',
    os: 'Android',
    width: 412,
    height: 915,
    deviceScaleFactor: 2.625,
    mobile: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    personaName: 'Carla — URL Power-User',
    personaProfile: 'PT-BR · Dark · Tests Command Bar modes, opens spine book & TOC',
    language: 'pt-BR',
    theme: 'dark',
    journey: 'url-power-user',
  },
  {
    id: 'iphone-16-pro-max',
    deviceName: 'iPhone 16 Pro Max (Large iOS)',
    os: 'iOS',
    width: 430,
    height: 932,
    deviceScaleFactor: 3,
    mobile: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
    personaName: 'André — Design & A11y Perfectionist',
    personaProfile: 'EN · Light · Inspects overflow menu, typography hierarchy, and footer',
    language: 'en',
    theme: 'light',
    journey: 'a11y-perfectionist',
  },
  {
    id: 'desktop-1440',
    deviceName: 'Desktop Editorial Baseline (1440×900)',
    os: 'Desktop',
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    personaName: 'Design System Baseline',
    personaProfile: 'EN · Light · Full-width Shelf-First Home & Trending 2×3 Grid',
    language: 'en',
    theme: 'light',
    journey: 'desktop-audit',
  },
];

function findChromeBinary(): string {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter((p): p is string => Boolean(p));

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error('No Chrome/Edge binary found. Set CHROME_PATH to run layout evals.');
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        const port = addr.port;
        server.close(() => resolve(port));
      } else {
        server.close(() => reject(new Error('Could not allocate free port')));
      }
    });
    server.on('error', reject);
  });
}

async function waitForHttp(url: string, timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait for server startup
    }
    await delay(250);
  }
  throw new Error(`Timed out waiting for 200 OK from ${url}`);
}

class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  public consoleErrors: string[] = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        result?: unknown;
        error?: { message?: string };
        method?: string;
        params?: Record<string, unknown>;
      };
      if (typeof msg.id === 'number') {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(msg.error.message || 'CDP error'));
          } else {
            entry.resolve(msg.result);
          }
        }
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const desc = JSON.stringify(msg.params?.exceptionDetails ?? '').slice(0, 220);
        this.consoleErrors.push(`Exception: ${desc}`);
      }
    });
  }

  static async connect(wsUrl: string): Promise<CdpClient> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener('open', () => resolve(), { once: true });
      ws.addEventListener('error', () => reject(new Error('CDP WebSocket failed')), { once: true });
    });
    return new CdpClient(ws);
  }

  async send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (v) => resolve(v as T),
        reject,
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const res = await this.send<{
      result?: { value?: T; description?: string };
      exceptionDetails?: { text?: string };
    }>('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Runtime evaluation error');
    }
    return res.result?.value as T;
  }

  async screenshot(filePath: string): Promise<void> {
    const res = await this.send<{ data: string }>('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
    });
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // Ignore close errors
    }
  }
}

async function collectScreenMetrics(
  cdp: CdpClient,
  screenLabel: string,
  screenshotFile?: string
): Promise<ScreenAuditMetrics> {
  if (screenshotFile) {
    await cdp.screenshot(screenshotFile);
  }

  return cdp.evaluate<ScreenAuditMetrics>(`(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const docEl = document.documentElement;
    const scrollWidth = Math.max(docEl.scrollWidth, document.body.scrollWidth);
    const clientWidth = docEl.clientWidth;
    const horizontalOverflowPx = Math.max(0, Math.round(scrollWidth - clientWidth));
    const scrollHeight = Math.max(docEl.scrollHeight, document.body.scrollHeight);

    const visibleRect = (el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return r;
    };

    const interactiveEls = Array.from(document.querySelectorAll('button, a[href], input, select, textarea'));
    const crampedTapTargets = [];
    const rects = [];
    let unstyledNativeControls = 0;

    for (const el of interactiveEls) {
      const r = visibleRect(el);
      if (!r) continue;
      rects.push(r);
      const cls = (el.getAttribute('class') || '').trim();
      if (!cls && el.tagName !== 'A') {
        unstyledNativeControls += 1;
      }
      // Mobile ergonomic threshold: height < 32px or width < 32px on visible buttons
      if ((r.height < 32 || r.width < 32) && el.tagName === 'BUTTON') {
        const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 40);
        crampedTapTargets.push({ label: label || '(unlabeled)', width: Math.round(r.width), height: Math.round(r.height) });
      }
    }

    // Check pairwise button overlap within viewport
    let overlappingButtonsCount = 0;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 4 && oy > 4) {
          overlappingButtonsCount += 1;
        }
      }
    }

    // Tiny text check (< 10.5px outside miniature SVG/book spine metadata)
    const tinyTextNodes = [];
    const textEls = Array.from(document.querySelectorAll('p, span, a, button, h1, h2, h3, li'));
    for (const el of textEls) {
      if (el.closest('.cb-spine-item') || el.closest('.cb-unified-cover-face')) continue;
      const r = visibleRect(el);
      if (!r) continue;
      const txt = (el.textContent || '').replace(/\\s+/g, ' ').trim();
      if (!txt || el.children.length > 0) continue;
      const fs = parseFloat(window.getComputedStyle(el).fontSize || '14');
      if (fs < 10.5) {
        tinyTextNodes.push({ text: txt.slice(0, 36), fontSize: Number(fs.toFixed(1)) });
      }
    }

    // Raw markdown / base64 leak check
    const bodyText = document.body.innerText || '';
    const rawMarkdownLeaks = [];
    const badgeMatches = bodyText.match(/!\\[[^\\]]*\\]\\([^\\s)]+/g) || [];
    for (const m of badgeMatches) rawMarkdownLeaks.push(m.slice(0, 60));
    if (/data:image\\/[a-z0-9.+-]+;base64,/i.test(bodyText)) {
      rawMarkdownLeaks.push('data:image/*;base64 leak');
    }

    const bodyStyle = window.getComputedStyle(document.body);
    const shelfEl = document.querySelector('.cb-spine-shelf-wrap, .cb-book-grid');
    const shelfRect = shelfEl ? shelfEl.getBoundingClientRect() : null;
    const aboveTheFoldShelfVisible = Boolean(shelfRect && shelfRect.top < vh * 1.05);

    const loadedFonts = Array.from(document.fonts || [])
      .filter((f) => f.status === 'loaded')
      .map((f) => f.family.replace(/['"]/g, ''));

    return {
      screenLabel: ${JSON.stringify(screenLabel)},
      url: window.location.pathname,
      viewport: { width: vw, height: vh },
      scrollWidth: Math.round(scrollWidth),
      clientWidth: Math.round(clientWidth),
      horizontalOverflowPx,
      scrollHeight: Math.round(scrollHeight),
      interactiveCount: rects.length,
      crampedTapTargets: crampedTapTargets.slice(0, 8),
      tinyTextNodes: tinyTextNodes.slice(0, 8),
      overlappingButtonsCount,
      rawMarkdownLeaks,
      unstyledNativeControls,
      loadedFonts: Array.from(new Set(loadedFonts)),
      bodyBg: bodyStyle.backgroundColor,
      bodyColor: bodyStyle.color,
      aboveTheFoldShelfVisible,
      screenshotFile: ${JSON.stringify(screenshotFile ?? null)} || undefined,
    };
  })()`);
}

async function runPersonaJourney(
  cdp: CdpClient,
  baseUrl: string,
  spec: DevicePersonaSpec,
  screenshotsDir?: string
): Promise<PersonaSmokeResult> {
  const stepsCompleted: string[] = [];
  const failures: string[] = [];
  const screens: ScreenAuditMetrics[] = [];
  cdp.consoleErrors = [];

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: spec.width,
    height: spec.height,
    deviceScaleFactor: spec.deviceScaleFactor,
    mobile: spec.mobile,
  });
  await cdp.send('Emulation.setUserAgentOverride', { userAgent: spec.userAgent });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: spec.mobile });

  // Navigate to Home and set persona's preferred theme + reading language
  await cdp.send('Page.navigate', { url: baseUrl });
  await delay(1400);

  await cdp.evaluate(`(() => {
    window.localStorage.setItem('codebooks:theme', ${JSON.stringify(spec.theme)});
    window.localStorage.setItem('storybook:reading-language:v1', ${JSON.stringify(spec.language)});
    document.documentElement.setAttribute('data-theme', ${JSON.stringify(spec.theme)});
  })()`);
  await cdp.send('Page.reload', { ignoreCache: false });
  await delay(1600);

  // Ensure document theme matches persona even if app defaults to dark
  await cdp.evaluate(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(spec.theme)})`);
  await delay(300);

  const shot = (name: string) =>
    screenshotsDir ? path.join(screenshotsDir, `${spec.id}__${name}.png`) : undefined;

  const homeRendered = await cdp.evaluate<boolean>(`Boolean(document.querySelector('.cb-home-screen'))`);
  if (!homeRendered) {
    failures.push('Home screen (.cb-home-screen) did not render (blank page or 404)');
  }

  const homeMetrics = await collectScreenMetrics(cdp, 'Home (Above the Fold)', shot('01-home'));
  screens.push(homeMetrics);
  stepsCompleted.push(`Loaded Home (${spec.theme}, ${spec.language})`);

  if (homeMetrics.horizontalOverflowPx > 2) {
    failures.push(`Home horizontal overflow: ${homeMetrics.horizontalOverflowPx}px`);
  }
  if (homeMetrics.rawMarkdownLeaks.length > 0) {
    failures.push(`Raw Markdown leak on Home: ${homeMetrics.rawMarkdownLeaks.join(', ')}`);
  }

  // Persona-specific interactions
  if (spec.journey === 'impatient-skimmer') {
    // Scroll to Trending Discovery Cards
    await cdp.evaluate(`(() => {
      const el = document.querySelector('.cb-trending-section');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    })()`);
    await delay(400);
    screens.push(await collectScreenMetrics(cdp, 'Home — Trending Discovery Cards', shot('02-trending')));
    stepsCompleted.push('Scrolled to Trending Discovery Cards');

    // Hold /api/books/analyze briefly via fetch wrapper so we can audit the live Zero-Blur Progressive Stage even offline
    await cdp.evaluate(`(() => {
      const origFetch = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const u = String(input);
        if (u.includes('/api/books/analyze')) {
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
        return origFetch(input, init);
      };
    })()`);

    // Click an on-demand Trending card to verify Zero-Blur Progressive Loading Stage + Cancel
    const clickedOnDemand = await cdp.evaluate<boolean>(`(() => {
      const card = document.querySelector('.cb-trending-card:not(.is-published)');
      if (!card) return false;
      card.click();
      return true;
    })()`);
    if (clickedOnDemand) {
      await delay(550);
      const loadingState = await cdp.evaluate<{
        exists: boolean;
        hasBlur: boolean;
        scrollLocked: boolean;
      }>(`(() => {
        const el = document.querySelector('.cb-building-screen');
        if (!el) return { exists: false, hasBlur: false, scrollLocked: false };
        const st = window.getComputedStyle(el);
        return {
          exists: true,
          hasBlur: (st.backdropFilter || '').includes('blur'),
          scrollLocked: document.body.style.overflow === 'hidden',
        };
      })()`);
      const loadMetrics = await collectScreenMetrics(
        cdp,
        'Zero-Blur Progressive Loading Stage',
        shot('03-loading-stage')
      );
      loadMetrics.zeroBlurLoadingVerified = loadingState.exists && !loadingState.hasBlur;
      loadMetrics.scrollLockedDuringLoading = loadingState.scrollLocked;
      screens.push(loadMetrics);

      if (!loadingState.exists) {
        failures.push('Progressive loading screen did not mount on Trending click');
      } else {
        if (loadingState.hasBlur) failures.push('Loading screen unexpectedly applied backdrop blur');
        if (!loadingState.scrollLocked) failures.push('Background body scroll was not locked during loading');
        stepsCompleted.push('Verified Zero-Blur Progressive Loading Stage + Scroll Lock');
      }

      // Impatient user cancels via Back to Library
      await cdp.evaluate(`document.querySelector('.cb-building-back-btn')?.click()`);
      await delay(300);
      const stillLoading = await cdp.evaluate<boolean>(`Boolean(document.querySelector('.cb-building-screen'))`);
      if (stillLoading) {
        failures.push('Back to Library button failed to cancel loading stage');
      } else {
        stepsCompleted.push('Cancelled generation cleanly via ← Voltar à Estante');
      }
    }
  } else if (spec.journey === 'commuter-reader') {
    // Switch Shelf to Grid, open first book, open Reader
    await cdp.evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('.cb-shelf-view-toggle button'));
      const gridBtn = btns.find((b) => /grid|grade/i.test(b.textContent || ''));
      if (gridBtn) gridBtn.click();
    })()`);
    await delay(350);
    screens.push(await collectScreenMetrics(cdp, 'Home — Grid View', shot('02-grid')));
    stepsCompleted.push('Switched Bookshelf to Grid view');

    const openedBook = await cdp.evaluate<boolean>(`(() => {
      const card = document.querySelector('.cb-book-card');
      if (!card) return false;
      card.click();
      return true;
    })()`);
    if (openedBook) {
      await delay(1400);
      screens.push(await collectScreenMetrics(cdp, 'Book Details & Colophon', shot('03-book-cover')));
      stepsCompleted.push('Opened Book Details & Colophon');

      const openedReader = await cdp.evaluate<boolean>(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) => /open book|abrir livro/i.test(b.textContent || ''));
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      if (openedReader) {
        await delay(900);
        screens.push(await collectScreenMetrics(cdp, 'Mobile Book Reader', shot('04-reader')));
        stepsCompleted.push('Opened Mobile Book Reader');
      }
    }
  } else if (spec.journey === 'night-owl-lead') {
    // Navigate to Collections
    await cdp.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('.cb-topbar-switch-btn')).find((b) => /collections|coleções/i.test(b.textContent || ''));
      if (btn) btn.click();
    })()`);
    await delay(900);
    screens.push(await collectScreenMetrics(cdp, 'Collections & Career Roadmaps', shot('02-collections')));
    stepsCompleted.push('Navigated to Collections & Roadmaps in Dark Mode');
  } else if (spec.journey === 'url-power-user') {
    // Switch Command Bar to @Profile and back to Repo URL, then click active spine cover
    await cdp.evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('.cb-mode-btn'));
      if (btns[1]) btns[1].click();
    })()`);
    await delay(250);
    await cdp.evaluate(`(() => {
      const cover = document.querySelector('.cb-spine-cover-btn');
      if (cover) cover.click();
    })()`);
    await delay(1400);
    screens.push(await collectScreenMetrics(cdp, 'Book Cover (PT-BR Dark)', shot('02-book-cover-pt')));
    stepsCompleted.push('Tested Command Bar mode toggle and opened Book Cover in PT-BR Dark');
  } else if (spec.journey === 'a11y-perfectionist') {
    // Open Site Overflow Menu and inspect Footer
    await cdp.evaluate(`(() => {
      const btn = document.querySelector('.cb-overflow-trigger, button[aria-haspopup="menu"]');
      if (btn) btn.click();
    })()`);
    await delay(300);
    screens.push(await collectScreenMetrics(cdp, 'Home — Overflow Menu Open', shot('02-menu')));
    await cdp.evaluate(`(() => {
      window.scrollTo(0, document.body.scrollHeight);
    })()`);
    await delay(350);
    screens.push(await collectScreenMetrics(cdp, 'Home — Footer', shot('03-footer')));
    stepsCompleted.push('Inspected Overflow Menu and Footer on Large iPhone');
  } else if (spec.journey === 'desktop-audit') {
    await cdp.evaluate(`(() => {
      const el = document.querySelector('.cb-trending-section');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    })()`);
    await delay(350);
    screens.push(await collectScreenMetrics(cdp, 'Desktop — Trending 2×3 Grid', shot('02-trending-desktop')));
    stepsCompleted.push('Audited Desktop 1440×900 Home & Trending 2×3 Grid');
  }

  for (const s of screens) {
    if (s.horizontalOverflowPx > 2 && !failures.some((f) => f.includes(s.screenLabel))) {
      failures.push(`${s.screenLabel}: horizontal overflow of ${s.horizontalOverflowPx}px`);
    }
    if (s.rawMarkdownLeaks.length > 0) {
      failures.push(`${s.screenLabel}: raw Markdown leak (${s.rawMarkdownLeaks.join(', ')})`);
    }
  }

  return {
    spec,
    passed: failures.length === 0 && cdp.consoleErrors.length === 0,
    stepsCompleted,
    failures,
    consoleErrors: [...cdp.consoleErrors],
    screens,
  };
}

export function computeLayoutDesignEvalScore(results: PersonaSmokeResult[]): {
  overallScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  pillars: PillarScore[];
} {
  const allScreens = results.flatMap((r) =>
    r.screens.map((s) => ({ device: r.spec.deviceName, mobile: r.spec.mobile, screen: s }))
  );

  // Pillar 1: Viewport Integrity & Zero Horizontal Overflow (20 pts)
  const overflowScreens = allScreens.filter((x) => x.screen.horizontalOverflowPx > 2);
  const p1Score = Math.max(0, 20 - overflowScreens.length * 5);
  const p1Findings =
    overflowScreens.length === 0
      ? ['Zero horizontal overflow across all tested mobile & desktop screens.']
      : overflowScreens.map(
          (x) => `${x.device} · ${x.screen.screenLabel}: +${x.screen.horizontalOverflowPx}px overflow`
        );

  // Pillar 2: Mobile Touch Ergonomics & Tap Targets (15 pts)
  const mobileScreens = allScreens.filter((x) => x.mobile);
  const totalCramped = mobileScreens.reduce((acc, x) => acc + x.screen.crampedTapTargets.length, 0);
  const p2Score = Math.max(0, 15 - Math.min(15, Math.ceil(totalCramped * 1.2)));
  const p2Findings =
    totalCramped === 0
      ? ['All visible mobile buttons meet >= 32px ergonomic touch size.']
      : mobileScreens
          .filter((x) => x.screen.crampedTapTargets.length > 0)
          .slice(0, 5)
          .map(
            (x) =>
              `${x.device} · ${x.screen.screenLabel}: ${x.screen.crampedTapTargets.length} cramped buttons (e.g. ${x.screen.crampedTapTargets
                .slice(0, 2)
                .map((t) => `"${t.label}" ${t.width}×${t.height}px`)
                .join(', ')})`
          );

  // Pillar 3: Typography & 2-Pattern System Compliance (15 pts)
  const totalTiny = allScreens.reduce((acc, x) => acc + x.screen.tinyTextNodes.length, 0);
  const p3Score = Math.max(0, 15 - Math.min(10, totalTiny));
  const p3Findings =
    totalTiny === 0
      ? ['All UI text nodes meet >= 10.5px readability floor across mobile & desktop.']
      : allScreens
          .filter((x) => x.screen.tinyTextNodes.length > 0)
          .slice(0, 4)
          .map(
            (x) =>
              `${x.device} · ${x.screen.screenLabel}: ${x.screen.tinyTextNodes.length} tiny text nodes (${x.screen.tinyTextNodes[0]?.fontSize}px)`
          );

  // Pillar 4: Text Integrity & Zero Raw Markdown Leaks (15 pts)
  const leakScreens = allScreens.filter((x) => x.screen.rawMarkdownLeaks.length > 0);
  const p4Score = Math.max(0, 15 - leakScreens.length * 8);
  const p4Findings =
    leakScreens.length === 0
      ? ['Zero raw Markdown image badges or base64 URI leaks across all screens.']
      : leakScreens.map((x) => `${x.device} · ${x.screen.screenLabel}: ${x.screen.rawMarkdownLeaks.join(', ')}`);

  // Pillar 5: Above-the-Fold Rhythm & Zero Overlapping Controls (15 pts)
  const homeScreens = allScreens.filter((x) => x.screen.screenLabel.startsWith('Home (Above'));
  const shelfVisibleCount = homeScreens.filter((x) => x.screen.aboveTheFoldShelfVisible).length;
  const totalOverlaps = allScreens.reduce((acc, x) => acc + x.screen.overlappingButtonsCount, 0);
  const p5Score = Math.max(
    0,
    15 - (homeScreens.length - shelfVisibleCount) * 3 - Math.min(8, totalOverlaps)
  );
  const p5Findings = [
    `Bookshelf visible near fold on ${shelfVisibleCount}/${homeScreens.length} viewports.`,
    totalOverlaps === 0
      ? 'Zero overlapping interactive controls detected.'
      : `${totalOverlaps} overlapping interactive bounding boxes detected.`,
  ];

  // Pillar 6: Loading UX & Scroll Lock Discipline (10 pts)
  const loadingScreen = allScreens.find((x) => x.screen.zeroBlurLoadingVerified !== undefined);
  let p6Score = 10;
  const p6Findings: string[] = [];
  if (!loadingScreen) {
    p6Score = 6;
    p6Findings.push('Progressive loading screen was not triggered during run.');
  } else {
    if (!loadingScreen.screen.zeroBlurLoadingVerified) {
      p6Score -= 5;
      p6Findings.push('Loading stage failed zero-blur check.');
    } else {
      p6Findings.push('Zero-blur Progressive Book Stage verified on mobile.');
    }
    if (!loadingScreen.screen.scrollLockedDuringLoading) {
      p6Score -= 5;
      p6Findings.push('Background scroll was not locked while loading.');
    } else {
      p6Findings.push('Background body scroll lock verified during book compilation.');
    }
  }

  // Pillar 7: Design System Primitives & Zero Runtime Console Errors (10 pts)
  const totalUnstyled = allScreens.reduce((acc, x) => acc + x.screen.unstyledNativeControls, 0);
  const totalConsoleErrors = results.reduce((acc, r) => acc + r.consoleErrors.length, 0);
  const p7Score = Math.max(0, 10 - Math.min(5, totalUnstyled) - Math.min(5, totalConsoleErrors * 3));
  const p7Findings = [
    totalUnstyled === 0
      ? 'Zero unstyled native controls found.'
      : `${totalUnstyled} native controls missing canonical .ds-*/.cb-* class names.`,
    totalConsoleErrors === 0
      ? 'Zero uncaught browser runtime exceptions across all 5 personas.'
      : `${totalConsoleErrors} uncaught runtime exceptions logged.`,
  ];

  const pillars: PillarScore[] = [
    { id: 'P1', name: 'Viewport Integrity (Zero Horizontal Overflow)', score: p1Score, maxScore: 20, findings: p1Findings },
    { id: 'P2', name: 'Mobile Touch Ergonomics (Tap Targets)', score: p2Score, maxScore: 15, findings: p2Findings },
    { id: 'P3', name: 'Typography & Readability Floor', score: p3Score, maxScore: 15, findings: p3Findings },
    { id: 'P4', name: 'Text Integrity (Zero Markdown/Badge Leaks)', score: p4Score, maxScore: 15, findings: p4Findings },
    { id: 'P5', name: 'Above-the-Fold Rhythm & Non-Overlapping Controls', score: p5Score, maxScore: 15, findings: p5Findings },
    { id: 'P6', name: 'Zero-Blur Progressive Loading & Scroll Lock', score: p6Score, maxScore: 10, findings: p6Findings },
    { id: 'P7', name: 'Design System Primitives & Runtime Hygiene', score: p7Score, maxScore: 10, findings: p7Findings },
  ];

  const overallScore = pillars.reduce((sum, p) => sum + p.score, 0);
  const grade: 'A' | 'B' | 'C' | 'D' | 'F' =
    overallScore >= 90 ? 'A' : overallScore >= 80 ? 'B' : overallScore >= 70 ? 'C' : overallScore >= 60 ? 'D' : 'F';

  return { overallScore, grade, pillars };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const screenshotsIdx = args.indexOf('--screenshots-dir');
  const jsonIdx = args.indexOf('--json-out');
  const screenshotsDir = screenshotsIdx >= 0 ? args[screenshotsIdx + 1] : undefined;
  const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : undefined;

  const chromeBin = findChromeBinary();
  const apiPort = await getFreePort();
  const cdpPort = await getFreePort();
  const userDataDir = path.join(os.tmpdir(), `codebooks-chrome-eval-${process.pid}`);
  fs.rmSync(userDataDir, { recursive: true, force: true });

  const children: ChildProcess[] = [];
  const cleanup = () => {
    for (const child of children) {
      try {
        child.kill();
      } catch {
        // Ignore
      }
    }
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore
    }
  };

  try {
    const tsxBin = path.join(
      process.cwd(),
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'tsx.cmd' : 'tsx'
    );

    // 1. Start local Hono server in production mode (serves both /api/* and dist/)
    const apiProc = spawn(tsxBin, ['server/index.ts'], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: 'production', PORT: String(apiPort) },
      shell: process.platform === 'win32',
      stdio: 'ignore',
    });
    children.push(apiProc);

    // 2. Launch headless Chrome with CDP
    const chromeProc = spawn(
      chromeBin,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: 'ignore' }
    );
    children.push(chromeProc);

    await waitForHttp(`http://127.0.0.1:${apiPort}/api/books`);
    await waitForHttp(`http://127.0.0.1:${apiPort}/`);
    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/list`);

    const targetsRes = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
    const targets = (await targetsRes.json()) as Array<{ type: string; webSocketDebuggerUrl: string }>;
    const pageTarget = targets.find((t) => t.type === 'page');
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error('Could not find Chrome CDP page target');
    }

    const cdp = await CdpClient.connect(pageTarget.webSocketDebuggerUrl);
    const baseUrl = `http://127.0.0.1:${apiPort}`;
    const personaResults: PersonaSmokeResult[] = [];

    for (const spec of DEVICE_PERSONAS) {
      const result = await runPersonaJourney(cdp, baseUrl, spec, screenshotsDir);
      personaResults.push(result);
    }
    cdp.close();

    const { overallScore, grade, pillars } = computeLayoutDesignEvalScore(personaResults);
    const report: LayoutDesignEvalReport = {
      generatedAt: new Date().toISOString(),
      overallScore,
      grade,
      pillars,
      personaResults,
    };

    if (jsonOut) {
      fs.mkdirSync(path.dirname(jsonOut), { recursive: true });
      fs.writeFileSync(jsonOut, JSON.stringify(report, null, 2), 'utf8');
    }

    console.log(`\n=== Codebooks Layout & Design System Eval ===`);
    console.log(`Overall Score: ${overallScore}/100 (Grade ${grade})\n`);
    for (const p of pillars) {
      console.log(`[${p.id}] ${p.name}: ${p.score}/${p.maxScore}`);
      for (const f of p.findings) {
        console.log(`     - ${f}`);
      }
    }
    console.log(`\n=== 5-Device Mobile Smoke Test + Desktop Baseline ===`);
    for (const r of personaResults) {
      const status = r.passed ? 'PASS' : 'WARN';
      console.log(`- [${status}] ${r.spec.deviceName} (${r.spec.width}x${r.spec.height}) · ${r.spec.personaName}`);
      for (const step of r.stepsCompleted) {
        console.log(`    ✓ ${step}`);
      }
      for (const fail of r.failures) {
        console.log(`    ✗ ${fail}`);
      }
    }
  } finally {
    cleanup();
  }
}

main().catch((err) => {
  console.error('[evalLayout] Fatal:', err);
  process.exit(1);
});
