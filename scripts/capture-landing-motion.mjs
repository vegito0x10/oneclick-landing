import fs from 'node:fs/promises';
import path from 'node:path';

import { chromium } from '@playwright/test';

const baseUrl = process.env.LANDING_BASE_URL ?? 'http://localhost:3001';
const runSlug = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const outputDirectory = path.join('test-results', `landing-motion-${runSlug}`);

const waitForSelector = async (page, selector) => {
   await page.waitForSelector(selector, { timeout: 15_000 });
};

const scrollToProgress = async (page, progress) => {
   const y = await page.evaluate((progressValue) => {
      const hero = document.querySelector('#hero');
      const terminal = document.querySelector('#terminal');
      if (!(hero instanceof HTMLElement) || !(terminal instanceof HTMLElement)) {
         return 0;
      }
      const start = hero.offsetTop;
      const end = terminal.offsetTop + terminal.offsetHeight;
      const clamped = Math.max(0, Math.min(1, progressValue));
      return start + (end - start) * clamped;
   }, progress);
   await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
   await page.waitForTimeout(1200);
};

const captureStage = async (page, stage) => {
   if (typeof stage.progress === 'number') {
      await scrollToProgress(page, stage.progress);
   } else {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(1200);
   }

   let previous = 0;
   for (let index = 0; index < stage.framesMs.length; index += 1) {
      const targetMs = stage.framesMs[index] ?? 0;
      const waitMs = Math.max(0, targetMs - previous);
      previous = targetMs;
      if (waitMs > 0) {
         await page.waitForTimeout(waitMs);
      }
      const frameLabel = String(index + 1).padStart(2, '0');
      const filename = `${stage.prefix}-${stage.name}-frame-${frameLabel}.png`;
      await page.screenshot({ path: path.join(outputDirectory, filename), fullPage: false });
   }
};

const main = async () => {
   await fs.mkdir(outputDirectory, { recursive: true });

   const browser = await chromium.launch();
   const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

   await page.goto(baseUrl, { waitUntil: 'networkidle' });
   await waitForSelector(page, '#hero');
   await waitForSelector(page, 'canvas');
   await page.waitForTimeout(1200);

   const stages = [
      { prefix: '01', name: 'hero', framesMs: [0, 300, 600] },
      { prefix: '02', name: 'products', progress: 0.4, framesMs: [0, 300, 600] },
      { prefix: '03', name: 'chase-left', progress: 0.71, framesMs: [0, 300, 600] },
      { prefix: '04', name: 'return', progress: 0.89, framesMs: [0, 300, 600] },
      { prefix: '05', name: 'terminal', progress: 0.96, framesMs: [0, 300, 600] },
   ];

   for (const stage of stages) {
      await captureStage(page, stage);
   }

   await browser.close();
   console.log(`Landing motion frames saved to ${outputDirectory}`);
};

try {
   await main();
} catch (error) {
   console.error(error);
   throw error;
}
