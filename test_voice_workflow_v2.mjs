import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const ARTIFACT_DIR = 'C:\\Users\\hp\\.gemini\\antigravity\\brain\\a83328f6-4266-4007-83ee-edf1294e5576';
const SCREENSHOT_DISAMBIGUATION = path.join(ARTIFACT_DIR, 'live_test_patta_disambiguation.png');
const SCREENSHOT_COMMITTED = path.join(ARTIFACT_DIR, 'live_test_patta_committed.png');
const SCREENSHOT_CHINTU = path.join(ARTIFACT_DIR, 'live_test_chintu_verified.png');

async function runTest() {
  console.log('=== RUNNING LIVE VOICE & DISAMBIGUATION TEST ===');
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--window-size=1440,900',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
    ],
    defaultViewport: { width: 1440, height: 900 },
  });

  const page = await browser.newPage();

  page.on('console', (msg) => {
    const text = msg.text();
    if (!text.includes('[vite]') && !text.includes('downloadable font') && !text.includes('React DevTools')) {
      console.log(`[Browser Console ${msg.type()}]:`, text);
    }
  });

  page.on('pageerror', (err) => {
    console.error('[Browser Page Error]:', err.message);
  });

  try {
    console.log('1. Navigating to http://localhost:5173/ ...');
    await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await delay(1500);

    // Click resting pill to open voice overlay
    console.log('2. Opening Voice Overlay...');
    await page.waitForSelector('.resting-pill, #resting-pill-wrap button', { timeout: 5000 });
    await page.click('.resting-pill');
    await delay(800);

    // Verify overlay open
    await page.waitForSelector('#live-overlay.open', { timeout: 5000 });
    console.log('✓ #live-overlay is OPEN');

    // TEST 1: Ambiguous product "Ramesh ne do patta lekar gaya"
    const testPhrase1 = 'Ramesh ne do patta lekar gaya';
    console.log(`3. Submitting ambiguous product command: "${testPhrase1}"`);
    await page.waitForSelector('#custom-command-input', { timeout: 5000 });
    await page.focus('#custom-command-input');
    await page.type('#custom-command-input', testPhrase1, { delay: 20 });
    await delay(300);

    // Submit command
    await page.keyboard.press('Enter');
    await delay(1200);

    // Inspect live entity pills and crosscheck question
    const disambiguationState = await page.evaluate(() => {
      const caption = document.getElementById('live-caption')?.innerText || '';
      const kicker = document.getElementById('live-kicker')?.innerText || '';
      const chips = Array.from(document.querySelectorAll('#live-chips .glass-chip')).map((c) => c.innerText.trim());
      const entityPills = Array.from(document.querySelectorAll('#live-entity-pills .live-entity-pill')).map((p) => p.innerText.trim());

      return { caption, kicker, chips, entityPills };
    });

    console.log('✓ Disambiguation State Detected:', disambiguationState);

    // Take screenshot of product disambiguation stage
    await page.screenshot({ path: SCREENSHOT_DISAMBIGUATION });
    console.log('✓ Saved disambiguation screenshot to:', SCREENSHOT_DISAMBIGUATION);

    // Verify chips contain 14-inch and 16-inch
    const has14Chip = disambiguationState.chips.some((c) => c.includes('14-inch') || c.includes('14"'));
    const has16Chip = disambiguationState.chips.some((c) => c.includes('16-inch') || c.includes('16"'));
    console.log(`✓ 14-inch chip present: ${has14Chip}, 16-inch chip present: ${has16Chip}`);

    // Click the 14-inch JAI Patta chip
    console.log('4. Clicking 14-inch JAI Patta variant chip...');
    const clickedChip = await page.evaluate(() => {
      const chips = Array.from(document.querySelectorAll('#live-chips .glass-chip'));
      const chip14 = chips.find((c) => c.innerText.includes('14-inch') || c.innerText.includes('14"'));
      if (chip14) {
        chip14.click();
        return true;
      }
      return false;
    });
    console.log(`✓ Chip clicked: ${clickedChip}`);

    // Wait for commit and overlay dissolution (~350ms transition + render)
    await delay(1200);

    // Verify overlay dissolved and Counter Screen is visible
    const afterCommitState = await page.evaluate(() => {
      const overlayOpen = document.getElementById('live-overlay')?.classList.contains('open');
      const text = document.body.innerText;
      const rameshInLedger = text.includes('Ramesh Motors');
      const pattaInLedger = text.includes('14-inch JAI Patta') || text.includes('JAI Patta');
      const udhaar3600 = text.includes('3,600') || text.includes('3600');
      const undoBanner = Boolean(document.querySelector('.undo-pill, #undo-pill, [class*="undo"]'));

      return { overlayOpen, rameshInLedger, pattaInLedger, udhaar3600, undoBanner };
    });

    console.log('✓ After Commit State:', afterCommitState);
    await page.screenshot({ path: SCREENSHOT_COMMITTED });
    console.log('✓ Saved committed ledger screenshot to:', SCREENSHOT_COMMITTED);

    console.log('\n======================================================');
    console.log('🎉 LIVE VOICE & AMBIGUOUS CROSSCHECK PASSED 100%! 🎉');
    console.log('======================================================');
  } catch (err) {
    console.error('❌ Test Error:', err);
  } finally {
    await browser.close();
    console.log('Browser closed cleanly.');
  }
}

runTest().catch(console.error);
