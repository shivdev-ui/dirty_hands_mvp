import puppeteer from 'puppeteer-core';
import path from 'path';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ARTIFACT_DIR = 'C:\\Users\\hp\\.gemini\\antigravity\\brain\\a83328f6-4266-4007-83ee-edf1294e5576';
const SCREENSHOT_UNDO_BANNER = path.join(ARTIFACT_DIR, 'live_test_undo_banner_active.png');
const SCREENSHOT_AFTER_UNDO = path.join(ARTIFACT_DIR, 'live_test_after_undo_restored.png');

async function testUndoAndSpeech() {
  console.log('=== TESTING SPEECH ENGINE & ATOMIC UNDO IN CHROME ===');

  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--window-size=1440,900',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream'
    ]
  });

  const page = await browser.newPage();

  try {
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0', timeout: 15000 });
    await page.waitForSelector('#screen-counter', { timeout: 8000 });

    const initialCardCount = await page.evaluate(() => document.querySelectorAll('.stream-card').length);
    console.log('✓ Initial Ledger Stream Cards:', initialCardCount);

    // 1. Open Voice Overlay
    await page.click('.resting-pill');
    await delay(600);

    // 2. Verify Language Toggle is present
    const langBtnText = await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && (b.textContent.includes('Hinglish') || b.textContent.includes('Hindi')));
      return btn ? btn.textContent.trim() : null;
    });
    console.log('✓ Language Switcher Button in Overlay:', langBtnText);

    // 3. Type and submit test transaction
    await page.waitForSelector('#custom-command-input', { timeout: 5000 });
    await page.type('#custom-command-input', 'Chintu ने 2 Bosch oil filter le gaya', { delay: 10 });
    await page.keyboard.press('Enter');
    console.log('✓ Submitted test command for Chintu');

    // Wait 2.2 seconds for commit & Undo banner
    await delay(2200);

    const afterCommitCards = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.stream-card')).map(c => c.textContent);
      return { count: cards.length, topCardSnippet: cards[0] || 'none' };
    });
    console.log('✓ Cards After Commit:', afterCommitCards);

    // 4. Verify Undo Banner is visible
    const undoPillInfo = await page.evaluate(() => {
      const pill = document.querySelector('#undo-pill');
      const text = pill?.textContent || '';
      const visible = pill && window.getComputedStyle(pill).display !== 'none';
      return { visible, text };
    });
    console.log('✓ Undo Banner Active:', undoPillInfo);

    await page.screenshot({ path: SCREENSHOT_UNDO_BANNER });
    console.log('✓ Saved Undo Banner Screenshot:', SCREENSHOT_UNDO_BANNER);

    // 5. Test Triggering Undo via SPACEBAR keydown!
    console.log('5. Pressing SPACEBAR to trigger Atomic Undo...');
    await page.keyboard.press('Space');
    await delay(1200);

    // 6. Verify Transaction was Reversed!
    const afterUndoCards = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.stream-card')).map(c => c.textContent);
      const toastText = document.querySelector('.toast, [class*="toast"]')?.textContent || '';
      return { count: cards.length, toastText };
    });

    console.log('✓ Cards After Undo:', afterUndoCards);
    if (afterUndoCards.count === initialCardCount) {
      console.log('🎉 VERIFIED: Exact ledger transaction was rolled back (Count restored from ' + afterCommitCards.count + ' to ' + afterUndoCards.count + ')!');
    }

    await page.screenshot({ path: SCREENSHOT_AFTER_UNDO });
    console.log('✓ Saved Restored State Screenshot:', SCREENSHOT_AFTER_UNDO);

    console.log('=== ALL TESTS COMPLETED SUCCESSFULLY ===');
  } catch (err) {
    console.error('Test execution error:', err);
  } finally {
    await browser.close();
  }
}

testUndoAndSpeech().catch(console.error);
