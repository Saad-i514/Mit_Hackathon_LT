// Generate SYNTHETIC test documents for uploading into RealDoor. Digital PDF (text layer),
// a scanned PNG (OCR path), and an application summary (household size → enables compute).
// Run: npm run gen:sample
import { writeFileSync, mkdirSync } from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { createCanvas } from '@napi-rs/canvas';

mkdirSync('public/samples', { recursive: true });
const ink = rgb(0.1, 0.086, 0.066);
const rule = rgb(0.7, 0.66, 0.6);

// ── Pay stub content (all synthetic) ──
const STUB: [string, string][] = [
  ['Employee', 'Jordan Rivera'],
  ['Employer', 'Northwind Logistics LLC'],
  ['Pay period start', '2026-06-15'],
  ['Pay period end', '2026-06-28'],
  ['Pay date', '2026-07-01'],
  ['Pay frequency', 'Biweekly'],
  ['Regular hours', '80'],
  ['Hourly rate', '$27.50'],
  ['Gross pay', '$2,200.00'],
  ['Taxes & withholding', '$420.00'],
  ['Net pay', '$1,780.00'],
  ['YTD gross', '$28,600.00'],
];
const APP: [string, string][] = [
  ['Applicant name', 'Jordan Rivera'],
  ['Household size', '2'],
  ['Address', '88 Harbor Street, Boston, MA 02127'],
  ['Application date', '2026-07-05'],
];

async function makePdf(title: string, subtitle: string, rows: [string, string][], file: string) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText(title, { x: 48, y: 728, size: 18, font: bold, color: ink });
  page.drawText(subtitle, { x: 48, y: 708, size: 11, font, color: rgb(0.4, 0.37, 0.33) });
  page.drawLine({ start: { x: 48, y: 696 }, end: { x: 564, y: 696 }, thickness: 1, color: rule });
  let y = 664;
  for (const [k, v] of rows) {
    page.drawText(k.toUpperCase(), { x: 48, y, size: 9, font, color: rgb(0.5, 0.47, 0.42) });
    page.drawText(v, { x: 240, y: y - 1, size: 12, font: bold, color: ink });
    y -= 34;
  }
  page.drawText('SYNTHETIC SAMPLE — NOT A REAL DOCUMENT. Generated to test RealDoor.', { x: 48, y: 40, size: 8, font, color: rgb(0.55, 0.52, 0.47) });
  writeFileSync(file, await pdf.save());
  console.log(`wrote ${file}`);
}

function makePng(title: string, subtitle: string, rows: [string, string][], file: string) {
  const S = 2, W = 612 * S, H = 792 * S;
  const c = createCanvas(W, H); const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1a1611';
  ctx.font = `700 ${18 * S}px Arial`; ctx.fillText(title, 48 * S, 78 * S);
  ctx.font = `${11 * S}px Arial`; ctx.fillStyle = '#66625c'; ctx.fillText(subtitle, 48 * S, 100 * S);
  ctx.strokeStyle = '#b3aaa0'; ctx.beginPath(); ctx.moveTo(48 * S, 112 * S); ctx.lineTo(564 * S, 112 * S); ctx.stroke();
  let y = 150;
  for (const [k, v] of rows) {
    ctx.font = `${9 * S}px Arial`; ctx.fillStyle = '#807a72'; ctx.fillText(k.toUpperCase(), 48 * S, y * S);
    ctx.font = `700 ${12 * S}px Arial`; ctx.fillStyle = '#1a1611'; ctx.fillText(v, 240 * S, y * S);
    y += 34;
  }
  ctx.font = `${8 * S}px Arial`; ctx.fillStyle = '#8c877f'; ctx.fillText('SYNTHETIC SAMPLE - NOT A REAL DOCUMENT', 48 * S, 752 * S);
  writeFileSync(file, c.toBuffer('image/png'));
  console.log(`wrote ${file}`);
}

await makePdf('Northwind Logistics LLC', 'Earnings Statement (synthetic)', STUB, 'public/samples/sample-pay-stub.pdf');
await makePdf('Housing Application', 'Summary (synthetic)', APP, 'public/samples/sample-application.pdf');
makePng('Northwind Logistics LLC', 'Earnings Statement (synthetic scan)', STUB, 'public/samples/sample-pay-stub-scan.png');
console.log('\ndone');
process.exit(0);
