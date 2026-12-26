import { describe, expect, test } from 'vitest'
import { phoneValidationError } from './phone'

describe('phoneValidationError', () => {
  test('allows blank and typical phone characters', () => {
    expect(phoneValidationError('')).toBeNull()
    expect(phoneValidationError('  +92 (300) 123-4567  ')).toBeNull()
  })

  test('rejects overlong or invalid characters', () => {
    expect(phoneValidationError('1'.repeat(21))).toBe('Phone must be at most 20 characters')
    expect(phoneValidationError('0300abc')).toBe(
      'Phone may only contain digits, spaces, and + - ( )'
    )
  })
})
