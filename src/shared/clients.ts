export type ClientStatus = 'active' | 'inactive'

export type ClientInvoiceCounts = {
  /** Issued invoices only (drafts/voids excluded). */
  total: number
  paid: number
  partial: number
  unpaid: number
}

export type Client = {
  id: string
  name: string
  phone: string | null
  status: ClientStatus
  /** Sum of totals of open (unpaid/partial) issued invoices. */
  total_balance: number
  /** Sum of active payments on those open invoices. */
  paid: number
  /** Outstanding due: total_balance − paid. */
  balance: number
  /** Issued invoice counts by derived payment status. */
  invoice_counts: ClientInvoiceCounts
  created_at: string
  updated_at: string
}

export type ClientListStatus = ClientStatus | 'all'

export type ListClientsParams = {
  search?: string
  status?: ClientListStatus
}

export type ExportClientLedgerInput = {
  client_id: string
}
