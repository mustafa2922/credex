import { describe, expect, test } from 'vitest'
import {
  allocateOldestFirst,
  assertPaymentWithinDue,
  clientBalancePaisa,
  clientOpenBalancesPaisa,
  invoiceDuePaisa,
  invoicePaidAndDue,
  invoicePreviousBalancePaisa,
  invoiceStatementTotalPaisa,
  paymentStatusFromAmounts,
  sumActivePaymentsPaisa,
  sumPaisa,
  type AllocatableInvoice
} from './payments'

describe('sumActivePaymentsPaisa', () => {
  test('sums active payment amounts', () => {
    expect(sumActivePaymentsPaisa([])).toBe(0)
    expect(sumActivePaymentsPaisa([100, 250])).toBe(350)
  })

  test('rejects non-positive amounts', () => {
    expect(() => sumActivePaymentsPaisa([0])).toThrow(/greater than zero/)
    expect(() => sumActivePaymentsPaisa([-1])).toThrow(/greater than zero/)
  })
})

describe('invoice paid and due', () => {
  test('partial payment leaves a positive due', () => {
    expect(invoiceDuePaisa(10_000, 2_500)).toBe(7_500)
    expect(paymentStatusFromAmounts(10_000, 2_500)).toBe('partial')
    expect(invoicePaidAndDue('issued', 10_000, 2_500)).toEqual({
      paid: 2_500,
      due: 7_500,
      paymentStatus: 'partial'
    })
  })

  test('full payment clears the due', () => {
    expect(invoiceDuePaisa(10_000, 10_000)).toBe(0)
    expect(paymentStatusFromAmounts(10_000, 10_000)).toBe('paid')
    expect(invoicePaidAndDue('issued', 10_000, 10_000)).toEqual({
      paid: 10_000,
      due: 0,
      paymentStatus: 'paid'
    })
  })

  test('overpayment still reports due as zero and status paid', () => {
    expect(invoiceDuePaisa(10_000, 12_000)).toBe(0)
    expect(paymentStatusFromAmounts(10_000, 12_000)).toBe('paid')
  })

  test('draft and void invoices are not payable', () => {
    expect(invoicePaidAndDue('draft', 10_000, 0)).toEqual({
      paid: 0,
      due: 0,
      paymentStatus: 'unpaid'
    })
    expect(invoicePaidAndDue('void', 10_000, 5_000)).toEqual({
      paid: 0,
      due: 0,
      paymentStatus: 'unpaid'
    })
  })
})

describe('assertPaymentWithinDue', () => {
  test('rejects a payment that exceeds the current due', () => {
    expect(() => assertPaymentWithinDue(7_501, 7_500)).toThrow(/exceeds the invoice due/)
  })

  test('accepts a payment within the current due', () => {
    expect(() => assertPaymentWithinDue(7_500, 7_500)).not.toThrow()
    expect(() => assertPaymentWithinDue(1, 7_500)).not.toThrow()
  })

  test('rejects a non-positive payment amount', () => {
    expect(() => assertPaymentWithinDue(0, 100)).toThrow(/greater than zero/)
  })
})

describe('void restores due', () => {
  test('removing a voided payment from the active sum restores due', () => {
    const total = 10_000
    const before = invoicePaidAndDue('issued', total, sumActivePaymentsPaisa([4_000, 3_000]))
    expect(before).toEqual({ paid: 7_000, due: 3_000, paymentStatus: 'partial' })

    // Void the 3_000 payment: only 4_000 remains active.
    const after = invoicePaidAndDue('issued', total, sumActivePaymentsPaisa([4_000]))
    expect(after).toEqual({ paid: 4_000, due: 6_000, paymentStatus: 'partial' })
  })
})

