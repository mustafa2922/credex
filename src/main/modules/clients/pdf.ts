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
  printBrand,
  printImageCell,
  printMast,
  printTotals,
  renderPrintDocument
} from '../../printHtml'
import { saveHtmlPdf } from '../../printPdf'
import { getBusinessName } from '../settings/service'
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

function renderLedgerHtml(data: ClientLedgerData, businessName: string): string {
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
        <td class="num bal">${escapeHtml(formatRupees(running))}</td>
        <td class="num"></td>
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
        <td class="num bal">${escapeHtml(formatRupees(running))}</td>
        <td class="num">${escapeHtml(formatRupees(payment.amount))}</td>
      </tr>`)
    }

    bodyRows.push(`<tr class="subtotal">
      <td colspan="5">${escapeHtml(`Subtotal ${invoice.number}`)}</td>
      <td class="num">${escapeHtml(formatRupees(invoice.total))}</td>
      <td class="num">${escapeHtml(formatRupees(running))}</td>
      <td class="num">${escapeHtml(formatRupees(invoice.paid))}</td>
    </tr>`)
  }

  const totalDue = Math.max(0, totalAmount - totalReceived)
  const tableBody =
    bodyRows.length > 0
      ? bodyRows.join('')
      : '<tr><td colspan="8">No unpaid or partially paid invoices.</td></tr>'

  const body = `${printBrand(businessName)}${printMast({
    kicker: 'Client',
    name: data.client.name,
    phone: data.client.phone,
    date: formatPrintDate(localIsoDate()),
    title: 'Ledger'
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
          <th class="num">Balance</th>
          <th class="num">Received</th>
        </tr>
      </thead>
      <tbody>${tableBody}</tbody>
    </table>
    ${printTotals([
      { label: 'Total balance', amount: formatRupees(totalAmount) },
      { label: 'Total received', amount: formatRupees(totalReceived) },
      { label: 'Total due', amount: formatRupees(totalDue), due: true }
    ])}`

  return renderPrintDocument({
    title: `${data.client.name} ledger`,
    ledger: true,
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
    renderLedgerHtml(data, getBusinessName(db)),
    dir,
    ledgerPdfBasename(data.client.name),
    'credex-ledger'
  )
}

function renderClientBalancesHtml(data: ClientBalancesReport, businessName: string): string {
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

  const body = `${printBrand(businessName)}${printMast({
    kicker: 'Clients',
    name: 'Client balances',
    phone: null,
    date: formatPrintDate(localIsoDate()),
    title: 'Balances'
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
    ${printTotals([
      { label: 'Total balance', amount: formatRupees(data.totals.total_balance) },
      { label: 'Paid', amount: formatRupees(data.totals.paid) },
      { label: 'Outstanding Balance', amount: formatRupees(data.totals.outstanding), due: true }
    ])}`

  return renderPrintDocument({
    title: 'Client balances',
    ledger: true,
    body
  })
}

export async function exportClientBalancesPdf(
  db: Database.Database
): Promise<ExportInvoicePdfResult> {
  const data = getActiveClientBalancesReport(db)
  const dir = assertExportsDirWritable()
  return saveHtmlPdf(
    renderClientBalancesHtml(data, getBusinessName(db)),
    dir,
    clientBalancesPdfBasename(),
    'credex-balances'
  )
}
