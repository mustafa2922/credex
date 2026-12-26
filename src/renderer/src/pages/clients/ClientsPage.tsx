import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { PHONE_MAX, phoneValidationError } from '../../../../core/phone'
import type { Client, ClientInvoiceCounts, ClientListStatus } from '../../../../shared/clients'
import { ipcErrorMessage } from '../../../../shared/ipcError'
import { Icon } from '@renderer/components/icons/Icon'
import { Page } from '@renderer/components/layout/Page'
import { AlertToast, type AlertAction, type AlertTone } from '@renderer/components/ui/AlertToast'
import { Button } from '@renderer/components/ui/Button'
import { Money } from '@renderer/components/ui/Money'
import { Modal } from '@renderer/components/ui/Modal'
import { Pagination } from '@renderer/components/ui/Pagination'
import { SearchableSelect } from '@renderer/components/ui/SearchableSelect'
import { useTablePagination } from '@renderer/hooks/useTablePagination'
import styles from './ClientsPage.module.css'

type AlertState = {
  id: number
  title: string
  message: string
  tone: AlertTone
  actions?: AlertAction[]
}

type FormErrors = {
  name?: string
  phone?: string
  form?: string
}

type ClientFormModalProps = {
  title: string
  initialName: string
  initialPhone: string
  busy: boolean
  onClose: () => void
  onSubmit: (name: string, phone: string) => Promise<void>
}

type TipPoint = { top: number; left: number }

function InvoiceCountsCell({ counts }: { counts: ClientInvoiceCounts }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const [tip, setTip] = useState<TipPoint | null>(null)

  function show(): void {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    setTip({ top: rect.top - 8, left: rect.left + rect.width / 2 })
  }

  function hide(): void {
    setTip(null)
  }

  const label = `${counts.total} issued invoices: ${counts.paid} paid, ${counts.partial} partial, ${counts.unpaid} unpaid`

  return (
    <>
      <span
        ref={ref}
        className={styles.invoiceTotal}
        tabIndex={0}
        aria-label={label}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {counts.total}
      </span>
      {tip ? (
        <div
          className={styles.invoiceTooltip}
          style={{ top: tip.top, left: tip.left }}
          role="tooltip"
        >
          <div className={styles.invoiceTooltipTitle}>Issued</div>
          <div className={styles.invoiceTooltipRow}>
            <span className={styles.invoiceTooltipKey}>
              <i className={`${styles.dot} ${styles.dotPaid}`} />
              Paid
            </span>
            <strong>{counts.paid}</strong>
          </div>
          <div className={styles.invoiceTooltipRow}>
            <span className={styles.invoiceTooltipKey}>
              <i className={`${styles.dot} ${styles.dotPartial}`} />
              Partial
            </span>
            <strong>{counts.partial}</strong>
          </div>
          <div className={styles.invoiceTooltipRow}>
            <span className={styles.invoiceTooltipKey}>
              <i className={`${styles.dot} ${styles.dotUnpaid}`} />
              Unpaid
            </span>
            <strong>{counts.unpaid}</strong>
          </div>
        </div>
      ) : null}
    </>
  )
}

function validateClientForm(name: string, phone: string): FormErrors {
  const errors: FormErrors = {}
  const trimmedName = name.trim()
  if (!trimmedName) {
    errors.name = 'Name is required'
  } else if (trimmedName.length > 100) {
    errors.name = 'Name must be at most 100 characters'
  }
  const phoneError = phoneValidationError(phone)
  if (phoneError) errors.phone = phoneError
  return errors
}

