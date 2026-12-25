import { useEffect, type ReactNode } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { useBackLayer } from '@/lib/back-intercept'
import { holdDrawerCapsule } from '@/lib/host-layout'
import { useLocale } from '@/lib/i18n'
import { useAnimatedPresence } from '@/lib/use-animated-presence'

interface AnimatedModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  headerExtra?: ReactNode
  footer?: ReactNode
  maxWidthClass?: string
  children: ReactNode
}

export function AnimatedModal({
  open,
  onClose,
  title,
  subtitle,
  headerExtra,
  footer,
  maxWidthClass = 'max-w-lg',
  children,
}: AnimatedModalProps) {
  const { t } = useLocale()
  const { rendered, state } = useAnimatedPresence(open, 180)
  useBackLayer(open, onClose)

  if (!rendered) return null

  return (
    <div
      data-state={state}
      className="tb-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[var(--mask)] p-3 sm:p-4"
      style={{
        paddingTop: 'calc(var(--overlay-top) + 12px)',
        paddingBottom: 'calc(var(--safe-bottom) + 12px)',
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-state={state}
        onClick={(e) => e.stopPropagation()}
        className={`tb-modal-panel flex w-full ${maxWidthClass} max-h-[calc(100dvh-2rem-var(--overlay-top)-var(--safe-area-bottom))] flex-col overflow-hidden rounded-2xl bg-[var(--block)]`}
        style={{ boxShadow: 'var(--overlay-shadow)' }}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--separator)] px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[15px] font-semibold text-[var(--text)]">
                {title}
              </h2>
              {headerExtra}
            </div>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-[var(--text-3)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-3)] tb-hover-fill hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {children}
        </div>

        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--separator)] bg-[var(--block-2)] px-4 py-3 sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

interface AnimatedDrawerProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  headerRight?: ReactNode
  footer?: ReactNode
  side?: 'right' | 'left'
  widthClass?: string
  children: ReactNode
}

export function AnimatedDrawer({
  open,
  onClose,
  title,
  headerRight,
  footer,
  side = 'right',
  widthClass = 'md:max-w-xl',
  children,
}: AnimatedDrawerProps) {
  const { t } = useLocale()
  const { rendered, state } = useAnimatedPresence(open, 200)
  useBackLayer(open, onClose)

  useEffect(() => {
    if (!open || side !== 'right') return
    return holdDrawerCapsule()
  }, [open, side])

  if (!rendered) return null

  return (
    <div
      data-state={state}
      className={`tb-backdrop fixed inset-0 z-40 flex bg-[var(--mask)] ${
        side === 'right' ? 'justify-end' : 'justify-start'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-state={state}
        onClick={(e) => e.stopPropagation()}
        className={`${
          side === 'right' ? 'tb-drawer-panel' : 'tb-drawer-left'
        } flex h-full w-full flex-col bg-[var(--canvas)] shadow-[var(--drawer-shadow)] ${widthClass}`}
      >
        <div className="tb-drawer-header border-b border-[var(--separator)] bg-[var(--block)]">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-2)] tb-hover-fill"
          >
            <ArrowLeft className="h-4 w-4 md:hidden" />
            <X className="hidden h-4 w-4 md:block" />
          </button>
          <div className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--text)]">
            {title}
          </div>
          {headerRight && (
            <div className="flex shrink-0 items-center gap-1.5">
              {headerRight}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {children}
        </div>

        {footer && (
          <div
            className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--separator)] bg-[var(--block)] px-4 pt-3 sm:px-5"
            style={{ paddingBottom: 'calc(12px + var(--safe-bottom))' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
