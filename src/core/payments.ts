// Invoice payment totals are integer paisa. Paid status is derived, never stored.

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER)

export type PaymentStatus = 'unpaid' | 'partial' | 'paid'

function assertSafeInteger(value: number, message: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(message)
}

/** Sum of active payment amounts. Voided payments are not included by the caller. */
export function sumActivePaymentsPaisa(amounts: readonly number[]): number {
  let sum = 0n
  for (const amount of amounts) {
    assertSafeInteger(amount, 'Payment amount is invalid')
    if (amount <= 0) throw new Error('Payment amount must be greater than zero')
    sum += BigInt(amount)
  }
  if (sum > MAX_SAFE) throw new Error('Payments total is too large')
  return Number(sum)
}

/** Due amount for an issued invoice. Never negative. */
export function invoiceDuePaisa(totalPaisa: number, paidPaisa: number): number {
  assertSafeInteger(totalPaisa, 'Invoice total is invalid')
  assertSafeInteger(paidPaisa, 'Paid amount is invalid')
  if (totalPaisa < 0) throw new Error('Invoice total is invalid')
  if (paidPaisa < 0) throw new Error('Paid amount is invalid')
  return Math.max(0, totalPaisa - paidPaisa)
}

/** Derived payment status from total and paid. */
export function paymentStatusFromAmounts(totalPaisa: number, paidPaisa: number): PaymentStatus {
  assertSafeInteger(totalPaisa, 'Invoice total is invalid')
  assertSafeInteger(paidPaisa, 'Paid amount is invalid')
  if (totalPaisa < 0) throw new Error('Invoice total is invalid')
  if (paidPaisa < 0) throw new Error('Paid amount is invalid')
  if (paidPaisa <= 0) return 'unpaid'
  if (paidPaisa >= totalPaisa) return 'paid'
  return 'partial'
}

/**
 * Paid/due for an invoice. Draft and void invoices are not payable:
 * paid and due are always 0.
 */
export function invoicePaidAndDue(
  status: 'draft' | 'issued' | 'void',
  totalPaisa: number,
  activePaymentsSum: number
): { paid: number; due: number; paymentStatus: PaymentStatus } {
  assertSafeInteger(totalPaisa, 'Invoice total is invalid')
  assertSafeInteger(activePaymentsSum, 'Paid amount is invalid')
  if (totalPaisa < 0) throw new Error('Invoice total is invalid')
  if (activePaymentsSum < 0) throw new Error('Paid amount is invalid')

  if (status !== 'issued') {
    return { paid: 0, due: 0, paymentStatus: 'unpaid' }
  }

  const paid = activePaymentsSum
  const due = invoiceDuePaisa(totalPaisa, paid)
  return {
    paid,
    due,
    paymentStatus: paymentStatusFromAmounts(totalPaisa, paid)
  }
}

/** Reject a payment that is not a positive amount within the current due. */
export function assertPaymentWithinDue(amountPaisa: number, duePaisa: number): void {
  assertSafeInteger(amountPaisa, 'Payment amount is invalid')
  assertSafeInteger(duePaisa, 'Due amount is invalid')
  if (amountPaisa <= 0) throw new Error('Amount must be greater than zero')
  if (duePaisa < 0) throw new Error('Due amount is invalid')
  if (amountPaisa > duePaisa) {
    throw new Error('Amount exceeds the invoice due')
  }
}

/** Client balance is the sum of dues across the client's issued invoices. */
export function clientBalancePaisa(invoiceDues: readonly number[]): number {
  let sum = 0n
  for (const due of invoiceDues) {
    assertSafeInteger(due, 'Due amount is invalid')
    if (due < 0) throw new Error('Due amount is invalid')
    sum += BigInt(due)
  }
  if (sum > MAX_SAFE) throw new Error('Client balance is too large')
  return Number(sum)
}

/**
 * Previous balance for an invoice (PDF / create screen): sum of dues on the
 * client's other issued invoices. Fully paid invoices (due 0) add nothing.
 * The current invoice is excluded by the caller.
 */
export function invoicePreviousBalancePaisa(otherIssuedDues: readonly number[]): number {
  return clientBalancePaisa(otherIssuedDues)
}

