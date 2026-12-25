import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ExternalLink,
  Plus,
  Sigma,
  UserPlus,
  X,
} from 'lucide-react'
import { Popover } from 'radix-ui'
import { MemberChip, OptionPill, TaskBadge } from '@/components/ui/Badge'
import { pickDooTaskUsers, showToast } from '@/lib/dootask'
import { formatNumberValue, resolveSelectOption } from '@/lib/format'
import { overlayCollisionPadding } from '@/lib/host-layout'
import { useLocale } from '@/lib/i18n'
import type {
  CellValue,
  Field,
  MemberRef,
  TableRecord,
  TaskRef,
} from '@/lib/types'

interface CellRendererProps {
  field: Field
  record: TableRecord
  onCommit: (fieldId: string, value: CellValue) => void
  mode?: 'grid' | 'drawer'
  autoFocus?: boolean
  onAutoFocusConsumed?: () => void
}

export function CellRenderer({
  field,
  record,
  onCommit,
  mode = 'grid',
  autoFocus = false,
  onAutoFocusConsumed,
}: CellRendererProps) {
  const { t } = useLocale()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const rawValue = record.cells[field.id]

  useEffect(() => {
    if (
      autoFocus &&
      mode === 'grid' &&
      (field.type === 'text' || field.type === 'number' || field.type === 'url')
    ) {
      setDraft(rawValue !== null && rawValue !== undefined ? String(rawValue) : '')
      setEditing(true)
      onAutoFocusConsumed?.()
    }
  }, [autoFocus, mode, field.type, rawValue, onAutoFocusConsumed])

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  // 1. Formula column (read-only live computed cell with error tooltip)
  if (field.type === 'formula') {
    const comp = record.computed[field.id]
    if (!comp) {
      return <span className="text-xs text-[var(--text-4)]">—</span>
    }
    if (!comp.ok) {
      return (
        <div
          className="inline-flex max-w-full items-center gap-1 rounded-md bg-[var(--danger-soft)] px-2 py-0.5 text-xs text-[var(--danger-text)]"
          title={`${t('formulaErrorPrefix')}: ${comp.error.code} - ${comp.error.message}`}
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-mono text-[11px]">
            #{comp.error.code}
          </span>
        </div>
      )
    }

    const val = comp.value
    let formatted = '—'
    if (typeof val === 'number') {
      formatted = formatNumberValue(val, field.config)
    } else if (typeof val === 'boolean') {
      formatted = val ? 'TRUE' : 'FALSE'
    } else if (val !== null && val !== undefined && val !== '') {
      formatted = String(val)
    }

    return (
      <div
        className={`flex w-full items-center gap-1.5 ${
          typeof val === 'number' && mode === 'grid' ? 'justify-end' : ''
        }`}
        title={field.config.expression ? `= ${field.config.expression}` : undefined}
      >
        {mode === 'drawer' && (
          <Sigma className="h-3.5 w-3.5 shrink-0 text-[var(--primary-text)]" />
        )}
        <span
          className={`truncate text-[13px] font-medium tabular-nums ${
            val === null || val === ''
              ? 'text-[var(--text-4)]'
              : 'text-[var(--primary-text)]'
          }`}
        >
          {formatted}
        </span>
      </div>
    )
  }

  // 2. Checkbox
  if (field.type === 'checkbox') {
    const checked = Boolean(rawValue)
    return (
      <div
        className={`flex items-center ${mode === 'grid' ? 'justify-center' : ''}`}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          onClick={(e) => {
            e.stopPropagation()
            onCommit(field.id, !checked)
          }}
          className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
            checked
              ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
              : 'border-[var(--fill-strong)] bg-[var(--block)] hover:border-[var(--brand)]'
          }`}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
        </button>
      </div>
    )
  }

  // 3. Single Select (Radix Popover picker, zero native select elements)
  if (field.type === 'select') {
    const options = field.config.options ?? []
    const currentOpt = resolveSelectOption(field, rawValue)
    const rawStr = rawValue ? String(rawValue) : ''

    return (
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full items-center text-left outline-none ${
              mode === 'drawer'
                ? 'min-h-10 md:min-h-8 rounded-lg bg-[var(--fill)] px-2.5 py-1 hover:bg-[var(--fill-hover)]'
                : 'min-h-[28px] rounded-md px-1 -mx-1 hover:bg-[var(--fill-subtle)]'
            }`}
          >
            {currentOpt ? (
              <OptionPill label={currentOpt.label} color={currentOpt.color} />
            ) : rawStr ? (
              <OptionPill label={rawStr} color="gray" />
            ) : (
              <span className="text-xs text-[var(--text-4)]">
                {mode === 'drawer' ? t('field_select') : ''}
              </span>
            )}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={overlayCollisionPadding()}
            onClick={(e) => e.stopPropagation()}
            className="z-[85] w-48 rounded-xl bg-[var(--overlay)] p-1.5 text-[var(--text)] animate-in fade-in-0 zoom-in-95 duration-150"
            style={{ boxShadow: 'var(--overlay-shadow)' }}
          >
            <div className="max-h-56 space-y-0.5 overflow-y-auto">
              {rawStr && (
                <button
                  type="button"
                  onClick={() => onCommit(field.id, '')}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[var(--text-3)] hover:bg-[var(--fill-hover)]"
                >
                  <X className="h-3 w-3" />
                  <span>{t('reset')}</span>
                </button>
              )}
              {options.map((opt) => {
                const selected =
                  currentOpt?.id === opt.id || rawStr === opt.label
                return (
                  <Popover.Close key={opt.id} asChild>
                    <button
                      type="button"
                      onClick={() => onCommit(field.id, opt.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--fill-hover)]"
                    >
                      <OptionPill label={opt.label} color={opt.color} size="xs" />
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--primary-text)]" />
                      )}
                    </button>
                  </Popover.Close>
                )
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    )
  }

  // 4. Multi Select (Popover multi-toggle)
  if (field.type === 'multi_select') {
    const options = field.config.options ?? []
    const currentVals = Array.isArray(rawValue) ? (rawValue as string[]) : []

    function toggleOpt(optId: string) {
      const exists = currentVals.includes(optId)
      const next = exists
        ? currentVals.filter((v) => v !== optId)
        : [...currentVals, optId]
      onCommit(field.id, next)
    }

    return (
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className={`flex w-full flex-wrap items-center gap-1 text-left outline-none ${
              mode === 'drawer'
                ? 'min-h-10 md:min-h-8 rounded-lg bg-[var(--fill)] px-2.5 py-1.5 hover:bg-[var(--fill-hover)]'
                : 'min-h-[28px] rounded-md px-1 -mx-1 hover:bg-[var(--fill-subtle)]'
            }`}
          >
            {currentVals.length > 0 ? (
              currentVals.map((v) => {
                const opt = resolveSelectOption(field, v)
                return (
                  <OptionPill
                    key={v}
                    label={opt?.label ?? v}
                    color={opt?.color ?? 'gray'}
                    size="xs"
                  />
                )
              })
            ) : (
              <span className="text-xs text-[var(--text-4)]">
                {mode === 'drawer' ? t('field_multi_select') : ''}
              </span>
            )}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={overlayCollisionPadding()}
            onClick={(e) => e.stopPropagation()}
            className="z-[85] w-52 rounded-xl bg-[var(--overlay)] p-1.5 text-[var(--text)] animate-in fade-in-0 zoom-in-95 duration-150"
            style={{ boxShadow: 'var(--overlay-shadow)' }}
          >
            <div className="max-h-56 space-y-0.5 overflow-y-auto">
              {options.map((opt) => {
                const selected =
                  currentVals.includes(opt.id) ||
                  currentVals.includes(opt.label)
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleOpt(opt.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--fill-hover)]"
                  >
                    <OptionPill label={opt.label} color={opt.color} size="xs" />
                    {selected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--primary-text)]" />
                    )}
                  </button>
                )
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    )
  }

  // 5. Member (DooTask native selectUsers + clickable avatar openUserCard)
  if (field.type === 'member') {
    const members = Array.isArray(rawValue) ? (rawValue as MemberRef[]) : []
    async function handlePick(e: React.MouseEvent) {
      e.stopPropagation()
      const picked = await pickDooTaskUsers({
        selected: members.map((m) => m.userid),
        max: field.config.multiple ? 20 : 1,
      })
      if (picked === null) {
        await showToast('info', t('memberStandaloneHint'))
        return
      }
      onCommit(field.id, picked)
    }

    return (
      <div
        className={`flex w-full flex-wrap items-center gap-1 ${
          mode === 'drawer' ? 'min-h-9' : ''
        }`}
      >
        {members.map((m) => (
          <MemberChip key={m.userid} member={m} compact={mode === 'grid'} />
        ))}
        <button
          type="button"
          onClick={(e) => void handlePick(e)}
          className="inline-flex h-6 items-center gap-1 rounded-full bg-[var(--fill-subtle)] px-2 text-[11px] text-[var(--text-3)] transition hover:bg-[var(--fill-hover)] hover:text-[var(--text)]"
          title={t('pickMember')}
        >
          <UserPlus className="h-3 w-3" />
          {(members.length === 0 || mode === 'drawer') && (
            <span>{members.length === 0 ? t('pickMember') : '+'}</span>
          )}
        </button>
      </div>
    )
  }

  // 6. Task (clickable badge opening DooTask task, or edit link in popover)
  if (field.type === 'task') {
    const task =
      rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)
        ? (rawValue as TaskRef)
        : null
    return (
      <TaskCellEditor
        task={task}
        mode={mode}
        onCommit={(next) => onCommit(field.id, next)}
      />
    )
  }

  // 7. Date
  if (field.type === 'date') {
    const str = rawValue ? String(rawValue) : ''
    if (mode === 'drawer') {
      return (
        <input
          type="date"
          className="tb-input"
          value={str.slice(0, 10)}
          onChange={(e) => onCommit(field.id, e.target.value)}
        />
      )
    }
    if (editing) {
      return (
        <input
          ref={inputRef}
          type="date"
          className="tb-cell-input"
          value={draft.slice(0, 10)}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            setEditing(false)
            if (draft !== str) onCommit(field.id, draft)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setEditing(false)
              if (draft !== str) onCommit(field.id, draft)
            } else if (e.key === 'Escape') {
              setEditing(false)
            }
          }}
        />
      )
    }
    return (
      <div
        onClick={(e) => {
          e.stopPropagation()
          setDraft(str)
          setEditing(true)
        }}
        className="flex h-full min-h-[26px] w-full cursor-text items-center truncate text-[13px] tabular-nums text-[var(--text)]"
      >
        {str ? str.slice(0, 10) : <span className="text-[var(--text-4)]" />}
      </div>
    )
  }

  // 8. URL
  if (field.type === 'url') {
    const str = rawValue ? String(rawValue) : ''
    if (mode === 'drawer') {
      return (
        <div className="flex items-center gap-1.5">
          <input
            type="url"
            className="tb-input"
            defaultValue={str}
            placeholder={t('urlPlaceholder')}
            onBlur={(e) => {
              const next = e.target.value.trim()
              if (next !== str) onCommit(field.id, next)
            }}
          />
          {str && (
            <a
              href={/^https?:\/\//i.test(str) ? str : `https://${str}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--fill)] text-[var(--link)] hover:bg-[var(--fill-hover)]"
              title={t('copyLink')}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )
    }

    if (editing) {
      return (
        <input
          ref={inputRef}
          type="url"
          className="tb-cell-input"
          value={draft}
          placeholder={t('urlPlaceholder')}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            setEditing(false)
            if (draft.trim() !== str) onCommit(field.id, draft.trim())
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setEditing(false)
              if (draft.trim() !== str) onCommit(field.id, draft.trim())
            } else if (e.key === 'Escape') {
              setEditing(false)
            }
          }}
        />
      )
    }

    return (
      <div
        onClick={(e) => {
          e.stopPropagation()
          setDraft(str)
          setEditing(true)
        }}
        className="flex h-full min-h-[26px] w-full cursor-text items-center justify-between gap-1.5"
      >
        {str ? (
          <>
            <span className="truncate text-[13px] text-[var(--link)] underline decoration-[var(--link)]/40">
              {str.replace(/^https?:\/\//i, '')}
            </span>
            <a
              href={/^https?:\/\//i.test(str) ? str : `https://${str}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 rounded p-0.5 text-[var(--text-3)] hover:bg-[var(--fill-hover)] hover:text-[var(--link)]"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          </>
        ) : (
          <span className="text-[var(--text-4)]" />
        )}
      </div>
    )
  }

  // 9. Number
  if (field.type === 'number') {
    const numVal =
      typeof rawValue === 'number' && Number.isFinite(rawValue)
        ? rawValue
        : null

    if (mode === 'drawer') {
      return (
        <input
          key={`${record.id}:${field.id}`}
          type="number"
          step="any"
          className="tb-input tabular-nums"
          value={numVal ?? ''}
          placeholder="0"
          onChange={(e) => {
            const raw = e.target.value.trim()
            const next = raw === '' ? null : Number(raw)
            if (next === null || Number.isFinite(next)) {
              onCommit(field.id, next)
            }
          }}
        />
      )
    }

    if (editing) {
      return (
        <input
          ref={inputRef}
          type="number"
          step="any"
          className="tb-cell-input text-right tabular-nums"
          value={draft}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            setEditing(false)
            const trimmed = draft.trim()
            const next = trimmed === '' ? null : Number(trimmed)
            if (next !== numVal && (next === null || Number.isFinite(next))) {
              onCommit(field.id, next)
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setEditing(false)
              const trimmed = draft.trim()
              const next = trimmed === '' ? null : Number(trimmed)
              if (next !== numVal && (next === null || Number.isFinite(next))) {
                onCommit(field.id, next)
              }
            } else if (e.key === 'Escape') {
              setEditing(false)
            }
          }}
        />
      )
    }

    return (
      <div
        onClick={(e) => {
          e.stopPropagation()
          setDraft(numVal !== null ? String(numVal) : '')
          setEditing(true)
        }}
        className="-mx-1 flex h-full min-h-[28px] w-full cursor-text items-center justify-end truncate rounded px-1 text-[13px] tabular-nums text-[var(--text)] transition hover:bg-[var(--fill-subtle)]"
      >
        {numVal !== null ? (
          formatNumberValue(numVal, field.config)
        ) : (
          <span className="text-xs text-[var(--text-4)] opacity-0 transition group-hover:opacity-60">
            —
          </span>
        )}
      </div>
    )
  }

  // 10. Text (default)
  const textStr = rawValue ? String(rawValue) : ''
  if (mode === 'drawer') {
    return (
      <input
        key={`${record.id}:${field.id}`}
        type="text"
        className="tb-input"
        value={textStr}
        placeholder={field.name}
        onChange={(e) => onCommit(field.id, e.target.value)}
      />
    )
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        className="tb-cell-input"
        value={draft}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setEditing(false)
          if (draft !== textStr) onCommit(field.id, draft)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            setEditing(false)
            if (draft !== textStr) onCommit(field.id, draft)
          } else if (e.key === 'Escape') {
            setEditing(false)
          }
        }}
      />
    )
  }

  return (
    <div
      onClick={(e) => {
        e.stopPropagation()
        setDraft(textStr)
        setEditing(true)
      }}
      className={`-mx-1 flex h-full min-h-[28px] w-full cursor-text items-center truncate rounded px-1 text-[13px] transition hover:bg-[var(--fill-subtle)] ${
        field.is_primary
          ? 'font-medium text-[var(--text)]'
          : 'text-[var(--text)]'
      }`}
    >
      {textStr || (
        <span className="text-xs text-[var(--text-4)] opacity-0 transition group-hover:opacity-60">
          —
        </span>
      )}
    </div>
  )
}

