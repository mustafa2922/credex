/** Shared phone rules for clients and business settings. */
export const PHONE_MAX = 20
export const PHONE_CHARS = /^[\d\s+\-()]*$/

export const PHONE_MAX_MESSAGE = `Phone must be at most ${PHONE_MAX} characters`
export const PHONE_CHARS_MESSAGE = 'Phone may only contain digits, spaces, and + - ( )'

/** Error for a phone value, or `null` when it is blank or valid. */
export function phoneValidationError(phone: string): string | null {
  const trimmed = phone.trim()
  if (trimmed.length > PHONE_MAX) return PHONE_MAX_MESSAGE
  if (trimmed && !PHONE_CHARS.test(trimmed)) return PHONE_CHARS_MESSAGE
  return null
}
