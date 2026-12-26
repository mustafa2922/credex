import type Database from 'better-sqlite3'
import { formatQuantityThousandths, formatRupees } from '../../../core/money'
import { invoiceStatementTotalPaisa } from '../../../core/payments'
import { formatPrintDate } from '../../../core/printDate'
import { pdfExportBasename } from '../../../core/folders'
import type { InvoiceDetail } from '../../../shared/invoices'
import type { ExportInvoicePdfResult } from '../../../shared/settings'
import { storedImageDataUri } from '../../files/images'
import { assertExportsDirWritable } from '../../paths'
import {
  escapeHtml,
  INVOICE_PAGE_SIDE,
  printAmountInWords,
  printDocHead,
  printFooterTemplate,
  printPartyMeta,
  renderPrintDocument
} from '../../printHtml'
import { saveHtmlPdf } from '../../printPdf'
import { getBusinessAddress, getBusinessName, getBusinessPhone } from '../settings/service'
import { getInvoice, getInvoicePreviousBalance } from './service'

function renderInvoiceHtml(
  invoice: InvoiceDetail,
  hideRates: boolean,
  business: { name: string; address: string; phone: string },
  previousBalance: number
): string {
  const invoiceNumber = invoice.number ?? 'Draft'
  const rateHeader = hideRates ? '' : '<th class="num">Rate</th>'
  const totalLabelSpan = hideRates ? 3 : 4
  const rows = invoice.lines
    .map((line, index) => {
      const image = line.image_path ? storedImageDataUri(line.image_path) : null
      const imageHtml = image ? `<img src="${image}" alt="" />` : ''
      const rateCell = hideRates
        ? ''
        : `<td class="num">${escapeHtml(formatRupees(line.rate))}</td>`
      const qty = `${formatQuantityThousandths(line.quantity)} ${line.unit_name}`
      return `<tr>
        <td class="idx">${index + 1}</td>
        <td class="item"><div class="item-line">${imageHtml}<span>${escapeHtml(line.name)}</span></div></td>
        <td class="num">${escapeHtml(qty)}</td>
        ${rateCell}
        <td class="num amount">${escapeHtml(formatRupees(line.total))}</td>
      </tr>`
    })
    .join('')
  const statementDue = invoiceStatementTotalPaisa(previousBalance, invoice.due)
  const paidLine =
    invoice.paid > 0
      ? `<div class="line paid"><span>Received against this invoice</span><span>${escapeHtml(formatRupees(invoice.paid))}</span></div>`
      : ''

  const body = `${printDocHead({
    business,
    title: 'INVOICE',
    subtitle: invoiceNumber
  })}
    ${printPartyMeta({
      partyLabel: 'Bill To:',
      name: invoice.client_name,
      phone: invoice.client_phone,
      facts: [
        { label: 'Invoice No.', value: invoiceNumber },
        { label: 'Invoice Date', value: formatPrintDate(invoice.invoice_date) },
        { label: 'Balance Due', value: formatRupees(statementDue), due: true }
      ]
    })}
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Item</th>
          <th class="num">Qty</th>
          ${rateHeader}
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr>
          <td colspan="${totalLabelSpan}">Total</td>
          <td class="num amount">${escapeHtml(formatRupees(invoice.total))}</td>
        </tr>
      </tfoot>
    </table>
    <section class="inv-totals">
      <div class="box">
        <div class="line"><span class="muted">Previous balance</span><span>${escapeHtml(formatRupees(previousBalance))}</span></div>
        <div class="line"><span class="muted">This invoice</span><span>${escapeHtml(formatRupees(invoice.total))}</span></div>
        ${paidLine}
        <div class="balance-due"><span class="label">Total</span><span class="value">${escapeHtml(formatRupees(statementDue))}</span></div>
      </div>
    </section>
    ${printAmountInWords(statementDue)}`

  return renderPrintDocument({
    title: invoiceNumber,
    invoice: true,
    runningHeader: {
      name: business.name,
      detail: `${invoice.client_name} · ${invoiceNumber} · ${formatPrintDate(invoice.invoice_date)}`
    },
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
  const invoiceNumber = invoice.number ?? 'Draft'
  return saveHtmlPdf(
    renderInvoiceHtml(
      invoice,
      hideRates,
      {
        name: getBusinessName(db),
        address: getBusinessAddress(db),
        phone: getBusinessPhone(db)
      },
      previousBalance
    ),
    dir,
    pdfExportBasename(invoice.number, hideRates),
    'credex-invoice',
    { footerTemplate: printFooterTemplate(invoiceNumber, INVOICE_PAGE_SIDE) }
  )
}
