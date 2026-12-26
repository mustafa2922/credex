import { describe, expect, test } from 'vitest'
import { businessFieldErrors } from './business'

describe('businessFieldErrors', () => {
  test('accepts blank optional fields', () => {
    expect(
      businessFieldErrors({ businessName: '', businessAddress: '', businessPhone: '' })
    ).toEqual({})
  })

  test('reports name, address, and phone problems', () => {
    expect(
      businessFieldErrors({
        businessName: 'n'.repeat(101),
        businessAddress: 'a'.repeat(201),
        businessPhone: '0300abc'
      })
    ).toEqual({
      businessName: 'Business name must be at most 100 characters',
      businessAddress: 'Address must be at most 200 characters',
      businessPhone: 'Phone may only contain digits, spaces, and + - ( )'
    })
  })
})
