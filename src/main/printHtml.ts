import { formatInvoiceAmountInWords } from '../core/money'

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function escapeCssContent(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replaceAll('\n', ' ')
    .replaceAll('<', '\\3c ')
}

export function printImageCell(src: string | null): string {
  const image = src ? `<img src="${src}" alt="" />` : ''
  return `<td class="image">${image}</td>`
}

/** Side inset so the print footer rule lines up with the page content. */
export const INVOICE_PAGE_SIDE = '15mm'
export const LEDGER_PAGE_SIDE = '10mm'

function printRunningHeaderCss(
  pageName: 'invoice' | 'ledger',
  businessName: string,
  detail: string,
  fontFamily: string
): string {
  const name = escapeCssContent(businessName.trim().toUpperCase())
  const info = escapeCssContent(detail)
  const shared = `font-family: ${fontFamily}; vertical-align: bottom; padding-bottom: 4px; border-bottom: 1px solid #111; white-space: nowrap;`
  return `
  @page ${pageName} {
    @top-left {
      content: "${name}";
      ${shared}
      color: #111;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    @top-center {
      content: "";
      ${shared}
    }
    @top-right {
      content: "${info}";
      ${shared}
      color: #6b6b6b;
      font-size: 10px;
      text-align: right;
    }
  }
  @page ${pageName}:first {
    margin-top: 12mm;
    @top-left { content: none; border-bottom: none; }
    @top-center { content: none; border-bottom: none; }
    @top-right { content: none; border-bottom: none; }
  }`
}

/** Chromium print footer: a top rule, then `Powered by credex` and the page line. */
export function printFooterTemplate(label: string, sideMargin: string): string {
  const safe = escapeHtml(label)
  return `<div style="width:100%;box-sizing:border-box;padding:0 ${sideMargin};font-size:10px;color:#6b6b6b;font-family:'Segoe UI',sans-serif;">
    <div style="padding-top:8px;border-top:1px solid #d4d4d4;display:flex;justify-content:space-between;">
      <span>Powered by <strong style="color:#111;">credex</strong></span>
      <span>${safe} · Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
    </div>
  </div>`
}

/** PDF amount-in-words block: italic, no leading `Rupees`, paisa words faint. */
export function printAmountInWords(paisa: number): string {
  const words = formatInvoiceAmountInWords(paisa)
  const parts = [
    words.lead ? escapeHtml(words.lead) : '',
    words.paisa ? `<span class="paisa">${escapeHtml(words.paisa)}</span>` : '',
    escapeHtml(words.tail)
  ].filter(Boolean)
  return `<div class="words">
      <div class="caption">AMOUNT IN WORDS</div>
      <div class="text">${parts.join(' ')}</div>
    </div>`
}

export type PrintBusiness = {
  name: string
  address: string
  phone: string
}

export function printBusinessMeta(address: string, phone: string): string {
  const lines: string[] = []
  const trimmedAddress = address.trim()
  const trimmedPhone = phone.trim()
  if (trimmedAddress) {
    lines.push(escapeHtml(trimmedAddress).replaceAll('\n', '<br>'))
  }
  if (trimmedPhone) lines.push(`Phone: ${escapeHtml(trimmedPhone)}`)
  if (lines.length === 0) return ''
  return `<div class="biz-meta">${lines.join('<br>')}</div>`
}

export function printDocHead(options: {
  business: PrintBusiness
  title: string
  subtitle?: string
}): string {
  const businessName = options.business.name.trim()
    ? `<div class="biz-name">${escapeHtml(options.business.name.trim())}</div>`
    : ''
  const subtitle = options.subtitle?.trim()
    ? `<div class="inv-no">${escapeHtml(options.subtitle.trim())}</div>`
    : ''
  return `<header class="inv-head">
      <div>
        ${businessName}
        ${printBusinessMeta(options.business.address, options.business.phone)}
      </div>
      <div class="inv-title">
        <h1>${escapeHtml(options.title)}</h1>
        ${subtitle}
      </div>
    </header>`
}