function TaskCellEditor({
  task,
  mode,
  onCommit,
}: {
  task: TaskRef | null
  mode: 'grid' | 'drawer'
  onCommit: (next: TaskRef | null) => void
}) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const [idVal, setIdVal] = useState(task ? String(task.id) : '')
  const [nameVal, setNameVal] = useState(task ? task.name : '')

  useEffect(() => {
    if (open) {
      setIdVal(task ? String(task.id) : '')
      setNameVal(task ? task.name : '')
    }
  }, [open, task])

  return (
    <div className="flex items-center gap-1.5">
      {task && <TaskBadge task={task} />}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex h-6 items-center gap-1 rounded-md bg-[var(--fill-subtle)] px-1.5 text-[11px] text-[var(--text-3)] hover:bg-[var(--fill-hover)] hover:text-[var(--text)]"
          >
            <Plus className="h-3 w-3" />
            {(!task || mode === 'drawer') && <span>{t('field_task')}</span>}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={overlayCollisionPadding()}
            onClick={(e) => e.stopPropagation()}
            className="z-[85] w-60 space-y-2 rounded-xl bg-[var(--overlay)] p-3 text-[var(--text)] animate-in fade-in-0 zoom-in-95 duration-150"
            style={{ boxShadow: 'var(--overlay-shadow)' }}
          >
            <input
              type="number"
              className="tb-input"
              placeholder={t('taskIdPlaceholder')}
              value={idVal}
              onChange={(e) => setIdVal(e.target.value)}
            />
            <input
              type="text"
              className="tb-input"
              placeholder={t('taskNamePlaceholder')}
              value={nameVal}
              onChange={(e) => setNameVal(e.target.value)}
            />
            <div className="flex items-center justify-between pt-1">
              {task ? (
                <button
                  type="button"
                  onClick={() => {
                    onCommit(null)
                    setOpen(false)
                  }}
                  className="text-xs text-[var(--danger-text)] hover:underline"
                >
                  {t('reset')}
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  const idNum = Number(idVal)
                  if (idNum > 0) {
                    onCommit({
                      id: idNum,
                      name: nameVal.trim() || `Task #${idNum}`,
                    })
                  }
                  setOpen(false)
                }}
                className="rounded-lg bg-[var(--brand)] px-3 py-1 text-xs font-medium text-white tb-hover-primary"
              >
                {t('save')}
              </button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
