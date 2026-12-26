import { z } from 'zod'
import { PHONE_CHARS, PHONE_CHARS_MESSAGE, PHONE_MAX, PHONE_MAX_MESSAGE } from '../core/phone'

/** Optional phone text: trimmed, length-capped, and limited to phone characters. */
export const phoneInputSchema = z
  .string()
  .trim()
  .max(PHONE_MAX, PHONE_MAX_MESSAGE)
  .regex(PHONE_CHARS, PHONE_CHARS_MESSAGE)
