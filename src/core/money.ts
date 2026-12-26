// Rates and totals are integer paisa. Quantity is integer thousandths.
// Line total rounds half up: (rate_paisa * quantity_thousandths) / 1000.

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER)

function assertSafeInteger(value: number, message: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(message)
}

function scaledInteger(text: string, fractionDigits: number): bigint {
  const [whole, fraction = ''] = text.split('.')
  return BigInt(whole + fraction.padEnd(fractionDigits, '0'))
}

/** Strip thousand separators from a typed rupee amount. */
export function stripAmountCommas(input: string): string {
  return input.replace(/,/g, '')
}

/**
 * Pakistani / South Asian grouping: thousands, then lakhs, then crores.
 * e.g. 1,000 · 10,000 · 1,00,000 · 10,00,000 · 1,00,00,000
 */
export function formatPakistaniGroupedDigits(digits: string): string {
  if (!digits) return ''
  if (digits.length <= 3) return digits
  const lastThree = digits.slice(-3)
  const head = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')
  return `${head},${lastThree}`
}

/**
 * Format a typed rupee amount with Pakistani thousand separators while typing.
 * Keeps at most one decimal point and up to 2 fraction digits.
 */
export function formatAmountInput(input: string): string {
  const cleaned = stripAmountCommas(input).replace(/[^\d.]/g, '')
  if (!cleaned) return ''

  const dot = cleaned.indexOf('.')
  const hasDot = dot !== -1
  let wholeDigits = (hasDot ? cleaned.slice(0, dot) : cleaned).replace(/\D/g, '')
  const fraction = hasDot
    ? cleaned
        .slice(dot + 1)
        .replace(/\D/g, '')
        .slice(0, 2)
    : ''

  if (!wholeDigits && !hasDot) return ''
  if (!wholeDigits) wholeDigits = '0'
  if (wholeDigits.length > 1) wholeDigits = wholeDigits.replace(/^0+/, '') || '0'

  const whole = formatPakistaniGroupedDigits(wholeDigits)
  if (!hasDot) return whole
  return fraction.length > 0 ? `${whole}.${fraction}` : `${whole}.`
}

/** Parse a rupee amount with up to 2 decimal places into paisa. */
export function parseRatePaisa(input: string): number {
  const text = stripAmountCommas(input).trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    throw new Error('Rate must be a number with up to 2 decimal places')
  }
  const paisa = scaledInteger(text, 2)
  if (paisa > MAX_SAFE) throw new Error('Rate is too large')
  return Number(paisa)
}

/** Parse a rupee amount, or `null` when the text is blank or invalid. */
export function parseRatePaisaOrNull(input: string): number | null {
  try {
    if (!input.trim()) return null
    return parseRatePaisa(input)
  } catch {
    return null
  }
}

/** Parse a quantity with up to 3 decimal places into thousandths. Must be > 0. */
export function parseQuantityThousandths(input: string): number {
  const text = input.trim()
  if (!/^\d+(?:\.\d{1,3})?$/.test(text)) {
    throw new Error('Quantity must be a number with up to 3 decimal places')
  }
  const thousandths = scaledInteger(text, 3)
  if (thousandths === 0n) throw new Error('Quantity must be greater than zero')
  if (thousandths > MAX_SAFE) throw new Error('Quantity is too large')
  return Number(thousandths)
}

/** Round half up (rate_paisa * quantity_thousandths / 1000) using integer math. */
export function lineTotalPaisa(ratePaisa: number, quantityThousandths: number): number {
  assertSafeInteger(ratePaisa, 'Rate must be zero or greater')
  assertSafeInteger(quantityThousandths, 'Quantity must be greater than zero')
  if (ratePaisa < 0) throw new Error('Rate must be zero or greater')
  if (quantityThousandths <= 0) throw new Error('Quantity must be greater than zero')

  const product = BigInt(ratePaisa) * BigInt(quantityThousandths)
  const quotient = product / 1000n
  const remainder = product % 1000n
  const total = remainder >= 500n ? quotient + 1n : quotient
  if (total > MAX_SAFE) throw new Error('Line total is too large')
  return Number(total)
}

/** Sum line totals. An invoice with no lines totals 0. */
export function invoiceTotalPaisa(lineTotals: readonly number[]): number {
  let sum = 0n
  for (const total of lineTotals) {
    assertSafeInteger(total, 'Line total is invalid')
    if (total < 0) throw new Error('Line total is invalid')
    sum += BigInt(total)
  }
  if (sum > MAX_SAFE) throw new Error('Invoice total is too large')
  return Number(sum)
}

export type PaisaParts = {
  sign: '' | '-'
  /** Grouped whole rupees (no decimal). */
  whole: string
  /** Always two digits. */
  fraction: string
}

/** Split paisa into sign / whole / fraction for styled money display. */
export function formatPaisaParts(paisa: number): PaisaParts {
  assertSafeInteger(paisa, 'Amount is invalid')
  const negative = paisa < 0
  const value = negative ? -BigInt(paisa) : BigInt(paisa)
  return {
    sign: negative ? '-' : '',
    whole: formatPakistaniGroupedDigits((value / 100n).toString()),
    fraction: (value % 100n).toString().padStart(2, '0')
  }
}

