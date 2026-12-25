import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  RefreshCw,
  Send,
  X,
} from 'lucide-react'
import { AppSelect } from '@/components/ui/AppSelect'
import { AnimatedModal } from '@/components/ui/ModalShell'
import {
  fetchDooTaskDialogs,
  fetchTableShareApi,
  rotateTableShareApi,
  shareTableToDialogApi,
  updateTableShareApi,
} from '@/lib/api'
import { confirmAction, showToast } from '@/lib/dootask'
import { buildTableShareSummary } from '@/lib/format'
import { useLocale } from '@/lib/i18n'
import type {
  DooTaskDialog,
  Field,
  ShareConfig,
  TableRecord,
  ViewConfig,
} from '@/lib/types'

interface ShareDialogModalProps {
  open: boolean
  tableId: string | null
  tableName: string
  fields: Field[]
  records: TableRecord[]
  views: ViewConfig[]
  onClose: () => void
}

type ShareTab = 'public' | 'group'
type EmbedTheme = 'auto' | 'light' | 'dark'

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}

export function ShareDialogModal({
  open,
  tableId,
  tableName,
  fields,
  records,
  views,
  onClose,
}: ShareDialogModalProps) {
  const { t } = useLocale()
  const [tab, setTab] = useState<ShareTab>('public')

  // Public share state
  const [loadingShare, setLoadingShare] = useState(false)
  const [savingShare, setSavingShare] = useState(false)
  const [rotating, setRotating] = useState(false)
  const [shareCfg, setShareCfg] = useState<ShareConfig | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [password, setPassword] = useState('')
  const [clearPassword, setClearPassword] = useState(false)
  const [expiresAt, setExpiresAt] = useState('')
  const [viewId, setViewId] = useState('')
  const [allowExport, setAllowExport] = useState(true)
  const [embedTheme, setEmbedTheme] = useState<EmbedTheme>('auto')
  const [embedHideHeader, setEmbedHideHeader] = useState(false)
  const [copiedKey, setCopiedKey] = useState<'url' | 'embed' | null>(null)

  // Group share state
  const [dialogs, setDialogs] = useState<DooTaskDialog[]>([])
  const [loadingDialogs, setLoadingDialogs] = useState(false)
  const [dialogId, setDialogId] = useState('')
  const [summary, setSummary] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open || !tableId) return
    setSummary(buildTableShareSummary(tableName, fields, records))
    setPassword('')
    setClearPassword(false)
    setCopiedKey(null)

    setLoadingShare(true)
    void fetchTableShareApi(tableId)
      .then((cfg) => {
        setShareCfg(cfg)
        setEnabled(Boolean(cfg.enabled))
        setExpiresAt(cfg.expires_at ? cfg.expires_at.slice(0, 10) : '')
        setViewId(cfg.view_id ?? '')
        setAllowExport(Boolean(cfg.allow_export))
      })
      .catch(() => {
        setShareCfg(null)
        setEnabled(false)
      })
      .finally(() => setLoadingShare(false))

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tableId, tableName])

  const publicUrl = useMemo(() => {
    if (!shareCfg?.token) return ''
    const path = shareCfg.share_path || `/apps/tables/s/${shareCfg.token}`
    if (path.startsWith('http://') || path.startsWith('https://')) return path
    const normalized = path.startsWith('/') ? path : `/${path}`
    return `${window.location.origin}${normalized}`
  }, [shareCfg])

  const embedCode = useMemo(() => {
    if (!publicUrl) return ''
    const params = new URLSearchParams()
    params.set('embed', '1')
    if (embedHideHeader) params.set('hideHeader', '1')
    if (embedTheme === 'light' || embedTheme === 'dark') {
      params.set('theme', embedTheme)
    }
    const src = `${publicUrl}?${params.toString()}`
    const styleParts = ['width:100%', 'min-height:480px', 'border:0']
    if (embedTheme === 'light' || embedTheme === 'dark') {
      styleParts.push(`color-scheme:${embedTheme}`)
    }
    return `<iframe src="${src}" style="${styleParts.join(';')};" loading="lazy" allowtransparency="true"></iframe>`
  }, [publicUrl, embedTheme, embedHideHeader])

  async function saveShareSettings(overrides?: { enabled?: boolean }) {
    if (!tableId) return
    const nextEnabled = overrides?.enabled ?? enabled
    setSavingShare(true)
    try {
      const updated = await updateTableShareApi(tableId, {
        enabled: nextEnabled,
        password: password.trim() ? password.trim() : undefined,
        clear_password: clearPassword && !password.trim(),
        expires_at: expiresAt ? `${expiresAt}T23:59:59Z` : '',
        view_id: viewId || null,
        allow_export: allowExport,
      })
      setShareCfg(updated)
      setEnabled(updated.enabled)
      setPassword('')
      setClearPassword(false)
      setExpiresAt(updated.expires_at ? updated.expires_at.slice(0, 10) : '')
      setViewId(updated.view_id ?? '')
      setAllowExport(updated.allow_export)
      await showToast('success', t('publicShareSaved'))
    } catch (err) {
      await showToast('error', (err as Error).message)
    } finally {
      setSavingShare(false)
    }
  }

  async function handleToggleEnabled() {
    const next = !enabled
    setEnabled(next)
    await saveShareSettings({ enabled: next })
  }

  async function handleRotateLink() {
    if (!tableId || rotating) return
    const ok = await confirmAction({
      title: t('publicShareRotateConfirmTitle'),
      content: t('publicShareRotateConfirmDesc'),
      okType: 'warning',
    })
    if (!ok) return
    setRotating(true)
    try {
      const updated = await rotateTableShareApi(tableId)
      setShareCfg(updated)
      await showToast('success', t('publicShareRotated'))
    } catch (err) {
      await showToast('error', (err as Error).message)
    } finally {
      setRotating(false)
    }
  }

  async function handleCopy(kind: 'url' | 'embed', text: string) {
    if (!text) return
    const ok = await copyTextSafe(text)
    if (ok) {
      setCopiedKey(kind)
      await showToast('success', t('publicShareCopied'))
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === kind ? null : prev))
      }, 2000)
    }
  }

  async function handleSendGroup() {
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

  const viewOptions = [
    { value: '', label: t('publicShareDefaultView') },
    ...views.map((v) => ({ value: v.id, label: v.name })),
  ]

  const dialogOptions = (Array.isArray(dialogs) ? dialogs : []).map((d) => ({
    value: String(d.id),
    label: d.people ? `${d.name} (${d.people})` : d.name,
  }))

  const hasPasswordActive = Boolean(shareCfg?.has_password) && !clearPassword

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      title={t('shareModalTitle')}
      subtitle={tableName}
      maxWidthClass="max-w-xl"
      footer={
        tab === 'public' ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-full bg-[var(--fill-button)] px-4 text-xs font-medium text-[var(--text)] hover:bg-[var(--fill-button-hover)]"
            >
              {t('close')}
            </button>
            <button
              type="button"
              disabled={savingShare || loadingShare}
              onClick={() => void saveShareSettings()}
              className="h-8 rounded-full bg-[var(--brand)] px-4 text-xs font-medium text-white tb-hover-primary disabled:opacity-50"
            >
              {savingShare ? t('saving') : t('save')}
            </button>
          </>
        ) : (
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
              onClick={() => void handleSendGroup()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 text-xs font-medium text-white tb-hover-primary disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sending ? t('saving') : t('shareSend')}</span>
            </button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {/* Segmented 2-Tab Pill Switcher */}
        <div className="flex items-center gap-0.5 rounded-xl border border-[var(--separator)] bg-[var(--fill)] p-0.5">
          <button
            type="button"
            onClick={() => setTab('public')}
            className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-xs transition-all ${
              tab === 'public'
                ? 'bg-[var(--segment)] font-semibold text-[var(--text)] shadow-xs'
                : 'font-medium text-[var(--text-2)] hover:text-[var(--text)]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{t('shareTabPublic')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('group')}
            className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-xs transition-all ${
              tab === 'group'
                ? 'bg-[var(--segment)] font-semibold text-[var(--text)] shadow-xs'
                : 'font-medium text-[var(--text-2)] hover:text-[var(--text)]'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            <span>{t('shareTabGroup')}</span>
          </button>
        </div>

        {/* Tab 1: Public Read-Only Share */}
        {tab === 'public' ? (
          loadingShare ? (
            <div className="rounded-xl bg-[var(--fill-subtle)] py-10 text-center text-xs text-[var(--text-3)]">
              {t('loading')}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Enable toggle row */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--fill-subtle)] p-3.5">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--text)]">
                    {t('publicShareEnable')}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-3)]">
                    {t('publicShareEnableDesc')}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  disabled={savingShare}
                  onClick={() => void handleToggleEnabled()}
                  className="tb-switch"
                />
              </div>

              {/* Public Link Box */}
              {enabled && publicUrl && (
                <div className="space-y-2 rounded-xl border border-[var(--separator)] bg-[var(--block-2)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-2)]">
                      {t('publicShareUrl')}
                    </span>
                    <button
                      type="button"
                      disabled={rotating}
                      onClick={() => void handleRotateLink()}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--text-3)] transition hover:text-[var(--text)] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${rotating ? 'animate-spin' : ''}`}
                      />
                      <span>{t('publicShareRotate')}</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="tb-input flex-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopy('url', publicUrl)}
                      className="inline-flex h-10 md:h-8 shrink-0 items-center gap-1 rounded-[10px] md:rounded-lg bg-[var(--brand)] px-3 text-xs font-medium text-white tb-hover-primary"
                    >
                      {copiedKey === 'url' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{t('publicShareCopyUrl')}</span>
                    </button>
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('publicShareOpen')}
                      className="flex h-10 w-10 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-[10px] md:rounded-lg bg-[var(--fill-button)] text-[var(--text)] hover:bg-[var(--fill-button-hover)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              )}

              {/* Settings Grid: Bound View, Expiration, Password, Allow Export */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-2)]">
                    {t('publicShareView')}
                  </label>
                  <AppSelect
                    value={viewId}
                    onValueChange={setViewId}
                    options={viewOptions}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-2)]">
                    {t('publicShareExpires')}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="date"
                      className="tb-input flex-1"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                    />
                    {expiresAt && (
                      <button
                        type="button"
                        onClick={() => setExpiresAt('')}
                        title={t('reset')}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--fill)] text-[var(--text-3)] hover:bg-[var(--fill-hover)] hover:text-[var(--text)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-2)]">
                    <Lock className="h-3.5 w-3.5 text-[var(--text-3)]" />
                    <span>{t('publicSharePassword')}</span>
                  </label>
                  {hasPasswordActive && (
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary-text)]">
                        {t('publicSharePasswordSet')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setClearPassword(true)
                          setPassword('')
                        }}
                        className="text-[11px] text-[var(--danger-text)] hover:underline"
                      >
                        {t('publicSharePasswordClear')}
                      </button>
                    </div>
                  )}
                </div>
                <input
                  type="password"
                  className="tb-input"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (e.target.value) setClearPassword(false)
                  }}
                  placeholder={
                    hasPasswordActive
                      ? '••••••••（输入新密码可修改）'
                      : t('publicSharePasswordPlaceholder')
                  }
                />
              </div>

              {/* Allow Export Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--fill-subtle)] px-3.5 py-2.5">
                <span className="text-xs font-medium text-[var(--text)]">
                  {t('publicShareAllowExport')}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowExport}
                  onClick={() => setAllowExport((v) => !v)}
                  className="tb-switch"
                />
              </div>

              {/* iframe Embed Code Generator */}
              {enabled && embedCode && (
                <div className="space-y-2.5 rounded-xl border border-[var(--separator)] bg-[var(--block-2)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                      <Code2 className="h-3.5 w-3.5 text-[var(--primary-text)]" />
                      <span>{t('publicShareEmbedTitle')}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5 rounded-lg bg-[var(--fill)] p-0.5 text-[11px]">
                        {(['auto', 'light', 'dark'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setEmbedTheme(mode)}
                            className={`rounded-md px-2 py-0.5 transition ${
                              embedTheme === mode
                                ? 'bg-[var(--segment)] font-medium text-[var(--text)] shadow-xs'
                                : 'text-[var(--text-3)] hover:text-[var(--text)]'
                            }`}
                          >
                            {t(
                              mode === 'auto'
                                ? 'publicShareThemeAuto'
                                : mode === 'light'
                                  ? 'publicShareThemeLight'
                                  : 'publicShareThemeDark',
                            )}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setEmbedHideHeader((v) => !v)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                          embedHideHeader
                            ? 'bg-[var(--primary-soft)] text-[var(--primary-text)]'
                            : 'bg-[var(--fill)] text-[var(--text-2)] hover:bg-[var(--fill-hover)]'
                        }`}
                      >
                        {t('publicShareHideHeader')}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start gap-1.5">
                    <textarea
                      readOnly
                      rows={2}
                      value={embedCode}
                      onFocus={(e) => e.currentTarget.select()}
                      className="tb-textarea !min-h-[58px] flex-1 font-mono text-[11px] leading-relaxed"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopy('embed', embedCode)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[var(--fill-button)] px-2.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--fill-button-hover)]"
                    >
                      {copiedKey === 'embed' ? (
                        <Check className="h-3.5 w-3.5 text-[var(--primary-text)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{t('publicShareCopyEmbed')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          /* Tab 2: DooTask Group Summary Share */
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
        )}
      </div>
    </AnimatedModal>
  )
}
