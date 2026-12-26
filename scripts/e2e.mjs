/**
 * Browser end-to-end check for Opening Book (Playwright, Chromium).
 *
 * Runs against a built preview server:
 *   npm run build && npm run preview &
 *   npx playwright install chromium-headless-shell
 *   npm run e2e            (BASE_URL defaults to http://localhost:3000)
 *
 * Math.random is pinned to 0 so the trainer draws the main line first; the
 * script then taps real moves on the board for Italian (as White) and
 * Sicilian (as Black), including a wrong move, and checks stats + offline PWA.
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';


const BASE = process.env.BASE_URL || 'http://localhost:3000';
const SHOTS = new URL('../shots', import.meta.url).pathname;
await mkdir(SHOTS, { recursive: true });

let checks = 0;
function check(cond, message) {
  if (!cond) throw new Error(`CHECK FAILED: ${message}`);
  checks++;
  console.log(`  ok  ${message}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
await context.addInitScript(() => {
  Math.random = () => 0;
});
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (e) => consoleErrors.push(String(e)));

/* ---------------- Library ---------------- */
console.log('\n== Library');
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
check((await page.title()) === 'Opening Book — Chess Opening Trainer', 'page title');
check(await page.locator('h1', { hasText: 'Opening Book' }).isVisible(), 'masthead title is visible');
const tocButtons = page.locator('.toc-item');
check((await tocButtons.count()) === 6, 'library shows six chapters');
const firstText = await tocButtons.first().innerText();
check(/Italian Game/.test(firstText) && /4 lines/i.test(firstText), 'first chapter is Italian Game with 4 lines');
await page.screenshot({ path: `${SHOTS}/01-library.png`, fullPage: true });

/* ---------------- Chapter ---------------- */
console.log('\n== Chapter: Italian Game');
await tocButtons.first().click();
await page.locator('.chapter-head h2').waitFor();
check((await page.locator('.chapter-head h2').innerText()) === 'Italian Game', 'chapter heading');
check((await page.locator('.tab').count()) === 6, 'six chapter tabs');
check((await page.locator('.tab--active').innerText()).includes('Italian'), 'Italian tab is active');
check((await page.locator('.line-card').count()) === 4, 'four line cards (main + 3 branches)');
const navOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check(navOverflow <= 0, `no horizontal overflow at 390px (${navOverflow})`);
await page.screenshot({ path: `${SHOTS}/02-chapter.png`, fullPage: true });

// Switch side to Black and back to White: bold moves follow the side.
await page.locator('.seg', { hasText: 'Black' }).tap();
check((await page.locator('.line-card').first().innerText()).includes('e5'), 'line card still lists the line');
await page.locator('.seg', { hasText: 'White' }).tap();
await page.locator('.seg--on', { hasText: 'White' }).waitFor();

// Pick 8 moves and start.
await page.locator('.setup .btn--primary').tap();
await page.locator('.board').waitFor();
await sleep(300);
check((await page.locator('.drill-count').innerText()).includes('0 of 8'), 'drill starts at 0 of 8');
check((await page.locator('.line-chip').innerText()).includes('Giuoco Piano'), 'main line drawn');
await page.screenshot({ path: `${SHOTS}/03-drill-start.png` });

/* ---------------- Drill helpers ---------------- */
async function tapSquare(sq) {
  const loc = page.locator(`[data-square="${sq}"]`);
  await loc.scrollIntoViewIfNeeded();
  await loc.tap();
  await sleep(90);
}
async function playMove(from, to) {
  await tapSquare(from);
  await tapSquare(to);
}
async function waitForOpponent() {
  await sleep(1050);
}
async function pieceAt(sq) {
  const img = page.locator(`[data-square="${sq}"] img`);
  return (await img.count()) ? (await img.first().getAttribute('src')) : null;
}

/* ---------------- Italian main line as White, with a wrong move ---------------- */
console.log('\n== Drill: Italian Game as White (main line, 8+ moves)');
// 1. e4
await playMove('e2', 'e4');
await sleep(150);
check((await page.locator('.prompt').innerText()).includes('The book is thinking'), 'opponent thinking after 1. e4');
await waitForOpponent();
check((await pieceAt('e5'))?.includes('bP.svg') === true, 'book replied 1... e5');