/** Format paisa as rupees with Pakistani grouping and 2 decimal places. */
export function formatPaisa(paisa: number): string {
  const { sign, whole, fraction } = formatPaisaParts(paisa)
  return `${sign}${whole}.${fraction}`
}

/** Format paisa for display, prefixed with Rs. */
export function formatRupees(paisa: number): string {
  return `Rs ${formatPaisa(paisa)}`
}

const BELOW_TWENTY = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen'
] as const

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety'
] as const

const INDIAN_SCALES: ReadonlyArray<readonly [bigint, string]> = [
  [100_000_000_000n, 'kharab'],
  [1_000_000_000n, 'arab'],
  [10_000_000n, 'crore'],
  [100_000n, 'lakh'],
  [1_000n, 'thousand']
]

function belowHundred(value: number): string {
  if (value < 20) return BELOW_TWENTY[value]
  const tens = TENS[Math.floor(value / 10)]
  const ones = value % 10
  return ones ? `${tens}-${BELOW_TWENTY[ones]}` : tens
}

function belowThousand(value: number): string {
  const hundreds = Math.floor(value / 100)
  const rest = value % 100
  if (hundreds && rest) return `${BELOW_TWENTY[hundreds]} hundred ${belowHundred(rest)}`
  if (hundreds) return `${BELOW_TWENTY[hundreds]} hundred`
  return belowHundred(rest)
}

/** Whole-number words in Pakistani thousand / lakh / crore / arab / kharab scale. */
function indianCardinal(value: bigint): string {
  if (value === 0n) return 'zero'
  const parts: string[] = []
  let rest = value
  for (const [scale, name] of INDIAN_SCALES) {
    const count = rest / scale
    if (count > 0n) {
      parts.push(`${indianCardinal(count)} ${name}`)
      rest %= scale
    }
  }
  if (rest > 0n) parts.push(belowThousand(Number(rest)))
  return parts.join(' ')
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Format paisa in English words using lakh / crore grouping.
 * e.g. 4,32,096.00 → "Four lakh thirty-two thousand ninety-six rupees"
 */
export function formatRupeesInWords(paisa: number): string {
  assertSafeInteger(paisa, 'Amount is invalid')
  const negative = paisa < 0
  const value = negative ? -BigInt(paisa) : BigInt(paisa)
  const rupees = value / 100n
  const fraction = Number(value % 100n)

  let text: string
  if (rupees === 0n && fraction === 0) {
    text = 'Zero rupees'
  } else if (rupees === 0n) {
    text = `${capitalize(belowHundred(fraction))} paisa`
  } else {
    const unit = rupees === 1n ? 'rupee' : 'rupees'
    text = `${capitalize(indianCardinal(rupees))} ${unit}`
    if (fraction > 0) text += ` and ${belowHundred(fraction)} paisa`
  }

  if (!negative) return text
  return `Minus ${text.charAt(0).toLowerCase()}${text.slice(1)}`
}

export type InvoiceAmountInWords = {
  lead: string
  paisa: string | null
  tail: string
}

/**
 * Invoice PDF amount-in-words parts.
 * e.g. 2,47,56,587.64 → lead "Two crore … eighty-seven", paisa "and sixty-four paisa", tail "only"
 */
export function formatInvoiceAmountInWords(paisa: number): InvoiceAmountInWords {
  assertSafeInteger(paisa, 'Amount is invalid')
  const negative = paisa < 0
  const value = negative ? -BigInt(paisa) : BigInt(paisa)
  const rupees = value / 100n
  const fraction = Number(value % 100n)

  let lead = ''
  let paisaWords: string | null = null
  if (rupees === 0n && fraction === 0) {
    lead = 'zero'
  } else if (rupees === 0n) {
    paisaWords = `${belowHundred(fraction)} paisa`
  } else {
    lead = indianCardinal(rupees)
    if (fraction > 0) paisaWords = `and ${belowHundred(fraction)} paisa`
  }

  if (lead) lead = capitalize(lead)
  if (negative) {
    if (lead) lead = `Minus ${lead.charAt(0).toLowerCase()}${lead.slice(1)}`
    else if (paisaWords) paisaWords = `minus ${paisaWords}`
  }

  return { lead, paisa: paisaWords, tail: 'only' }
}

/** Format thousandths for an input or a quantity column. Trailing zeros are dropped. */
export function formatQuantityThousandths(thousandths: number): string {
  assertSafeInteger(thousandths, 'Quantity is invalid')
  if (thousandths < 0) throw new Error('Quantity is invalid')
  const value = BigInt(thousandths)
  const whole = (value / 1000n).toString()
  const fraction = value % 1000n
  if (fraction === 0n) return whole
  return `${whole}.${fraction.toString().padStart(3, '0').replace(/0+$/, '')}`
}

/** Format paisa as a rupee input with 2 decimal places and no thousands separator. */
export function formatRatePaisa(paisa: number): string {
  assertSafeInteger(paisa, 'Rate is invalid')
  if (paisa < 0) throw new Error('Rate is invalid')
  const value = BigInt(paisa)
  const fraction = (value % 100n).toString().padStart(2, '0')
  return `${(value / 100n).toString()}.${fraction}`
}