function ClientFormModal({
  title,
  initialName,
  initialPhone,
  busy,
  onClose,
  onSubmit
}: ClientFormModalProps): React.JSX.Element {
  const [name, setName] = useState(initialName)
  const [phone, setPhone] = useState(initialPhone)
  const [errors, setErrors] = useState<FormErrors>({})

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault()
    const next = validateClientForm(name, phone)
    if (next.name || next.phone) {
      setErrors(next)
      return
    }
    setErrors({})
    try {
      await onSubmit(name, phone)
    } catch (error) {
      setErrors({ form: ipcErrorMessage(error) })
    }
  }

  return (
    <Modal labelledBy="client-form-title" busy={busy} onClose={onClose}>
      <h2 id="client-form-title" className={styles.modalTitle}>
        {title}
      </h2>
      <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} noValidate>
        <label className={styles.field}>
          <span className={styles.label}>Name</span>
          <input
            className={errors.name ? styles.inputInvalid : styles.input}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            disabled={busy}
          />
          {errors.name ? <span className={styles.fieldError}>{errors.name}</span> : null}
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Phone</span>
          <input
            className={errors.phone ? styles.inputInvalid : styles.input}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            disabled={busy}
            placeholder="Optional"
            maxLength={PHONE_MAX}
          />
          {errors.phone ? <span className={styles.fieldError}>{errors.phone}</span> : null}
        </label>
        {errors.form ? <p className={styles.formError}>{errors.form}</p> : null}
        <div className={styles.modalActions}>
          <Button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}

type StatusConfirmModalProps = {
  client: Client
  busy: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}

function StatusConfirmModal({
  client,
  busy,
  onClose,
  onConfirm
}: StatusConfirmModalProps): React.JSX.Element {
  const activating = client.status === 'inactive'
  const title = activating ? 'Activate client' : 'Deactivate client'
  const message = activating
    ? `Activate "${client.name}"? They will show up again in the active client list.`
    : `Deactivate "${client.name}"? You can activate them again later.`

  return (
    <Modal labelledBy="status-confirm-title" busy={busy} onClose={onClose}>
      <h2 id="status-confirm-title" className={styles.modalTitle}>
        {title}
      </h2>
      <p className={styles.confirmMessage}>{message}</p>
      {busy ? <p className={styles.confirmBusy}>Updating…</p> : null}
      <div className={styles.modalActions}>
        <Button type="button" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" variant="primary" disabled={busy} onClick={() => void onConfirm()}>
          {activating ? 'Activate' : 'Deactivate'}
        </Button>
      </div>
    </Modal>
  )
}

