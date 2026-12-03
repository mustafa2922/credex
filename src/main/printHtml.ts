export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function printImageCell(src: string | null): string {
  const image = src ? `<img src="${src}" alt="" />` : ''
  return `<td class="image">${image}</td>`
}

export function printBrand(businessName: string | null | undefined): string {
  const name = businessName?.trim()
  if (!name) return ''
  return `<div class="brand">${escapeHtml(name)}</div>`
}

export function printMast(options: {
  kicker: string
  name: string
  phone: string | null
  date: string
  titleLabel?: string
  title: string
}): string {
  const phone = options.phone?.trim()
    ? `<p class="phone">${escapeHtml(options.phone.trim())}</p>`
    : ''
  const title = options.titleLabel
    ? `<div><p class="label">${escapeHtml(options.titleLabel)}</p><p class="value">${escapeHtml(options.title)}</p></div>`
    : `<p class="value">${escapeHtml(options.title)}</p>`
  return `<header class="mast">
    <div>
      <p class="label">${escapeHtml(options.kicker)}</p>
      <h1>${escapeHtml(options.name)}</h1>
      ${phone}
    </div>
    <div class="doc">
      <p class="when">${escapeHtml(options.date)}</p>
      ${title}
    </div>
  </header>`
}

export function printTotals(lines: { label: string; amount: string; due?: boolean }[]): string {
  const rows = lines
    .map(
      (line) =>
        `<div class="line${line.due ? ' due' : ''}"><span>${escapeHtml(line.label)}</span><span>${escapeHtml(line.amount)}</span></div>`
    )
    .join('')
  return `<section class="totals">${rows}</section>`
}

const PRINT_CSS = `
  :root {
    --ink: #141414;
    --muted: #5c5c5c;
    --faint: #8e8e8e;
    --line: #e4e4e4;
    --rule: #141414;
    --band: #f4f4f4;
  }
  * { box-sizing: border-box; }
  @page { size: A4; margin: 14mm 14mm 12mm; }
  @page ledger { size: A4; margin: 12mm 10mm 10mm; }
  body {
    display: flex;
    flex-direction: column;
    margin: 0;
    min-height: 271mm;
    color: var(--ink);
    background: #fff;
    font: 12.5px/1.4 "Segoe UI", sans-serif;
    font-variant-numeric: tabular-nums;
  }
  body.ledger { page: ledger; min-height: 275mm; font-size: 10.5px; }
  body > * { flex: none; }
  .brand {
    margin: 0 0 12px;
    color: var(--ink);
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.04em;
    line-height: 1.2;
    text-transform: uppercase;
  }
  .mast {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
    padding-bottom: 14px;
    border-bottom: 2px solid var(--rule);
  }
  .label {
    margin: 0;
    color: var(--muted);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.14em;
    line-height: 1.2;
    text-transform: uppercase;
  }
  h1 {
    margin: 3px 0 0;
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  .phone { margin: 6px 0 0; font-size: 13px; }
  .doc {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: flex-end;
    gap: 10px;
    text-align: right;
  }
  .when {
    margin: 0;
    color: var(--muted);
    font-size: 12px;
    font-weight: 400;
    letter-spacing: 0.01em;
    line-height: 1.2;
    white-space: nowrap;
  }
  .value {
    margin: 3px 0 0;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.1;
    white-space: nowrap;
  }
  table { width: 100%; margin-top: 16px; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr, .totals, .payments { break-inside: avoid; }
  th {
    padding: 0 0 6px;
    border-bottom: 1px solid var(--rule);
    color: var(--muted);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-align: left;
    text-transform: uppercase;
  }
  td { padding: 7px 0; border-bottom: 1px solid var(--line); vertical-align: middle; }
  th + th, td + td { padding-left: 10px; }
  th.num, td.num { text-align: right; white-space: nowrap; }
  td.item { font-weight: 600; }
  td.image { width: 44px; }
  img {
    display: block;
    width: 40px;
    height: 40px;
    object-fit: cover;
    border: 1px solid #e1e1e1;
    border-radius: 2px;
  }
  .payments { margin-top: 22px; }
  .payments h2 {
    margin: 0;
    color: var(--muted);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .payments table { margin-top: 8px; }
  .totals { width: 100%; margin-top: 18px; }
  .totals .line {
    display: flex;
    justify-content: space-between;
    gap: 18px;
    padding: 2px 0;
    font-size: 13px;
  }
  .totals .due {
    margin-top: 6px;
    padding-top: 8px;
    border-top: 2px solid var(--rule);
    font-size: 16px;
    font-weight: 700;
  }
  .colophon {
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid var(--line);
    color: var(--faint);
    font-size: 11px;
    letter-spacing: 0.06em;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  body.ledger .brand { margin-bottom: 10px; font-size: 12px; }
  body.ledger .label { font-size: 9px; }
  body.ledger h1 { font-size: 26px; }
  body.ledger .phone { font-size: 12px; }
  body.ledger table { margin-top: 14px; }
  body.ledger th { font-size: 8.5px; letter-spacing: 0.06em; }
  body.ledger th + th, body.ledger td + td { padding-left: 6px; }
  body.ledger td { padding-top: 5px; padding-bottom: 5px; }
  body.ledger img { width: 32px; height: 32px; }
  body.ledger tr.group td {
    padding: 16px 0 5px;
    border-bottom: 1.5px solid var(--rule);
    font-weight: 700;
  }
  .group-line {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    font-size: 12px;
    letter-spacing: -0.01em;
  }
  body.ledger tr.subtotal td {
    background: var(--band);
    border-bottom: 1px solid #cfcfcf;
    font-weight: 700;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body.ledger td.bal { font-weight: 600; }
  body.ledger .totals, body.ledger .totals .line { font-size: 13px; }
`

export function renderPrintDocument(options: {
  title: string
  ledger?: boolean
  body: string
}): string {
  const bodyClass = options.ledger ? ' class="ledger"' : ''
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'" />
    <title>${escapeHtml(options.title)}</title>
    <style>${PRINT_CSS}</style>
  </head>
  <body${bodyClass}>
    ${options.body}
    <footer class="colophon">credex</footer>
  </body>
</html>`
}
