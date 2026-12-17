import type Database from 'better-sqlite3'
import { formatQuantityThousandths, formatRupees } from '../../../core/money'
import { formatPrintDate } from '../../../core/printDate'
import { pdfExportBasename } from '../../../core/folders'
import type { InvoiceDetail } from '../../../shared/invoices'
import type { ExportInvoicePdfResult } from '../../../shared/settings'
import { paymentMethodLabel } from '../../../shared/payments'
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
import { getInvoice, getInvoicePreviousBalance } from './service'

function renderInvoiceHtml(
  invoice: InvoiceDetail,
  hideRates: boolean,
  businessName: string,
  previousBalance: number
): string {
  const rateHeader = hideRates ? '' : '<th class="num">Rate</th>'
  const rows = invoice.lines
    .map((line) => {
      const image = line.image_path ? storedImageDataUri(line.image_path) : null
      const rateCell = hideRates
        ? ''
        : `<td class="num">${escapeHtml(formatRupees(line.rate))}</td>`
      return `<tr>
        ${printImageCell(image)}
        <td class="item">${escapeHtml(line.name)}</td>
        <td>${escapeHtml(line.unit_name)}</td>
        <td class="num">${escapeHtml(formatQuantityThousandths(line.quantity))}</td>
        ${rateCell}
        <td class="num">${escapeHtml(formatRupees(line.total))}</td>
      </tr>`
    })
    .join('')
  const rateCol = hideRates ? '' : '<col style="width: 28mm" />'
  const activePayments = invoice.payments.filter((payment) => payment.status === 'active')
  const payments =
    activePayments.length > 0
      ? `<section class="payments">
      <h2>Payments</h2>
      <table>
        <colgroup>
          <col style="width: 42mm" />
          <col />
          <col style="width: 36mm" />
        </colgroup>
        <thead>
          <tr>
            <th>Date</th>
            <th>Method</th>
            <th class="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${activePayments
            .map(
              (payment) => `<tr>
            <td>${escapeHtml(formatPrintDate(payment.payment_date))}</td>
            <td>${escapeHtml(paymentMethodLabel(payment.method))}</td>
            <td class="num">${escapeHtml(formatRupees(payment.amount))}</td>
          </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </section>`
      : ''
  const showSettlement = activePayments.length > 0 || invoice.status === 'issued'
  const totals = printTotals([
    { label: 'Previous balance', amount: formatRupees(previousBalance) },
    { label: 'Total', amount: formatRupees(invoice.total) },
    ...(showSettlement
      ? [
          { label: 'Paid', amount: formatRupees(invoice.paid) },
          { label: 'Due', amount: formatRupees(invoice.due), due: true }
        ]
      : [])
  ])

  const body = `${printBrand(businessName)}${printMast({
    kicker: 'Bill to',
    name: invoice.client_name,
    phone: invoice.client_phone,
    date: formatPrintDate(invoice.invoice_date),
    titleLabel: 'Invoice',
    title: invoice.number ?? 'Draft'
  })}
    <table>
      <colgroup>
        <col style="width: 14mm" />
        <col />
        <col style="width: 32mm" />
        <col style="width: 16mm" />
        ${rateCol}
        <col style="width: 32mm" />
      </colgroup>
      <thead>
        <tr>
          <th>Image</th>
          <th>Item</th>
          <th>Unit</th>
          <th class="num">Qty</th>
          ${rateHeader}
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${payments}
    ${totals}`

  return renderPrintDocument({
    title: invoice.number ?? 'Draft',
    body
  })
}

export async function exportInvoicePdf(
  db: Database.Database,
  id: string,
  hideRates = false
): Promise<ExportInvoicePdfResult> {
  const invoice = getInvoice(db, id)
  if (!invoice) throw new Error('Invoice not found')

  const previousBalance = getInvoicePreviousBalance(db, id)
  const dir = assertExportsDirWritable()
  return saveHtmlPdf(
    renderInvoiceHtml(invoice, hideRates, getBusinessName(db), previousBalance),
    dir,
    pdfExportBasename(invoice.number, hideRates),
    'credex-invoice'
  )
}