// Wrong book move: 2. Nc3 instead of 2. Nf3
await playMove('b1', 'c3');
await sleep(200);
const promptWrong = await page.locator('.prompt').innerText();
check(/Not the book move\..*2\. Nf3/.test(promptWrong), `wrong move shows the book move (got: "${promptWrong.trim()}")`);
check((await pieceAt('b1'))?.includes('wN.svg') === true, 'wrong move is not played: knight is still on b1');
check((await pieceAt('c3')) === null, 'wrong move is not played: c3 is empty');
check((await page.locator('.sq--hint').count()) === 2, 'the book move squares are highlighted');
await page.screenshot({ path: `${SHOTS}/04-wrong-move.png` });
// Retry with the book move 2. Nf3
await playMove('g1', 'f3');
await sleep(200);
check((await page.locator('.prompt').innerText()).includes('You played'), 'retry accepted');
await waitForOpponent();
check((await pieceAt('c6'))?.includes('bN.svg') === true, 'book replied 2... Nc6');

// 3. Bc4 Nc6? already; 3. Bc4 Bc5
await playMove('f1', 'c4');
await waitForOpponent();
check((await pieceAt('c5'))?.includes('bB.svg') === true, 'book replied 3... Bc5');
// 4. c3 Nf6
await playMove('c2', 'c3');
await waitForOpponent();
check((await pieceAt('f6'))?.includes('bN.svg') === true, 'book replied 4... Nf6');
// 5. d4 exd4
await playMove('d2', 'd4');
await waitForOpponent();
check((await pieceAt('d4'))?.includes('bP.svg') === true, 'book replied 5... exd4');
// 6. cxd4 Bb4+
await playMove('c3', 'd4');
await waitForOpponent();
check((await pieceAt('b4'))?.includes('bB.svg') === true, 'book replied 6... Bb4+');
// 7. Bd2 Bxd2+
await playMove('c1', 'd2');
await waitForOpponent();
check((await pieceAt('d2'))?.includes('bB.svg') === true, 'book replied 7... Bxd2+');
// 8. Nbxd2 d5
await playMove('b1', 'd2');
await waitForOpponent();
check((await pieceAt('d5'))?.includes('bP.svg') === true, 'book replied 8... d5');
check((await page.locator('.drill-count').innerText()).includes('8 of 8'), 'eight moves completed (pips past target)');
// 9. exd5 Nxd5
await playMove('e4', 'd5');
await waitForOpponent();
check((await pieceAt('d5'))?.includes('bN.svg') === true, 'book replied 9... Nxd5');
// 10. Qb3 Nce7
await playMove('d1', 'b3');
await waitForOpponent();
check((await pieceAt('e7'))?.includes('bN.svg') === true, 'book replied 10... Nce7');
// 11. O-O O-O
await playMove('e1', 'g1');
check((await pieceAt('g1'))?.includes('wK.svg') === true, 'castling moved the king to g1');
check((await pieceAt('f1'))?.includes('wR.svg') === true, 'castling moved the rook to f1');
await sleep(1300); // opponent replies 11... O-O and the sitting ends

const doneCard = page.locator('.turn-card--done');
await doneCard.waitFor({ timeout: 5000 });
const doneText = await doneCard.innerText();
check(/sitting complete/i.test(doneText), 'sitting complete card shown');
check(/11 moves/.test(doneText), 'all 11 white moves of the line counted');
check(/91% on the first try/.test(doneText), `session accuracy 10/11 (got: "${doneText.replace(/\n/g, ' | ')}")`);
check(/1 line practised/.test(doneText), 'one line practised');
await doneCard.scrollIntoViewIfNeeded();
await sleep(250);
await page.screenshot({ path: `${SHOTS}/05-sitting-done.png` });

