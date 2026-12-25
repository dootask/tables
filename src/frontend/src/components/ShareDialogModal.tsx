import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { AppSelect } from '@/components/ui/AppSelect'
import { AnimatedModal } from '@/components/ui/ModalShell'
import { fetchDooTaskDialogs, shareTableToDialogApi } from '@/lib/api'
import { showToast } from '@/lib/dootask'
import { buildTableShareSummary } from '@/lib/format'
import { useLocale } from '@/lib/i18n'
import type { DooTaskDialog, Field, TableRecord } from '@/lib/types'

interface ShareDialogModalProps {
  open: boolean
  tableId: string | null
  tableName: string
  fields: Field[]
  records: TableRecord[]
  onClose: () => void
}

export function ShareDialogModal({
  open,
  tableId,
  tableName,
  fields,
  records,
  onClose,
}: ShareDialogModalProps) {
  const { t } = useLocale()
  const [dialogs, setDialogs] = useState<DooTaskDialog[]>([])
  const [loadingDialogs, setLoadingDialogs] = useState(false)
  const [dialogId, setDialogId] = useState('')
  const [summary, setSummary] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open) return
    setSummary(buildTableShareSummary(tableName, fields, records))
    setLoadingDialogs(true)
    void fetchDooTaskDialogs()
      .then((list) => {
        setDialogs(list ?? [])
        if (list && list.length > 0 && !dialogId) {
          setDialogId(String(list[0].id))
        }
      })
      .catch(() => {
        setDialogs([])
      })
      .finally(() => setLoadingDialogs(false))
  }, [open, tableName, fields, records])

  async function handleSend() {
    if (!tableId || !dialogId || !summary.trim()) return
    setSending(true)
    try {
      await shareTableToDialogApi(tableId, {
        dialog_id: Number(dialogId),
        title: tableName,
        summary: summary.trim(),
      })
      await showToast('success', t('shareSuccess'))
      onClose()
    } catch (err) {
      await showToast('error', (err as Error).message)
    } finally {
      setSending(false)
    }
  }

  const dialogOptions = dialogs.map((d) => ({
    value: String(d.id),
    label: d.people ? `${d.name} (${d.people})` : d.name,
  }))

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      title={t('shareTitle')}
      maxWidthClass="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-full bg-[var(--fill-button)] px-4 text-xs font-medium text-[var(--text)] hover:bg-[var(--fill-button-hover)]"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            disabled={sending || !dialogId || !summary.trim()}
            onClick={() => void handleSend()}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 text-xs font-medium text-white tb-hover-primary disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sending ? t('saving') : t('shareSend')}</span>
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--text-2)]">
            {t('shareSelectDialog')}
          </label>
          {loadingDialogs ? (
            <div className="rounded-lg bg-[var(--fill)] px-3 py-2 text-xs text-[var(--text-3)]">
              {t('loading')}
            </div>
          ) : dialogOptions.length === 0 ? (
            <div className="rounded-lg bg-[var(--fill-subtle)] px-3 py-2.5 text-xs text-[var(--text-3)]">
              {t('shareNoDialogs')}
            </div>
          ) : (
            <AppSelect
              value={dialogId}
              onValueChange={setDialogId}
              options={dialogOptions}
              placeholder={t('shareDialogPlaceholder')}
            />
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--text-2)]">
            {t('shareSummaryText')}
          </label>
          <textarea
            className="tb-textarea"
            rows={7}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>
      </div>
    </AnimatedModal>
  )
}