describe('clientBalancePaisa', () => {
  test('equals total issued minus total active payments across invoices', () => {
    // Client has two issued invoices: 10_000 and 5_000.
    // Active payments: 4_000 on the first, 5_000 on the second.
    const dues = [invoiceDuePaisa(10_000, 4_000), invoiceDuePaisa(5_000, 5_000)]
    expect(dues).toEqual([6_000, 0])
    expect(clientBalancePaisa(dues)).toBe(6_000)

    const totalIssued = 10_000 + 5_000
    const totalActivePayments = 4_000 + 5_000
    expect(clientBalancePaisa(dues)).toBe(totalIssued - totalActivePayments)
  })
})

describe('invoicePreviousBalancePaisa', () => {
  test('sums dues of other issued invoices and ignores fully paid ones', () => {
    const otherPartial = invoiceDuePaisa(10_000, 4_000)
    const otherPaid = invoiceDuePaisa(5_000, 5_000)
    const otherUnpaid = invoiceDuePaisa(3_000, 0)
    expect(invoicePreviousBalancePaisa([otherPartial, otherPaid, otherUnpaid])).toBe(9_000)
  })

  test('excludes the printed invoice due from the client balance', () => {
    const otherDues = [6_000, 2_000]
    const thisDue = 4_000
    expect(invoicePreviousBalancePaisa(otherDues)).toBe(8_000)
    expect(invoicePreviousBalancePaisa(otherDues)).toBe(
      clientBalancePaisa([...otherDues, thisDue]) - thisDue
    )
  })

  test('is zero when the client has no other open invoices', () => {
    expect(invoicePreviousBalancePaisa([])).toBe(0)
    expect(invoicePreviousBalancePaisa([0, 0])).toBe(0)
  })
})

describe('invoiceStatementTotalPaisa', () => {
  test('adds previous balance and current charges', () => {
    expect(invoiceStatementTotalPaisa(8_000, 4_000)).toBe(12_000)
  })

  test('equals current charges when there is no previous balance', () => {
    expect(invoiceStatementTotalPaisa(0, 4_000)).toBe(4_000)
  })

  test('equals previous balance when current charges are zero', () => {
    expect(invoiceStatementTotalPaisa(8_000, 0)).toBe(8_000)
  })
})

describe('clientOpenBalancesPaisa', () => {
  test('sums open invoice totals, payments on those invoices, and outstanding dues', () => {
    const unpaid = invoicePaidAndDue('issued', 10_000, 0)
    const partial = invoicePaidAndDue('issued', 8_000, 3_000)
    const paid = invoicePaidAndDue('issued', 5_000, 5_000)

    expect(
      clientOpenBalancesPaisa([
        { total: 10_000, paid: unpaid.paid, due: unpaid.due, paymentStatus: unpaid.paymentStatus },
        {
          total: 8_000,
          paid: partial.paid,
          due: partial.due,
          paymentStatus: partial.paymentStatus
        },
        { total: 5_000, paid: paid.paid, due: paid.due, paymentStatus: paid.paymentStatus }
      ])
    ).toEqual({
      totalBalance: 18_000,
      paid: 3_000,
      outstanding: 15_000
    })
  })

  test('excludes fully paid invoices so paid cannot exceed open totals', () => {
    const paid = invoicePaidAndDue('issued', 12_000, 12_000)
    const unpaid = invoicePaidAndDue('issued', 4_000, 0)
    const open = clientOpenBalancesPaisa([
      { total: 12_000, paid: paid.paid, due: paid.due, paymentStatus: paid.paymentStatus },
      { total: 4_000, paid: unpaid.paid, due: unpaid.due, paymentStatus: unpaid.paymentStatus }
    ])
    expect(open).toEqual({ totalBalance: 4_000, paid: 0, outstanding: 4_000 })
    expect(open.paid).toBeLessThanOrEqual(open.totalBalance)
    expect(open.outstanding).toBe(open.totalBalance - open.paid)
  })

  test('returns zeros when the client has no open invoices', () => {
    expect(clientOpenBalancesPaisa([])).toEqual({
      totalBalance: 0,
      paid: 0,
      outstanding: 0
    })
    const paid = invoicePaidAndDue('issued', 7_000, 7_000)
    expect(
      clientOpenBalancesPaisa([
        { total: 7_000, paid: paid.paid, due: paid.due, paymentStatus: paid.paymentStatus }
      ])
    ).toEqual({ totalBalance: 0, paid: 0, outstanding: 0 })
  })

  test('void restoring due puts the invoice back into open balances', () => {
    const beforeVoid = invoicePaidAndDue('issued', 10_000, 10_000)
    expect(
      clientOpenBalancesPaisa([
        {
          total: 10_000,
          paid: beforeVoid.paid,
          due: beforeVoid.due,
          paymentStatus: beforeVoid.paymentStatus
        }
      ])
    ).toEqual({ totalBalance: 0, paid: 0, outstanding: 0 })

    const afterVoid = invoicePaidAndDue('issued', 10_000, 4_000)
    expect(
      clientOpenBalancesPaisa([
        {
          total: 10_000,
          paid: afterVoid.paid,
          due: afterVoid.due,
          paymentStatus: afterVoid.paymentStatus
        }
      ])
    ).toEqual({ totalBalance: 10_000, paid: 4_000, outstanding: 6_000 })
  })
})

