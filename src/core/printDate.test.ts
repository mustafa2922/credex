import { describe, expect, test } from 'vitest'
import { formatPrintDate, localIsoDate } from './printDate'

describe('formatPrintDate', () => {
  test('formats a valid date as a short or long print date', () => {
    expect(formatPrintDate('2026-11-16')).toBe('16 Nov 2026')
    expect(formatPrintDate('2026-11-16', 'long')).toBe('16 November 2026')
    expect(formatPrintDate('2026-01-06')).toBe('6 Jan 2026')
    expect(formatPrintDate(' 2026-03-01 ')).toBe('1 Mar 2026')
  })

  test('returns values that are not a calendar date unchanged', () => {
    expect(formatPrintDate('16 Nov 2026')).toBe('16 Nov 2026')
    expect(formatPrintDate('2026-13-01')).toBe('2026-13-01')
    expect(formatPrintDate('2026-00-10')).toBe('2026-00-10')
    expect(formatPrintDate('')).toBe('')
  })
})

describe('localIsoDate', () => {
  test('uses the local calendar day', () => {
    expect(localIsoDate(new Date(2026, 10, 16, 23, 30))).toBe('2026-11-16')
    expect(localIsoDate(new Date(2026, 0, 6))).toBe('2026-01-06')
  })
})
