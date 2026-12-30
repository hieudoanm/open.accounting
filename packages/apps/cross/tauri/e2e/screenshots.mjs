import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT_DIR = join(ROOT, 'out');
const SHOTS_DIR = join(ROOT, 'screenshots', 'desktop');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

async function resolveFile(urlPath) {
  let file = normalize(join(OUT_DIR, decodeURIComponent(urlPath)));
  if (!file.startsWith(OUT_DIR)) return null;
  const fileStat = await stat(file).catch(() => null);
  if (fileStat?.isDirectory()) {
    const index = join(file, 'index.html');
    file = (await stat(index).catch(() => null))?.isFile()
      ? index
      : `${file}.html`;
  } else if (!extname(file)) {
    file += '.html';
  }
  return (await stat(file).catch(() => null))?.isFile() ? file : null;
}

function serve() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const file = await resolveFile(new URL(req.url, 'http://x').pathname);
      if (!file) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, {
        'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      });
      res.end(await readFile(file));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const server = await serve();
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

try {
  await mkdir(SHOTS_DIR, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const save = async (name) => {
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(SHOTS_DIR, name) });
    console.log(`saved screenshots/desktop/${name}`);
  };
  const openModule = async (label) => {
    await page.locator('aside button', { hasText: label }).click();
    await page.waitForTimeout(150);
  };

  const loadingContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    javaScriptEnabled: false,
  });
  const loadingPage = await loadingContext.newPage();
  await loadingPage.goto(base, { waitUntil: 'domcontentloaded' });
  await loadingPage.screenshot({
    path: join(SHOTS_DIR, '00-loading-skeleton.png'),
  });
  console.log('saved screenshots/desktop/00-loading-skeleton.png');
  await loadingContext.close();

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'New document' }).waitFor();
  await save('01-overview-light.png');

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await save('02-overview-dark.png');
  await page.getByRole('button', { name: 'Toggle theme' }).click();

  await page.locator('input[aria-label="Search documents"]').fill('anpha');
  await page.waitForTimeout(300);
  await save('36-document-search.png');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'New template' }).click();
  await page
    .locator('input[aria-label="Template label"]')
    .fill('Internet service');
  await page.locator('input[aria-label="Template amount"]').fill('1500000');
  await page
    .locator('input[aria-label="Template description"]')
    .fill('Monthly ISP bill');
  await page
    .locator('input[aria-label="Template next date"]')
    .fill('2026-12-10');
  await page.getByRole('button', { name: 'Save template' }).click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await save('32-recurring-documents.png');
  await page.evaluate(() => window.scrollTo(0, 0));

  const modules = [
    ['Cash & banking', '03-cash-banking.png'],
    ['Purchasing', '04-purchasing.png'],
    ['Sales', '05-sales.png'],
    ['E-invoices', '06-e-invoices.png'],
    ['Inventory', '07-inventory.png'],
    ['Tax', '08-tax.png'],
    ['Fixed assets', '09-fixed-assets.png'],
    ['Approvals', '10-approvals.png'],
    ['Reports', '11-reports.png'],
    ['AI review', '12-ai-review.png'],
    ['Settings', '13-settings.png'],
  ];
  for (const [label, file] of modules) {
    await openModule(label);
    if (label === 'Approvals') {
      await page
        .locator('input[aria-label="Select all pending documents"]')
        .check()
        .catch(() => undefined);
      await page.waitForTimeout(200);
    }
    await save(file);
  }

  await openModule('Audit trail');
  await save('37-audit-trail.png');

  await openModule('Reports');
  await page
    .getByRole('row', { name: /Bank deposits/ })
    .first()
    .click();
  await save('26-general-ledger.png');
  await page.locator('input#report-period').fill('2026-12');
  await page.waitForTimeout(300);
  await save('30-period-reporting.png');
  await page.locator('input#report-period').fill('');
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Close ledger' }).click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(200);
  await save('27-balance-sheet.png');
  await page.evaluate(() => window.scrollTo(0, 0));

  await openModule('Fixed assets');
  await page.getByRole('button', { name: 'New asset' }).click();
  await page.getByRole('textbox', { name: 'Code' }).fill('FA-100');
  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Delivery truck');
  await page.getByRole('spinbutton', { name: /Cost/ }).fill('540000000');
  await page.getByRole('spinbutton', { name: /Useful life/ }).fill('96');
  await save('25-new-fixed-asset.png');
  await page.getByRole('button', { name: 'Cancel' }).click();

  await openModule('Settings');
  await page.getByRole('button', { name: /Enter opening balances/ }).click();
  await page.locator('input[name="date"]').fill('2026-11-01');
  await page.getByLabel('Opening amount for 111').fill('25000000');
  await page.getByLabel('Opening amount for 156').fill('40000000');
  await page.getByLabel('Opening amount for 411').fill('65000000');
  await save('28-opening-balances.png');
  await page.getByRole('button', { name: 'Cancel' }).click();

  await openModule('Master data');
  await save('23-master-data.png');
  await page.getByRole('button', { name: 'New item' }).click();
  await page.getByRole('textbox', { name: 'SKU' }).fill('SKU-900');
  await page
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Premium coffee 1kg');
  await page.getByRole('textbox', { name: 'Unit', exact: true }).fill('bag');
  await save('24-master-data-item-form.png');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page
    .getByRole('button', { name: 'Statement for Anpha Retail JSC' })
    .click();
  await page.waitForTimeout(300);
  await page.locator('input[aria-label="Statement period"]').fill('2026-12');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await save('29-party-statement.png');
  await page
    .getByRole('button', { name: 'Statement for Anpha Retail JSC' })
    .click();

  await openModule('Reports');
  await page.locator('input[aria-label="Aging as of"]').fill('2026-11-20');
  await page.waitForTimeout(300);
  await save('31-as-of-aging.png');
  await page.getByRole('button', { name: 'Today' }).click();

  await openModule('Sales');
  await page.getByRole('button', { name: /View SI-0001/ }).click();
  await page
    .locator('input[aria-label="Note text"]')
    .fill('Customer confirmed receipt by phone; copy archived.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await page.locator('input[aria-label="Attach file"]').setInputFiles({
    name: 'anpha-wholesale-contract.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('demo contract capture payload'.repeat(200)),
  });
  await page.waitForTimeout(300);
  await save('14-document-detail.png');
  await page.getByRole('button', { name: /Voucher/ }).click();
  await page.waitForTimeout(300);
  await save('35-voucher.png');
  await page
    .getByRole('button', { name: 'Close voucher', exact: true })
    .click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Close details' }).click();

  await page.getByRole('button', { name: 'New document' }).click();
  await save('15-new-document.png');
  await page.getByLabel('Type').selectOption('salesInvoice');
  await save('16-new-sales-invoice.png');
  await page.getByLabel('Type').selectOption('inventoryAdjustment');
  await page.getByLabel('Inventory item').selectOption('SKU-002');
  await page.getByLabel('Quantity').fill('10');
  await save('17-new-inventory-adjustment.png');
  await page.getByLabel('Type').selectOption('inventoryTransfer');
  await page.getByLabel('Inventory item').selectOption('SKU-001');
  await page.getByLabel('Quantity').fill('25');
  await save('18-new-inventory-transfer.png');
  await page.getByLabel('Type').selectOption('journal');
  await page
    .locator('select[aria-label="Journal line 1 account"]')
    .selectOption('642');
  await page
    .locator('input[aria-label="Journal line 1 debit"]')
    .fill('10000000');
  await page
    .locator('select[aria-label="Journal line 2 account"]')
    .selectOption('112');
  await page
    .locator('input[aria-label="Journal line 2 credit"]')
    .fill('6000000');
  await page.getByRole('button', { name: '+ Add line' }).click();
  await page.waitForTimeout(200);
  await page
    .locator('select[aria-label="Journal line 3 account"]')
    .selectOption('111');
  await page
    .locator('input[aria-label="Journal line 3 credit"]')
    .fill('4000000');
  await page
    .locator('input[aria-label="Journal line 3 memo"]')
    .fill('Cash portion');
  await save('33-multi-line-journal.png');
  await page.locator('form').getByRole('button', { name: 'Cancel' }).click();

  await page.evaluate(() => {
    const key = 'open-accounting.workspace.v1';
    const workspace = JSON.parse(window.localStorage.getItem(key));
    workspace.documents = workspace.documents.map((document) =>
      document.id === 'doc-sale-1'
        ? {
            ...document,
            itemSku: 'SKU-001',
            quantity: 2,
            warehouseId: 'warehouse-main',
            entries: [
              ...document.entries,
              {
                id: 'screenshot-sale-cogs',
                accountCode: '632',
                debit: 290000,
                credit: 0,
                memo: 'Cost of goods sold',
              },
              {
                id: 'screenshot-sale-inventory-out',
                accountCode: '156',
                debit: 0,
                credit: 290000,
                memo: 'Inventory issue cost',
              },
            ],
          }
        : document
    );
    window.localStorage.setItem(key, JSON.stringify(workspace));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await openModule('E-invoices');
  await page
    .getByRole('row', { name: /EINV-000881/ })
    .getByRole('button', { name: 'Adjust' })
    .click();
  await page.getByLabel('Gross amount (integer đồng)').fill('110000000');
  await page.getByLabel('Stock quantity (optional)').fill('1');
  await save('21-einvoice-adjustment-form.png');
  await page.getByRole('button', { name: 'Create adjustment draft' }).click();
  await page.getByText('ADJ-EINV-000881-1').first().waitFor();
  await save('22-einvoice-adjustment-detail.png');
  await page.getByLabel('Close details').click();

  await openModule('Cash & banking');
  const invalidCsv = join(tmpdir(), 'open-accounting-invalid-statement.csv');
  await writeFile(
    invalidCsv,
    'date,reference,description,amount\ninvalid-date,BANK-BAD,Broken import,0\n'
  );
  await page.getByLabel('Import bank statement CSV').setInputFiles(invalidCsv);
  await page.getByRole('alert').first().waitFor();
  await save('19-error-state.png');

  const exported = await page.evaluate(() =>
    window.localStorage.getItem('open-accounting.workspace.v1')
  );
  const emptyWorkspace = JSON.parse(exported);
  emptyWorkspace.parties = [];
  emptyWorkspace.documents = [];
  emptyWorkspace.invoices = [];
  emptyWorkspace.items = [];
  emptyWorkspace.fixedAssets = [];
  emptyWorkspace.warehouseStocks = [];
  emptyWorkspace.bankStatementLines = [];
  await page.evaluate(
    (value) =>
      window.localStorage.setItem('open-accounting.workspace.v1', value),
    JSON.stringify(emptyWorkspace)
  );
  await page.reload({ waitUntil: 'networkidle' });
  await openModule('Inventory');
  await save('20-empty-state.png');

  const stockContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  const stockPage = await stockContext.newPage();
  await stockPage.goto(base, { waitUntil: 'networkidle' });
  await stockPage.getByRole('button', { name: 'New document' }).waitFor();
  await stockPage.locator('aside button', { hasText: 'Approvals' }).click();
  await stockPage.waitForTimeout(400);
  for (const number of ['IA-0001', 'IT-0001']) {
    const row = stockPage.getByRole('row', { name: new RegExp(number) });
    await row.getByRole('button', { name: /^Approve/ }).click();
    await stockPage.waitForTimeout(300);
  }
  await stockPage.locator('aside button', { hasText: 'Inventory' }).click();
  await stockPage.waitForTimeout(300);
  await stockPage
    .getByRole('button', { name: /Stock card for SKU-002/ })
    .click();
  await stockPage.waitForTimeout(300);
  await stockPage.screenshot({
    path: join(SHOTS_DIR, '34-stock-card.png'),
  });
  console.log('saved screenshots/desktop/34-stock-card.png');
  await stockContext.close();

  await browser.close();
} finally {
  server.close();
}
