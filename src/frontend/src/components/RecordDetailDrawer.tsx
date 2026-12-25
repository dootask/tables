import {
  AlertCircle,
  ExternalLink,
  ListPlus,
  Sigma,
  Trash2,
} from 'lucide-react'
import { CellRenderer } from '@/components/CellRenderer'
import { FieldTypeIcon } from '@/components/ui/Badge'
import { AnimatedDrawer } from '@/components/ui/ModalShell'
import { openDooTaskTask } from '@/lib/dootask'
import { getDisplayText, getPrimaryField } from '@/lib/format'
import { validateFormula } from '@/lib/formula-engine'
import { useLocale } from '@/lib/i18n'
import type { CellValue, Field, TableRecord } from '@/lib/types'

interface RecordDetailDrawerProps {
  record: TableRecord | null
  fields: Field[]
  onClose: () => void
  onCommitCell: (recordId: string, fieldId: string, value: CellValue) => void
  onCreateTask: (record: TableRecord) => void
  onDelete: (record: TableRecord) => void
}

export function RecordDetailDrawer({
  record,
  fields,
  onClose,
  onCommitCell,
  onCreateTask,
  onDelete,
}: RecordDetailDrawerProps) {
  const { t } = useLocale()
  const primary = getPrimaryField(fields)
  const title =
    record && primary
      ? getDisplayText(primary, record) || t('recordDetail')
      : t('recordDetail')

  const editableFields = fields.filter((f) => f.type !== 'formula')
  const formulaFields = fields.filter((f) => f.type === 'formula')
  const allFieldNames = fields.map((f) => f.name)

  return (
    <AnimatedDrawer
      open={Boolean(record)}
      onClose={onClose}
      title={title}
      headerRight={
        record ? (
          <button
            type="button"
            onClick={() => onDelete(record)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-3)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)]"
            title={t('delete')}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null
      }
      footer={
        record ? (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onCreateTask(record)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--brand)] px-3.5 text-xs font-medium text-white transition tb-hover-primary"
              >
                <ListPlus className="h-3.5 w-3.5" />
                <span>{t('toDooTaskTask')}</span>
              </button>
              {record.linked_task_id && record.linked_task_id > 0 ? (
                <button
                  type="button"
                  onClick={() => void openDooTaskTask(record.linked_task_id!)}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--info-soft)] px-3 text-xs font-medium text-[var(--info-text)]"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>
                    {t('openTask')} #{record.linked_task_id}
                  </span>
                </button>
              ) : null}
            </div>
            <span className="text-[11px] tabular-nums text-[var(--text-3)]">
              v{record.version}
            </span>
          </>
        ) : null
      }
    >
      {record && (
        <div className="space-y-4">
          {/* Editable Fields */}
          <div className="space-y-3 rounded-2xl bg-[var(--block)] p-4">
            {editableFields.map((field) => (
              <div
                key={field.id}
                className="flex flex-col gap-1.5 md:grid md:grid-cols-[130px_1fr] md:items-center md:gap-3"
              >
                <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-2)]">
                  <FieldTypeIcon
                    type={field.type}
                    className="h-3.5 w-3.5 shrink-0 text-[var(--text-3)]"
                  />
                  <span className="truncate">{field.name}</span>
                </label>
                <div className="min-w-0">
                  <CellRenderer
                    field={field}
                    record={record}
                    onCommit={(fid, val) => onCommitCell(record.id, fid, val)}
                    mode="drawer"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Live MoonBit Formula Breakdown */}
          {formulaFields.length > 0 && (
            <div className="space-y-2.5 rounded-2xl bg-[var(--block)] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                <Sigma className="h-3.5 w-3.5 text-[var(--primary-text)]" />
                <span>{t('formulaBreakdown')}</span>
              </div>

              <div className="space-y-2">
                {formulaFields.map((ff) => {
                  const expr = ff.config.expression ?? ''
                  const comp = record.computed[ff.id]
                  const validation = expr
                    ? validateFormula(expr, allFieldNames)
                    : null
                  return (
                    <div
                      key={ff.id}
                      className="space-y-1.5 rounded-xl bg-[var(--fill-subtle)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text)]">
                          {ff.name}
                        </span>
                        <div className="shrink-0">
                          <CellRenderer
                            field={ff}
                            record={record}
                            onCommit={() => {}}
                            mode="drawer"
                          />
                        </div>
                      </div>
                      {expr && (
                        <div className="rounded-lg bg-[var(--block)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-2)]">
                          = {expr}
                        </div>
                      )}
                      {validation && validation.dependencies.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--text-3)]">
                          <span>{t('formulaDeps')}:</span>
                          {validation.dependencies.map((dep) => (
                            <span
                              key={dep}
                              className="rounded bg-[var(--fill)] px-1.5 py-0.5 text-[var(--text-2)]"
                            >
                              {dep}
                            </span>
                          ))}
                        </div>
                      )}
                      {comp && !comp.ok && (
                        <div className="flex items-center gap-1 text-[11px] text-[var(--danger-text)]">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {comp.error.code}: {comp.error.message}
                          </span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </AnimatedDrawer>
  )
}
