import type Database from 'better-sqlite3'
import { formatQuantityThousandths, formatRupees } from '../../../core/money'
import { formatPrintDate, localIsoDate } from '../../../core/printDate'
import { clientBalancesPdfBasename, ledgerPdfBasename } from '../../../core/folders'
import { paymentMethodLabel, type PaymentMethod } from '../../../shared/payments'
import type { ExportInvoicePdfResult } from '../../../shared/settings'
import { storedImageDataUri } from '../../files/images'
import { assertExportsDirWritable } from '../../paths'
import {
  escapeHtml,
  LEDGER_PAGE_SIDE,
  printAmountInWords,
  printDocHead,
  printFooterTemplate,
  printImageCell,
  printPartyMeta,
  renderPrintDocument,
  type PrintBusiness
} from '../../printHtml'
import { saveHtmlPdf } from '../../printPdf'
import { getBusinessAddress, getBusinessName, getBusinessPhone } from '../settings/service'
import {
  getActiveClientBalancesReport,
  getClientLedgerData,
  type ClientBalancesReport,
  type ClientLedgerData
} from './service'

function paymentDescription(method: PaymentMethod, note: string | null): string {
  const label = paymentMethodLabel(method)
  const trimmed = note?.trim()
  return trimmed ? `Received — ${label} — ${trimmed}` : `Received — ${label}`
}

function renderLedgerHtml(data: ClientLedgerData, business: PrintBusiness): string {
  let running = 0
  let totalAmount = 0
  let totalReceived = 0
  const bodyRows: string[] = []

  for (const invoice of data.invoices) {
    bodyRows.push(`<tr class="group">
      <td colspan="8">
        <div class="group-line">
          <span>${escapeHtml(invoice.number)}</span>
          <span>${escapeHtml(formatPrintDate(invoice.invoice_date, 'long'))}</span>
        </div>
      </td>
    </tr>`)

    for (const line of invoice.lines) {
      running += line.total
      totalAmount += line.total
      const image = line.image_path ? storedImageDataUri(line.image_path) : null
      const qty = `${formatQuantityThousandths(line.quantity)} ${line.unit_name}`
      bodyRows.push(`<tr>
        <td>${escapeHtml(formatPrintDate(invoice.invoice_date))}</td>
        ${printImageCell(image)}
        <td class="item">${escapeHtml(line.name)}</td>
        <td class="num">${escapeHtml(formatRupees(line.rate))}</td>
        <td class="num">${escapeHtml(qty)}</td>
        <td class="num">${escapeHtml(formatRupees(line.total))}</td>
        <td class="num"></td>
        <td class="num bal">${escapeHtml(formatRupees(running))}</td>
      </tr>`)
    }

    for (const payment of invoice.payments) {
      running -= payment.amount
      totalReceived += payment.amount
      bodyRows.push(`<tr>
        <td>${escapeHtml(formatPrintDate(payment.payment_date))}</td>
        <td class="image"></td>
        <td>${escapeHtml(paymentDescription(payment.method, payment.note))}</td>
        <td class="num"></td>
        <td class="num"></td>
        <td class="num"></td>
        <td class="num">${escapeHtml(formatRupees(payment.amount))}</td>
        <td class="num bal">${escapeHtml(formatRupees(running))}</td>
      </tr>`)
    }

    bodyRows.push(`<tr class="subtotal">
      <td colspan="5">${escapeHtml(`Subtotal ${invoice.number}`)}</td>
      <td class="num">${escapeHtml(formatRupees(invoice.total))}</td>
      <td class="num">${escapeHtml(formatRupees(invoice.paid))}</td>
      <td class="num">${escapeHtml(formatRupees(running))}</td>
    </tr>`)
  }

  const totalDue = Math.max(0, totalAmount - totalReceived)
  const statementDate = formatPrintDate(localIsoDate())
  const tableBody =
    bodyRows.length > 0
      ? bodyRows.join('')
      : '<tr><td colspan="8">No unpaid or partially paid invoices.</td></tr>'

  const body = `${printDocHead({
    business,
    title: 'LEDGER',
    subtitle: statementDate
  })}
    ${printPartyMeta({
      partyLabel: 'Client:',
      name: data.client.name,
      phone: data.client.phone,
      facts: [
        { label: 'Statement Date', value: statementDate },
        { label: 'Balance Due', value: formatRupees(totalDue), due: true }
      ]
    })}
    <table>
      <colgroup>
        <col style="width: 24mm" />
        <col style="width: 12mm" />
        <col />
        <col style="width: 24mm" />
        <col style="width: 28mm" />
        <col style="width: 26mm" />
        <col style="width: 26mm" />
        <col style="width: 26mm" />
      </colgroup>
      <thead>
        <tr>
          <th>Date</th>
          <th><span class="sr">Image</span></th>
          <th>Description</th>
          <th class="num">Rate</th>
          <th class="num">Qty</th>
          <th class="num">Amount</th>
          <th class="num">Received</th>
          <th class="num">Balance</th>
        </tr>
      </thead>
      <tbody>${tableBody}</tbody>
    </table>
    <section class="inv-totals">
      <div class="box">
        <div class="line"><span class="muted">Total balance</span><span>${escapeHtml(formatRupees(totalAmount))}</span></div>
        <div class="line"><span class="muted">Total received</span><span>${escapeHtml(formatRupees(totalReceived))}</span></div>
        <div class="balance-due"><span class="label">Total due</span><span class="value">${escapeHtml(formatRupees(totalDue))}</span></div>
      </div>
    </section>
    ${printAmountInWords(totalDue)}`

  return renderPrintDocument({
    title: `${data.client.name} ledger`,
    ledger: true,
    runningHeader: {
      name: business.name,
      detail: `${data.client.name} · LEDGER · ${statementDate}`
    },
    body
  })
}

