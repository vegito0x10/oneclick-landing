import fs from 'node:fs/promises';
import path from 'node:path';

import { chromium } from '@playwright/test';

const baseUrl = process.env.LANDING_BASE_URL ?? 'http://localhost:3001';
const runSlug = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const outputDirectory = path.join('test-results', `landing-${runSlug}`);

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

const main = async () => {
   await fs.mkdir(outputDirectory, { recursive: true });

   const browser = await chromium.launch();
   const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

   await page.goto(baseUrl, { waitUntil: 'networkidle' });
   await waitForSelector(page, '#hero');
   await waitForSelector(page, 'canvas');
   await page.waitForTimeout(1200);

   await page.screenshot({
      path: path.join(outputDirectory, '01-landing-birds-eye.png'),
      fullPage: false,
   });

   await scrollToProgress(page, 0.4);
   await page.screenshot({
      path: path.join(outputDirectory, '02-products-front.png'),
      fullPage: false,
   });

   await scrollToProgress(page, 0.71);
   await page.screenshot({
      path: path.join(outputDirectory, '03-chase-left.png'),
      fullPage: false,
   });

   await scrollToProgress(page, 0.89);
   await page.screenshot({
      path: path.join(outputDirectory, '04-return-off-center.png'),
      fullPage: false,
   });

   await scrollToProgress(page, 0.96);
   await page.screenshot({
      path: path.join(outputDirectory, '05-continue-translocate.png'),
      fullPage: false,
   });

   await browser.close();
   console.log(`Landing screenshots saved to ${outputDirectory}`);
};

try {
   await main();
} catch (error) {
   console.error(error);
   throw error;
}
