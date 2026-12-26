import { phoneValidationError } from './phone'

export const BUSINESS_NAME_MAX = 100
export const BUSINESS_ADDRESS_MAX = 200

export const BUSINESS_NAME_MAX_MESSAGE = `Business name must be at most ${BUSINESS_NAME_MAX} characters`
export const BUSINESS_ADDRESS_MAX_MESSAGE = `Address must be at most ${BUSINESS_ADDRESS_MAX} characters`

export type BusinessFieldErrors = {
  businessName?: string
  businessAddress?: string
  businessPhone?: string
}

/** Field errors for Settings business details. Empty object means valid. */
export function businessFieldErrors(input: {
  businessName: string
  businessAddress: string
  businessPhone: string
}): BusinessFieldErrors {
  const errors: BusinessFieldErrors = {}
  const businessName = input.businessName.trim()
  const businessAddress = input.businessAddress.trim()
  const businessPhone = input.businessPhone.trim()

  if (businessName.length > BUSINESS_NAME_MAX) {
    errors.businessName = BUSINESS_NAME_MAX_MESSAGE
  }
  if (businessAddress.length > BUSINESS_ADDRESS_MAX) {
    errors.businessAddress = BUSINESS_ADDRESS_MAX_MESSAGE
  }
  const phoneError = phoneValidationError(businessPhone)
  if (phoneError) errors.businessPhone = phoneError
  return errors
}