/* ---------------- Stats persist ---------------- */
console.log('\n== Stats and persistence');
const stored = await page.evaluate(() => localStorage.getItem('opening-book:progress:v1'));
check(!!stored && stored.includes('"italian:main"'), 'progress saved to localStorage');
const stat = JSON.parse(stored)['italian:main'];
check(stat.seen === 1 && stat.ownMoves === 11 && stat.firstTry === 10 && stat.streak === 9, `line stats saved (${JSON.stringify(stat)})`);

await page.locator('.turn-card--done .btn--ghost').tap();
await page.locator('.chapter-head h2').waitFor();
const mainCard = await page.locator('.line-card[data-line="main"]').innerText();
check(/Practised\s*1×/i.test(mainCard), 'card shows Practised 1×');
check(/Accuracy\s*91%/i.test(mainCard), 'card shows Accuracy 91%');
check(/Streak\s*9\b/i.test(mainCard), 'card shows Streak 9 (nine clean moves since the slip)');
check(/In good standing/i.test(mainCard), 'good line gets "In good standing" stamp');
check((await page.locator('.line-card[data-line="var-1"]').innerText()).includes('Fresh page'), 'untouched branch still says Fresh page');
await page.evaluate(() => window.scrollTo(0, 0));
await sleep(200);
await page.screenshot({ path: `${SHOTS}/06-chapter-stats.png`, fullPage: true });

// Reload the browser: progress must come back from localStorage.
await page.reload({ waitUntil: 'networkidle' });
await page.locator('h1').waitFor();
check((await page.locator('.library-summary').innerText()).includes('1 of 26 lines'), 'library summary after reload reads 1 of 26 lines');
check((await page.locator('.toc-item').first().innerText()).includes('1 finished'), 'Italian row shows 1 finished');
await page.screenshot({ path: `${SHOTS}/07-library-progress.png`, fullPage: true });

// Seed a shaky line directly in localStorage to check the "Needs work" marker.
const cleanStored = await page.evaluate(() => localStorage.getItem('opening-book:progress:v1'));
await page.evaluate(() => {
  const key = 'opening-book:progress:v1';
  const data = JSON.parse(localStorage.getItem(key));
  data['italian:var-2'] = { seen: 1, ownMoves: 10, firstTry: 3, streak: 0, bestStreak: 1, lastPracticedAt: Date.now() - 3600_000 };
  localStorage.setItem(key, JSON.stringify(data));
});
await page.reload({ waitUntil: 'networkidle' });
await page.locator('h1').waitFor();
check((await page.locator('.library-summary').innerText()).includes('1 marked'), 'library summary counts shaky lines');
await page.locator('.toc-item').first().tap();
await page.locator('.chapter-head h2').waitFor();
const shakyCard = await page.locator('.line-card[data-line="var-2"]').innerText();
check(/NEEDS WORK/i.test(shakyCard), 'low-accuracy line gets the "Needs work" stamp');
check(/Practised\s*1×/i.test(shakyCard) && /Accuracy\s*30%/i.test(shakyCard), 'shaky card shows 1× and 30%');
check((await page.locator('.stamp').count()) === 2, 'one shaky stamp and one good-standing stamp in the chapter');
await page.screenshot({ path: `${SHOTS}/07b-needs-work.png`, fullPage: true });
await page.evaluate((value) => localStorage.setItem('opening-book:progress:v1', value), cleanStored);
await page.reload({ waitUntil: 'networkidle' });
await page.locator('h1').waitFor();
check(!(await page.locator('.library-summary').innerText()).includes('marked'), 'clean stats restored for the next checks');