/**
 * Statement total / due on the invoice create screen and PDF:
 * previous balance plus this invoice's current charges or remaining due.
 */
export function invoiceStatementTotalPaisa(previousBalance: number, currentAmount: number): number {
  return sumPaisa([previousBalance, currentAmount])
}

export type ClientOpenInvoiceSlice = {
  total: number
  paid: number
  due: number
  paymentStatus: PaymentStatus
}

export type ClientOpenBalances = {
  totalBalance: number
  paid: number
  outstanding: number
}

function addPaisa(sum: bigint, amount: number, message: string): bigint {
  assertSafeInteger(amount, message)
  if (amount < 0) throw new Error(message)
  return sum + BigInt(amount)
}

function paisaTotal(sum: bigint, message: string): number {
  if (sum > MAX_SAFE) throw new Error(message)
  return Number(sum)
}

/**
 * Open-invoice balances for one client.
 * Total balance is the sum of open (unpaid/partial) issued invoice totals.
 * Paid is the sum of active payments on those open invoices.
 * Outstanding is total balance − paid, matching the sum of open dues.
 * Fully paid invoices and their payments are excluded.
 */
export function clientOpenBalancesPaisa(
  invoices: readonly ClientOpenInvoiceSlice[]
): ClientOpenBalances {
  let totalBalance = 0n
  let paid = 0n
  let outstanding = 0n

  for (const invoice of invoices) {
    assertSafeInteger(invoice.total, 'Invoice total is invalid')
    assertSafeInteger(invoice.paid, 'Paid amount is invalid')
    assertSafeInteger(invoice.due, 'Due amount is invalid')
    if (invoice.total < 0) throw new Error('Invoice total is invalid')
    if (invoice.paid < 0) throw new Error('Paid amount is invalid')
    if (invoice.due < 0) throw new Error('Due amount is invalid')
    if (invoice.paymentStatus === 'paid' || invoice.due <= 0) continue

    totalBalance = addPaisa(totalBalance, invoice.total, 'Invoice total is invalid')
    paid = addPaisa(paid, invoice.paid, 'Paid amount is invalid')
    outstanding = addPaisa(outstanding, invoice.due, 'Due amount is invalid')
  }

  return {
    totalBalance: paisaTotal(totalBalance, 'Client balance is too large'),
    paid: paisaTotal(paid, 'Client balance is too large'),
    outstanding: paisaTotal(outstanding, 'Client balance is too large')
  }
}

/** Sum non-negative paisa amounts. */
export function sumPaisa(amounts: readonly number[]): number {
  let sum = 0n
  for (const amount of amounts) {
    sum = addPaisa(sum, amount, 'Amount is invalid')
  }
  return paisaTotal(sum, 'Amount is too large')
}

export type AllocatableInvoice = {
  id: string
  number: string
  date: string
  due: number
}

export type PaymentAllocation = {
  invoiceId: string
  amount: number
}

/**
 * Allocate a payment across invoices oldest-first (invoice_date, then number).
 * Amount and dues are integer paisa. Rejects amount that exceeds total due.
 */
export function allocateOldestFirst(
  invoices: readonly AllocatableInvoice[],
  amount: number
): PaymentAllocation[] {
  assertSafeInteger(amount, 'Payment amount is invalid')
  if (amount <= 0) throw new Error('Amount must be greater than zero')

  let receivable = 0n
  for (const invoice of invoices) {
    assertSafeInteger(invoice.due, 'Due amount is invalid')
    if (invoice.due < 0) throw new Error('Due amount is invalid')
    receivable += BigInt(invoice.due)
  }
  if (BigInt(amount) > receivable) {
    throw new Error('Amount exceeds receivable')
  }

  const ordered = [...invoices].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1
    if (a.number !== b.number) return a.number < b.number ? -1 : 1
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })

  let remaining = amount
  const allocations: PaymentAllocation[] = []
  for (const invoice of ordered) {
    if (remaining <= 0) break
    if (invoice.due <= 0) continue
    const applied = Math.min(remaining, invoice.due)
    allocations.push({ invoiceId: invoice.id, amount: applied })
    remaining -= applied
  }

  if (remaining !== 0 || allocations.length === 0) {
    throw new Error('Amount exceeds receivable')
  }
  return allocations
}