export async function exportClientLedgerPdf(
  db: Database.Database,
  clientId: string
): Promise<ExportInvoicePdfResult> {
  const data = getClientLedgerData(db, clientId)
  const dir = assertExportsDirWritable()
  return saveHtmlPdf(
    renderLedgerHtml(data, {
      name: getBusinessName(db),
      address: getBusinessAddress(db),
      phone: getBusinessPhone(db)
    }),
    dir,
    ledgerPdfBasename(data.client.name),
    'credex-ledger',
    { footerTemplate: printFooterTemplate(data.client.name, LEDGER_PAGE_SIDE) }
  )
}

function renderClientBalancesHtml(data: ClientBalancesReport, business: PrintBusiness): string {
  const rows =
    data.clients.length > 0
      ? data.clients
          .map(
            (client) => `<tr>
        <td class="item">${escapeHtml(client.name)}</td>
        <td class="num">${escapeHtml(formatRupees(client.total_balance))}</td>
        <td class="num">${escapeHtml(formatRupees(client.paid))}</td>
        <td class="num">${escapeHtml(formatRupees(client.outstanding))}</td>
      </tr>`
          )
          .join('')
      : '<tr><td colspan="4">No active clients.</td></tr>'

  const totalsRow = `<tr class="subtotal">
      <td>Total</td>
      <td class="num">${escapeHtml(formatRupees(data.totals.total_balance))}</td>
      <td class="num">${escapeHtml(formatRupees(data.totals.paid))}</td>
      <td class="num">${escapeHtml(formatRupees(data.totals.outstanding))}</td>
    </tr>`

  const statementDate = formatPrintDate(localIsoDate())
  const body = `${printDocHead({
    business,
    title: 'BALANCES',
    subtitle: statementDate
  })}
    <table>
      <colgroup>
        <col />
        <col style="width: 38mm" />
        <col style="width: 38mm" />
        <col style="width: 42mm" />
      </colgroup>
      <thead>
        <tr>
          <th>Name</th>
          <th class="num">Total balance</th>
          <th class="num">Paid</th>
          <th class="num">Outstanding Balance</th>
        </tr>
      </thead>
      <tbody>${rows}${totalsRow}</tbody>
    </table>
    <section class="inv-totals">
      <div class="box">
        <div class="line"><span class="muted">Total balance</span><span>${escapeHtml(formatRupees(data.totals.total_balance))}</span></div>
        <div class="line"><span class="muted">Received</span><span>${escapeHtml(formatRupees(data.totals.paid))}</span></div>
        <div class="balance-due"><span class="label">Outstanding</span><span class="value">${escapeHtml(formatRupees(data.totals.outstanding))}</span></div>
      </div>
    </section>
    ${printAmountInWords(data.totals.outstanding)}`

  return renderPrintDocument({
    title: 'Client balances',
    ledger: true,
    runningHeader: {
      name: business.name,
      detail: `BALANCES · ${statementDate}`
    },
    body
  })
}

export async function exportClientBalancesPdf(
  db: Database.Database
): Promise<ExportInvoicePdfResult> {
  const data = getActiveClientBalancesReport(db)
  const dir = assertExportsDirWritable()
  return saveHtmlPdf(
    renderClientBalancesHtml(data, {
      name: getBusinessName(db),
      address: getBusinessAddress(db),
      phone: getBusinessPhone(db)
    }),
    dir,
    clientBalancesPdfBasename(),
    'credex-balances',
    { footerTemplate: printFooterTemplate('Client balances', LEDGER_PAGE_SIDE) }
  )
}