describe('sumPaisa', () => {
  test('sums non-negative paisa amounts', () => {
    expect(sumPaisa([])).toBe(0)
    expect(sumPaisa([100, 250, 0])).toBe(350)
  })

  test('rejects negative amounts', () => {
    expect(() => sumPaisa([-1])).toThrow(/invalid/)
  })
})

describe('allocateOldestFirst', () => {
  const invoices: AllocatableInvoice[] = [
    { id: 'c', number: 'INV-0003', date: '2026-03-01', due: 3_000 },
    { id: 'a', number: 'INV-0001', date: '2026-01-01', due: 5_000 },
    { id: 'b', number: 'INV-0002', date: '2026-02-01', due: 4_000 }
  ]

  test('partial payment against a single invoice', () => {
    expect(
      allocateOldestFirst([{ id: 'a', number: 'INV-0001', date: '2026-01-01', due: 5_000 }], 2_000)
    ).toEqual([{ invoiceId: 'a', amount: 2_000 }])
  })

  test('exact fill of one invoice', () => {
    expect(
      allocateOldestFirst([{ id: 'a', number: 'INV-0001', date: '2026-01-01', due: 5_000 }], 5_000)
    ).toEqual([{ invoiceId: 'a', amount: 5_000 }])
  })

  test('spills across three invoices oldest first', () => {
    expect(allocateOldestFirst(invoices, 10_000)).toEqual([
      { invoiceId: 'a', amount: 5_000 },
      { invoiceId: 'b', amount: 4_000 },
      { invoiceId: 'c', amount: 1_000 }
    ])
  })

  test('rejects amount greater than receivable', () => {
    expect(() => allocateOldestFirst(invoices, 12_001)).toThrow(/exceeds receivable/)
  })

  test('orders by date then number', () => {
    const sameDay: AllocatableInvoice[] = [
      { id: 'y', number: 'INV-0010', date: '2026-01-15', due: 1_000 },
      { id: 'x', number: 'INV-0009', date: '2026-01-15', due: 2_000 },
      { id: 'z', number: 'INV-0008', date: '2026-01-10', due: 3_000 }
    ]
    expect(allocateOldestFirst(sameDay, 6_000)).toEqual([
      { invoiceId: 'z', amount: 3_000 },
      { invoiceId: 'x', amount: 2_000 },
      { invoiceId: 'y', amount: 1_000 }
    ])
  })

  test('selected-invoice cap rejects amount above that due', () => {
    expect(() =>
      allocateOldestFirst([{ id: 'a', number: 'INV-0001', date: '2026-01-01', due: 5_000 }], 5_001)
    ).toThrow(/exceeds receivable/)
  })
})