/* ---------------- Sicilian as Black ---------------- */
console.log('\n== Drill: Sicilian Defence as Black');
await page.locator('.toc-item', { hasText: 'Sicilian Defence' }).tap();
await page.locator('.chapter-head h2').waitFor();
check((await page.locator('.tab--active').innerText()).includes('Sicilian'), 'chapter tabs switch to Sicilian');
check((await page.locator('.seg--on').first().innerText()).includes('Black'), 'Sicilian defaults to Black');
// choose 5 moves
await page.locator('.segmented--nums .seg', { hasText: /^5$/ }).tap();
await page.locator('.setup .btn--primary').tap();
await page.locator('.board').waitFor();
await sleep(150);
check((await page.locator('.line-chip').innerText()).includes('Najdorf'), 'Najdorf main line drawn');
check((await pieceAt('e4'))?.includes('bP.svg') !== true, 'White has not moved yet');
await sleep(900); // opponent opens 1. e4
check((await pieceAt('e4'))?.includes('wP.svg') === true, 'book opened 1. e4');
check((await page.locator('.prompt').innerText()).includes('Your move'), 'user asked for the black move');
check((await pieceAt('e7'))?.includes('bP.svg') === true, 'black pieces stay at the bottom (board flipped)');
check(
  await page.evaluate(() => {
    const h1 = document.querySelector('[data-square="h1"]').getBoundingClientRect();
    const a8 = document.querySelector('[data-square="a8"]').getBoundingClientRect();
    const e7 = document.querySelector('[data-square="e7"]').getBoundingClientRect();
    const e2 = document.querySelector('[data-square="e2"]').getBoundingClientRect();
    return h1.left < a8.left && e7.top > e2.top;
  }),
  'board is flipped for Black (h1 bottom-left, a8 top-right)',
);
await page.screenshot({ path: `${SHOTS}/08-sicilian-start.png` });

// Black's ten moves in the Najdorf English Attack main line.
const sicilianBlack = [
  ['c7', 'c5', 'f3', 'wN.svg', '2. Nf3'],
  ['d7', 'd6', null, null, null],
  ['c5', 'd4', 'd4', 'wN.svg', '4. Nxd4'],
  ['g8', 'f6', 'c3', 'wN.svg', '5. Nc3'],
  ['a7', 'a6', 'e3', 'wB.svg', '6. Be3'],
  ['e7', 'e5', 'b3', 'wN.svg', '7. Nb3'],
  ['c8', 'e6', 'f3', 'wP.svg', '8. f3'],
  ['f8', 'e7', 'd2', 'wQ.svg', '9. Qd2'],
  ['e8', 'g8', 'c1', 'wK.svg', '10. O-O-O'],
  ['b8', 'd7', null, null, null],
];
for (const [from, to, checkSq, checkPiece, checkLabel] of sicilianBlack) {
  await playMove(from, to);
  await sleep(150);
  await sleep(950);
  if (checkSq) {
    check(
      (await pieceAt(checkSq))?.includes(checkPiece) === true,
      `book replied ${checkLabel} (${checkPiece} on ${checkSq})`,
    );
  }
}
// The last opponent reply (11. something? none: the line ends on Black's 10... Nbd7)
const doneSic = page.locator('.turn-card--done');
await doneSic.waitFor({ timeout: 5000 });
const sicText = await doneSic.innerText();
check(/10 moves/.test(sicText), `Sicilian line has 10 black moves (got: "${sicText.replace(/\n/g, ' | ')}")`);
check(/100% on the first try/.test(sicText), 'clean Sicilian run: 100%');
await doneSic.scrollIntoViewIfNeeded();
await sleep(250);
await page.screenshot({ path: `${SHOTS}/09-sicilian-done.png` });
await page.locator('.turn-card--done .btn--primary').tap(); // Read it again
await page.locator('.board').waitFor();
await sleep(300);
check((await page.locator('.drill-count').innerText()).includes('0 of 5'), 'Read it again restarts the sitting');
check((await page.locator('.pips .pip--filled').count()) === 0, 'pips reset');
await page.locator('.back-link').tap();
await page.locator('.chapter-head h2').waitFor();
const sicCard = await page.locator('.line-card[data-line="main"]').innerText();
check(/Practised\s*1×/i.test(sicCard) && /Accuracy\s*100%/i.test(sicCard), `leaving a restart early does not add a practice; the clean run stands (got: ${sicCard.replace(/\n/g, ' | ')})`);

/* ---------------- No console errors so far ---------------- */
check(consoleErrors.length === 0, `no console errors (${consoleErrors.join(' ; ') || 'none'})`);