export function ClientsPage(): React.JSX.Element {
  const navigate = useNavigate()
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<ClientListStatus>('active')
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; client: Client } | null>(
    null
  )
  const [statusConfirm, setStatusConfirm] = useState<Client | null>(null)
  const [saving, setSaving] = useState(false)
  const [statusBusy, setStatusBusy] = useState(false)
  const [exportBusyId, setExportBusyId] = useState<string | null>(null)
  const [balancesExportBusy, setBalancesExportBusy] = useState(false)
  const [alert, setAlert] = useState<AlertState | null>(null)
  const alertIdRef = useRef(0)

  const showAlert = useCallback(
    (message: string, title: string, tone: AlertTone, actions?: AlertAction[]): void => {
      alertIdRef.current += 1
      setAlert({ id: alertIdRef.current, title, message, tone, actions })
    },
    []
  )

  const pagination = useTablePagination(clients, `${search}|${statusFilter}`)

  const refresh = useCallback(async () => {
    if (!window.api?.clients) return
    setLoading(true)
    setLoadError('')
    try {
      const rows = await window.api.clients.list({
        search: search.trim() || undefined,
        status: statusFilter
      })
      setClients(rows)
    } catch (error) {
      setLoadError(ipcErrorMessage(error))
      setClients([])
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [refresh])

  const noResults = search.trim() !== '' || statusFilter !== 'active'
  const showEmpty = !loading && !loadError && clients.length === 0 && !noResults
  const showNoResults = !loading && !loadError && clients.length === 0 && noResults

  async function handleCreate(name: string, phone: string): Promise<void> {
    if (!window.api?.clients) return
    setSaving(true)
    try {
      await window.api.clients.create({ name, phone })
      setModal(null)
      await refresh()
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate(client: Client, name: string, phone: string): Promise<void> {
    if (!window.api?.clients) return
    setSaving(true)
    try {
      await window.api.clients.update({ id: client.id, name, phone })
      setModal(null)
      await refresh()
    } finally {
      setSaving(false)
    }
  }

  async function confirmStatusChange(client: Client): Promise<void> {
    if (!window.api?.clients) return
    const next = client.status === 'active' ? 'inactive' : 'active'
    setStatusBusy(true)
    try {
      await window.api.clients.setStatus({ id: client.id, status: next })
      setStatusConfirm(null)
      await refresh()
    } catch (error) {
      setLoadError(ipcErrorMessage(error))
    } finally {
      setStatusBusy(false)
    }
  }

  async function handleExportLedger(client: Client): Promise<void> {
    if (!window.api?.clients?.exportLedgerPdf) return
    setExportBusyId(client.id)
    try {
      const exported = await window.api.clients.exportLedgerPdf({ client_id: client.id })
      if (exported.saved) {
        showAlert(`Saved ${exported.filename}`, 'Success', 'success', [
          {
            label: 'Open file',
            onClick: () => void window.api?.settings.openPath(exported.filePath)
          },
          {
            label: 'Open folder',
            onClick: () => void window.api?.settings.showInFolder(exported.filePath)
          }
        ])
      }
    } catch (error) {
      showAlert(ipcErrorMessage(error), 'Could not export ledger', 'error', [
        {
          label: 'Change exports folder',
          onClick: () => navigate('/settings')
        }
      ])
    } finally {
      setExportBusyId(null)
    }
  }

  async function handleExportBalances(): Promise<void> {
    if (!window.api?.clients?.exportBalancesPdf) return
    setBalancesExportBusy(true)
    try {
      const exported = await window.api.clients.exportBalancesPdf()
      if (exported.saved) {
        showAlert(`Saved ${exported.filename}`, 'Success', 'success', [
          {
            label: 'Open file',
            onClick: () => void window.api?.settings.openPath(exported.filePath)
          },
          {
            label: 'Open folder',
            onClick: () => void window.api?.settings.showInFolder(exported.filePath)
          }
        ])
      }
    } catch (error) {
      showAlert(ipcErrorMessage(error), 'Could not export client balances', 'error', [
        {
          label: 'Change exports folder',
          onClick: () => navigate('/settings')
        }
      ])
    } finally {
      setBalancesExportBusy(false)
    }
  }

  return (
    <Page fullWidth hideDescription>
      <div className={styles.pageHeading}>
        <h2 className={styles.pageTitle}>Clients</h2>
        <p className={styles.pageSubtitle}>Create and review clients.</p>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.filters}>
          <input
            type="search"
            className={styles.search}
            placeholder="Search name or phone"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search clients"
          />
          <SearchableSelect
            className={styles.filterSelect}
            value={statusFilter}
            ariaLabel="Filter by status"
            placeholder="Status"
            searchPlaceholder="Search status"
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'all', label: 'All' }
            ]}
            onChange={(next) => setStatusFilter(next as ClientListStatus)}
          />
        </div>
        <div className={styles.toolbarActions}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Download client balances"
            title="Download client balances"
            disabled={!window.api?.clients?.exportBalancesPdf || balancesExportBusy}
            onClick={() => void handleExportBalances()}
          >
            <Icon name="export" />
          </button>
          <Button
            variant="primary"
            disabled={!window.api?.clients}
            onClick={() => setModal({ mode: 'create' })}
          >
            Add client
          </Button>
        </div>
      </div>

      <section className={styles.card} aria-labelledby="clients-table-heading">
        <h2 id="clients-table-heading" className={styles.visuallyHidden}>
          Clients
        </h2>
        {loadError ? <p className={styles.stateMessage}>{loadError}</p> : null}
        {loading ? <p className={styles.stateMessage}>Loading…</p> : null}
        {showEmpty ? (
          <p className={styles.stateMessage}>
            No clients yet. Add your first client to get started.
          </p>
        ) : null}
        {showNoResults ? (
          <p className={styles.stateMessage}>No clients match your search or filters.</p>
        ) : null}
        {!loading && !loadError && clients.length > 0 ? (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th className={styles.num} scope="col">
                      Total balance
                    </th>
                    <th className={styles.num} scope="col">
                      Paid
                    </th>
                    <th className={styles.num} scope="col">
                      Outstanding Balance
                    </th>
                    <th scope="col">Invoices</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className={styles.visuallyHidden}>Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.rows.map((client) => (
                    <tr
                      key={client.id}
                      className={client.status === 'inactive' ? styles.rowInactive : undefined}
                    >
                      <td>{client.name}</td>
                      <td className={styles.num}>
                        <Money paisa={client.total_balance} />
                      </td>
                      <td className={`${styles.num} ${styles.amountPaid}`}>
                        <Money paisa={client.paid} />
                      </td>
                      <td
                        className={`${styles.num} ${
                          client.balance > 0 ? styles.amountDue : styles.amountPaid
                        }`}
                      >
                        <Money paisa={client.balance} />
                      </td>
                      <td className={styles.num}>
                        <InvoiceCountsCell counts={client.invoice_counts} />
                      </td>
                      <td>
                        <span
                          className={
                            client.status === 'active' ? styles.badgeActive : styles.badgeInactive
                          }
                        >
                          {client.status === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className={styles.actionsCell}>
                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            className={styles.iconButton}
                            aria-label={`Download ledger for ${client.name}`}
                            title="Download ledger"
                            disabled={
                              !window.api?.clients?.exportLedgerPdf || exportBusyId === client.id
                            }
                            onClick={() => void handleExportLedger(client)}
                          >
                            <Icon name="export" />
                          </button>
                          <button
                            type="button"
                            className={styles.iconButton}
                            aria-label={`Edit ${client.name}`}
                            onClick={() => setModal({ mode: 'edit', client })}
                          >
                            <Icon name="edit" />
                          </button>
                          <button
                            type="button"
                            className={styles.iconButton}
                            aria-label={
                              client.status === 'active'
                                ? `Deactivate ${client.name}`
                                : `Activate ${client.name}`
                            }
                            disabled={!window.api?.clients}
                            onClick={() => setStatusConfirm(client)}
                          >
                            <Icon name={client.status === 'active' ? 'pause' : 'check'} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={pagination.page}
              total={pagination.total}
              pageSize={pagination.pageSize}
              onPageChange={pagination.setPage}
            />
          </>
        ) : null}
      </section>

      {modal?.mode === 'create' ? (
        <ClientFormModal
          title="Add client"
          initialName=""
          initialPhone=""
          busy={saving}
          onClose={() => setModal(null)}
          onSubmit={handleCreate}
        />
      ) : null}
      {modal?.mode === 'edit' ? (
        <ClientFormModal
          title="Edit client"
          initialName={modal.client.name}
          initialPhone={modal.client.phone ?? ''}
          busy={saving}
          onClose={() => setModal(null)}
          onSubmit={(name, phone) => handleUpdate(modal.client, name, phone)}
        />
      ) : null}
      {statusConfirm ? (
        <StatusConfirmModal
          client={statusConfirm}
          busy={statusBusy}
          onClose={() => {
            if (!statusBusy) setStatusConfirm(null)
          }}
          onConfirm={() => confirmStatusChange(statusConfirm)}
        />
      ) : null}

      {alert ? (
        <AlertToast
          key={alert.id}
          title={alert.title}
          message={alert.message}
          tone={alert.tone}
          actions={alert.actions}
          onClose={() => setAlert(null)}
        />
      ) : null}
    </Page>
  )
}