export function printPartyMeta(options: {
  partyLabel: string
  name: string
  phone: string | null
  facts: { label: string; value: string; due?: boolean }[]
}): string {
  const phone = options.phone?.trim() ? `<div>${escapeHtml(options.phone.trim())}</div>` : ''
  const facts = options.facts
    .map(
      (fact) =>
        `<div class="row${fact.due ? ' due' : ''}"><span>${escapeHtml(fact.label)}</span><span>${escapeHtml(fact.value)}</span></div>`
    )
    .join('')
  return `<section class="inv-meta">
      <div>
        <div class="bill-label">${escapeHtml(options.partyLabel)}</div>
        <div class="client-name">${escapeHtml(options.name)}</div>
        ${phone}
      </div>
      <div class="inv-facts">${facts}</div>
    </section>`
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
  @page ledger { size: A4; margin: 16mm 10mm 16mm; }
  @page ledger:first { margin-top: 12mm; }
  @page invoice { size: A4; margin: 16mm 15mm 16mm; }
  @page invoice:first { margin-top: 12mm; }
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
  body.ledger { page: ledger; min-height: 269mm; font-size: 10.5px; }
  body.invoice {
    page: invoice;
    min-height: 269mm;
    color: #111;
    font: 13px/1.5 Inter, "Segoe UI", sans-serif;
  }
  body > * { flex: none; }
  .label {
    margin: 0;
    color: var(--muted);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.14em;
    line-height: 1.2;
    text-transform: uppercase;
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
  tr, .words { break-inside: avoid; }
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
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  body.ledger table { margin-top: 14px; }
  body.ledger th {
    padding-top: 6px;
    border-top: 1px solid var(--rule);
    font-size: 8.5px;
    letter-spacing: 0.06em;
  }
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
  body.invoice .inv-head,
  body.ledger .inv-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    padding-bottom: 12px;
    border-bottom: 2px solid #111;
  }
  body.invoice .biz-name,
  body.ledger .biz-name {
    font-size: 26px;
    font-weight: 700;
    letter-spacing: 0.02em;
    line-height: 1.15;
  }
  body.invoice .biz-meta,
  body.ledger .biz-meta { margin-top: 4px; color: #5c5c5c; font-size: 12px; }
  body.invoice .inv-title,
  body.ledger .inv-title { text-align: right; }
  body.invoice .inv-title h1,
  body.ledger .inv-title h1 {
    margin: 0;
    font-size: 26px;
    line-height: 1.1;
    letter-spacing: -0.02em;
  }
  body.invoice .inv-no,
  body.ledger .inv-no { margin-top: 4px; font-size: 14px; font-weight: 600; }
  body.invoice .inv-meta,
  body.ledger .inv-meta {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 48px;
    padding: 14px 0 20px;
  }
  body.invoice .bill-label,
  body.ledger .bill-label { font-weight: 700; }
  body.invoice .client-name,
  body.ledger .client-name {
    font-size: 24px;
    line-height: 1.25;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  body.invoice .inv-facts,
  body.ledger .inv-facts { width: 270px; }
  body.invoice .inv-facts .row,
  body.ledger .inv-facts .row {
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  body.invoice .inv-facts .due,
  body.ledger .inv-facts .due {
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px solid #111;
    font-weight: 700;
  }
  body.invoice table { margin-top: 0; }
  body.invoice tfoot { display: table-row-group; }
  body.invoice th {
    padding: 8px;
    border-top: 1px solid #111;
    border-bottom: 1px solid #111;
    color: #111;
    font-size: 11px;
  }
  body.invoice td { padding: 10px 8px; }
  body.invoice th + th, body.invoice td + td { padding-left: 8px; }
  body.invoice td.idx { width: 6%; color: #6b6b6b; }
  body.invoice td.item { font-weight: 600; }
  body.invoice .item-line { display: flex; align-items: center; gap: 12px; }
  body.invoice img {
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 0;
  }
  body.invoice td.amount { font-weight: 500; }
  body.invoice tfoot td {
    padding-top: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid #111;
    font-weight: 700;
  }
  body.invoice .inv-totals,
  body.ledger .inv-totals {
    display: flex;
    justify-content: flex-end;
    padding-top: 24px;
  }
  body.ledger .inv-totals { font-size: 13px; }
  body.invoice .inv-totals .box,
  body.ledger .inv-totals .box {
    width: 320px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  body.invoice .inv-totals .line,
  body.ledger .inv-totals .line {
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  body.invoice .inv-totals .muted,
  body.ledger .inv-totals .muted { color: #5c5c5c; }
  body.invoice .inv-totals .paid span:first-child { color: #5c5c5c; }
  body.invoice .balance-due,
  body.ledger .balance-due {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 8px;
    padding: 14px 16px;
    background: #111;
    color: #fff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body.invoice .balance-due .label,
  body.ledger .balance-due .label { font-weight: 600; color: #fff; }
  body.invoice .balance-due .value,
  body.ledger .balance-due .value { font-size: 18px; font-weight: 700; color: #fff; }
  body.invoice .words,
  body.ledger .words {
    margin-top: 28px;
    padding-top: 14px;
    border-top: 1px solid #e4e4e4;
  }
  body.invoice .words .caption,
  body.ledger .words .caption {
    font-size: 11px;
    font-weight: 600;
    color: #6b6b6b;
    letter-spacing: 0.08em;
  }
  body.invoice .words .text,
  body.ledger .words .text { margin-top: 4px; font-weight: 500; font-style: italic; }
  body.invoice .words .paisa,
  body.ledger .words .paisa { color: #8a8a8a; }
`

export function renderPrintDocument(options: {
  title: string
  ledger?: boolean
  invoice?: boolean
  body: string
  runningHeader?: { name: string; detail: string }
}): string {
  const bodyClass = options.ledger ? ' class="ledger"' : options.invoice ? ' class="invoice"' : ''
  const pageName = options.invoice ? 'invoice' : 'ledger'
  const fontFamily = options.invoice ? 'Inter, "Segoe UI", sans-serif' : '"Segoe UI", sans-serif'
  const runningHeader = options.runningHeader
    ? printRunningHeaderCss(
        pageName,
        options.runningHeader.name,
        options.runningHeader.detail,
        fontFamily
      )
    : ''
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'" />
    <title>${escapeHtml(options.title)}</title>
    <style>${PRINT_CSS}${runningHeader}</style>
  </head>
  <body${bodyClass}>
    ${options.body}
  </body>
</html>`
}