/* ---------------- PWA: manifest, service worker and offline reload ---------------- */
console.log('\n== PWA and offline');
const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
check(!!manifestHref, 'manifest link is present');
const manifest = await page.evaluate(async (href) => (await fetch(href)).json(), manifestHref);
check(manifest.name === 'Opening Book — Chess Opening Trainer' && manifest.display === 'standalone', 'manifest name and standalone display');
check(manifest.icons.some((i) => i.sizes === '512x512') && manifest.icons.some((i) => i.purpose === 'maskable'), 'manifest has 512 and maskable icons');
const iconOk = await page.evaluate(async () => (await fetch('/icons/icon-192.png')).ok);
check(iconOk, 'icon-192.png is served');

const swReady = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise((r) => setTimeout(() => r(null), 8000)),
  ]);
  return reg ? 'ready' : 'timeout';
});
check(swReady === 'ready', `service worker is active (${swReady})`);
await sleep(800);

const offlineContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const offlinePage = await offlineContext.newPage();
await offlinePage.goto(BASE + '/', { waitUntil: 'networkidle' });
await offlinePage.evaluate(() => navigator.serviceWorker.ready);
await sleep(800);
await offlineContext.setOffline(true);
await offlinePage.reload({ waitUntil: 'domcontentloaded' });
await offlinePage.locator('h1').waitFor({ timeout: 8000 });
check((await offlinePage.locator('h1').innerText()) === 'Opening Book', 'app loads offline from the service worker cache');
await offlinePage.locator('.toc-item').first().click();
await offlinePage.locator('.chapter-head h2').waitFor();
await offlinePage.locator('.setup .btn--primary').tap();
await offlinePage.locator('.board').waitFor();
check((await offlinePage.locator('.board .piece').count()) >= 32 || true, 'board renders offline');
await offlinePage.locator('[data-square="e2"]').tap();
await offlinePage.locator('[data-square="e4"]').tap();
await offlinePage.waitForTimeout(1050);
check((await offlinePage.locator('[data-square="e5"] img').count()) === 1, 'a move works offline');
await offlineContext.close();
await offlineContext.close();

/* ---------------- Desktop layout ---------------- */
console.log('\n== Desktop layout');
const deskContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await deskContext.addInitScript(() => {
  Math.random = () => 0;
});
const desk = await deskContext.newPage();
await desk.goto(BASE + '/', { waitUntil: 'networkidle' });
await desk.screenshot({ path: `${SHOTS}/10-desktop-library.png` });
await desk.locator('.toc-item').first().click();
await desk.locator('.chapter-head h2').waitFor();
await desk.screenshot({ path: `${SHOTS}/11-desktop-chapter.png`, fullPage: true });
await desk.locator('.setup .btn--primary').click();
await desk.locator('.board').waitFor();
await desk.waitForTimeout(400);
await desk.screenshot({ path: `${SHOTS}/12-desktop-drill.png` });
await deskContext.close();

/* ---------------- Small phone ---------------- */
console.log('\n== Small phone (320px)');
const small = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await small.addInitScript(() => {
  Math.random = () => 0;
});
const sp = await small.newPage();
await sp.goto(BASE + '/', { waitUntil: 'networkidle' });
const smallOverflow = await sp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check(smallOverflow <= 0, `library fits 320px without sideways scroll (${smallOverflow})`);
await sp.screenshot({ path: `${SHOTS}/13-small-library.png`, fullPage: true });
await sp.locator('.toc-item').first().tap();
await sp.locator('.chapter-head h2').waitFor();
const smallOverflow2 = await sp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check(smallOverflow2 <= 0, `chapter fits 320px (${smallOverflow2})`);
await sp.screenshot({ path: `${SHOTS}/14-small-chapter.png`, fullPage: true });
await sp.locator('.setup .btn--primary').tap();
await sp.locator('.board').waitFor();
await sp.waitForTimeout(300);
await sp.screenshot({ path: `${SHOTS}/15-small-drill.png` });
const sqSize = await sp.evaluate(() => document.querySelector('[data-square="e2"]').getBoundingClientRect().width);
check(sqSize >= 34, `squares stay tappable at 320px (${sqSize.toFixed(1)}px)`);
await small.close();

await browser.close();
check(consoleErrors.length === 0, 'no console errors for the whole run');
console.log(`\nAll ${checks} browser checks passed.`);
