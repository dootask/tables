import { useMemo, useRef, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Expand,
  Layers,
  ListPlus,
  MoreHorizontal,
  Plus,
  Sigma,
  Trash2,
} from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { CellRenderer } from '@/components/CellRenderer'
import { AppSelect } from '@/components/ui/AppSelect'
import {
  FieldTypeIcon,
  MemberChip,
  OptionPill,
} from '@/components/ui/Badge'
import {
  computeSummaryValue,
  getDisplayText,
  getPrimaryField,
  resolveSelectOption,
} from '@/lib/format'
import { overlayCollisionPadding } from '@/lib/host-layout'
import { useLocale } from '@/lib/i18n'
import type {
  CellValue,
  Field,
  MemberRef,
  SortRule,
  SummaryAggType,
  TableRecord,
} from '@/lib/types'

interface TableGridViewProps {
  fields: Field[]
  records: TableRecord[]
  selectedIds: Set<string>
  onToggleSelect: (id: string) => void
  onToggleSelectAll: () => void
  onCellCommit: (recordId: string, fieldId: string, value: CellValue) => void
  onOpenRecord: (record: TableRecord) => void
  onCreateRecord: (initialCells?: Record<string, CellValue>) => void
  onDeleteRecord: (record: TableRecord) => void
  onCreateTaskFromRecord: (record: TableRecord) => void
  onAddField: () => void
  onEditField: (field: Field) => void
  onDeleteField: (field: Field) => void
  onResizeField: (field: Field, width: number) => void
  sorts: SortRule[]
  onSortField: (fieldId: string, dir: 'asc' | 'desc') => void
  groupByFieldId: string | null
  onGroupByField: (fieldId: string | null) => void
  summaryConfig: Record<string, SummaryAggType>
  onSummaryChange: (fieldId: string, agg: SummaryAggType) => void
  autoFocusRecordId?: string | null
  onAutoFocusConsumed?: () => void
}

type FlatRowItem =
  | {
      kind: 'group'
      groupKey: string
      label: string
      count: number
      rawGroupVal: CellValue
    }
  | {
      kind: 'record'
      record: TableRecord
      rowIndex: number
    }

const SELECT_COL_WIDTH = 42
const ACTION_COL_WIDTH = 72
const ROW_HEIGHT = 40

export function TableGridView({
  fields,
  records,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onCellCommit,
  onOpenRecord,
  onCreateRecord,
  onDeleteRecord,
  onCreateTaskFromRecord,
  onAddField,
  onEditField,
  onDeleteField,
  onResizeField,
  sorts,
  onSortField,
  groupByFieldId,
  onGroupByField,
  summaryConfig,
  onSummaryChange,
  autoFocusRecordId,
  onAutoFocusConsumed,
}: TableGridViewProps) {
  const { t } = useLocale()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({})
  const [resizingWidth, setResizingWidth] = useState<Record<string, number>>({})

  const orderedFields = useMemo(() => {
    const primary = getPrimaryField(fields)
    const rest = fields.filter((f) => f.id !== primary?.id)
    return primary ? [primary, ...rest] : fields
  }, [fields])

  const groupField = useMemo(
    () => fields.find((f) => f.id === groupByFieldId) ?? null,
    [fields, groupByFieldId],
  )

  const flatRows: FlatRowItem[] = useMemo(() => {
    if (!groupField) {
      return records.map((record, idx) => ({
        kind: 'record',
        record,
        rowIndex: idx,
      }))
    }

    const groups = new Map<
      string,
      { label: string; rawVal: CellValue; items: TableRecord[] }
    >()

    if (groupField.type === 'select' && groupField.config.options) {
      for (const opt of groupField.config.options) {
        groups.set(opt.id, { label: opt.label, rawVal: opt.id, items: [] })
      }
    }

    for (const rec of records) {
      const raw = rec.cells[groupField.id]
      let key = '__empty__'
      let label = t('ungrouped')
      if (groupField.type === 'select' && raw) {
        const opt = resolveSelectOption(groupField, raw)
        key = opt ? opt.id : String(raw)
        label = opt ? opt.label : String(raw)
      } else {
        const txt = getDisplayText(groupField, rec)
        if (txt) {
          key = txt
          label = txt
        }
      }
      if (!groups.has(key)) {
        groups.set(key, {
          label,
          rawVal: raw ?? '',
          items: [],
        })
      }
      groups.get(key)!.items.push(rec)
    }

    const result: FlatRowItem[] = []
    let counter = 0
    for (const [key, g] of groups.entries()) {
      if (g.items.length === 0 && key === '__empty__') continue
      result.push({
        kind: 'group',
        groupKey: key,
        label: g.label,
        count: g.items.length,
        rawGroupVal: g.rawVal,
      })
      if (!collapsedGroups[key]) {
        for (const rec of g.items) {
          result.push({
            kind: 'record',
            record: rec,
            rowIndex: counter++,
          })
        }
      }
    }
    return result
  }, [groupField, records, collapsedGroups, t])

  const columns = useMemo<ColumnDef<TableRecord>[]>(() => {
    return orderedFields.map((field, idx) => ({
      id: field.id,
      header: () => field.name,
      size: resizingWidth[field.id] ?? field.width ?? 150,
      cell: ({ row }) => (
        <CellRenderer
          field={field}
          record={row.original}
          onCommit={(fid, val) => onCellCommit(row.original.id, fid, val)}
          mode="grid"
          autoFocus={idx === 0 && row.original.id === autoFocusRecordId}
          onAutoFocusConsumed={onAutoFocusConsumed}
        />
      ),
    }))
  }, [
    orderedFields,
    resizingWidth,
    onCellCommit,
    autoFocusRecordId,
    onAutoFocusConsumed,
  ])

  const table = useReactTable({
    data: records,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
  })

  // Must NOT memoize on `[table]` alone because TanStack Table's instance ref is stable across data updates!
  const rowById = new Map(
    table.getRowModel().rows.map((r) => [r.original.id, r]),
  )

  const rowVirtualizer = useVirtualizer({
    count: flatRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) =>
      flatRows[index]?.kind === 'group' ? 36 : ROW_HEIGHT,
    overscan: 12,
  })

  function startResize(e: React.MouseEvent, field: Field) {
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startW = resizingWidth[field.id] ?? field.width ?? 150
    let latestW = startW

    const onMove = (ev: MouseEvent) => {
      latestW = Math.max(96, Math.min(480, startW + (ev.clientX - startX)))
      setResizingWidth((prev) => ({ ...prev, [field.id]: latestW }))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      if (latestW !== field.width) {
        onResizeField(field, latestW)
      }
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const allSelected =
    records.length > 0 && records.every((r) => selectedIds.has(r.id))

  const primaryField = orderedFields[0]
  const totalTableWidth =
    SELECT_COL_WIDTH +
    orderedFields.reduce(
      (sum, f) => sum + (resizingWidth[f.id] ?? f.width ?? 150),
      0,
    ) +
    ACTION_COL_WIDTH +
    44

  const aggOptions = [
    { value: 'none', label: t('agg_none') },
    { value: 'sum', label: t('agg_sum') },
    { value: 'avg', label: t('agg_avg') },
    { value: 'count', label: t('agg_count') },
    { value: 'empty', label: t('agg_empty') },
  ]

  // Empty state
  if (records.length === 0 && fields.length > 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-[var(--block)] p-10 text-center md:rounded-none">
        <div className="text-sm font-semibold text-[var(--text)]">
          {t('emptyRecords')}
        </div>
        <div className="mt-1 text-xs text-[var(--text-3)]">
          {t('emptyRecordsHint')}
        </div>
        <button
          type="button"
          onClick={() => onCreateRecord()}
          className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 text-xs font-medium text-white tb-hover-primary"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('newRecord')}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Desktop Virtualized Spreadsheet Grid (>= 768px) */}
      <div className="hidden min-h-0 flex-1 flex-col overflow-hidden bg-[var(--block)] md:flex">
        <div ref={scrollRef} className="relative flex-1 overflow-auto">
          <div style={{ minWidth: totalTableWidth }}>
            {/* Sticky Header */}
            <div className="sticky top-0 z-20 flex h-9 items-stretch border-b border-[var(--separator)] bg-[var(--block-2)] text-xs font-medium text-[var(--text-2)]">
              {/* Checkbox header (frozen left 0) */}
              <div
                className="sticky left-0 z-30 flex shrink-0 items-center justify-center border-r border-[var(--separator)] bg-[var(--block-2)]"
                style={{ width: SELECT_COL_WIDTH }}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={allSelected}
                  onClick={onToggleSelectAll}
                  className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                    allSelected
                      ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                      : 'border-[var(--fill-strong)] bg-[var(--block)]'
                  }`}
                >
                  {allSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                </button>
              </div>

              {orderedFields.map((field, idx) => {
                const width = resizingWidth[field.id] ?? field.width ?? 150
                const isFrozen = idx === 0
                const sortRule = sorts.find((s) => s.field_id === field.id)
                return (
                  <div
                    key={field.id}
                    className={`group relative flex shrink-0 items-center justify-between gap-1 border-r border-[var(--separator)] px-2.5 select-none ${
                      isFrozen
                        ? 'sticky z-30 bg-[var(--block-2)] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                        : ''
                    }`}
                    style={{
                      width,
                      left: isFrozen ? SELECT_COL_WIDTH : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onEditField(field)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left hover:text-[var(--text)]"
                      title={
                        field.type === 'formula'
                          ? `= ${field.config.expression ?? ''}`
                          : field.name
                      }
                    >
                      <FieldTypeIcon
                        type={field.type}
                        className={`h-3.5 w-3.5 shrink-0 ${
                          field.type === 'formula'
                            ? 'text-[var(--primary-text)]'
                            : 'text-[var(--text-3)]'
                        }`}
                      />
                      <span className="truncate">{field.name}</span>
                      {sortRule &&
                        (sortRule.direction === 'asc' ? (
                          <ArrowUpNarrowWide className="h-3 w-3 shrink-0 text-[var(--primary-text)]" />
                        ) : (
                          <ArrowDownWideNarrow className="h-3 w-3 shrink-0 text-[var(--primary-text)]" />
                        ))}
                    </button>

                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button
                          type="button"
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-3)] opacity-0 transition group-hover:opacity-100 hover:bg-[var(--fill-hover)] hover:text-[var(--text)]"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          align="end"
                          sideOffset={4}
                          collisionPadding={overlayCollisionPadding()}
                          className="z-[90] w-40 rounded-xl bg-[var(--overlay)] p-1 text-xs text-[var(--text)] animate-in fade-in-0 zoom-in-95 duration-150"
                          style={{ boxShadow: 'var(--overlay-shadow)' }}
                        >
                          <DropdownMenu.Item
                            onSelect={() => onEditField(field)}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-[var(--fill-hover)]"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[var(--text-3)]" />
                            <span>{t('editField')}</span>
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            onSelect={() => onSortField(field.id, 'asc')}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-[var(--fill-hover)]"
                          >
                            <ArrowUpNarrowWide className="h-3.5 w-3.5 text-[var(--text-3)]" />
                            <span>{t('sortAsc')}</span>
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            onSelect={() => onSortField(field.id, 'desc')}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-[var(--fill-hover)]"
                          >
                            <ArrowDownWideNarrow className="h-3.5 w-3.5 text-[var(--text-3)]" />
                            <span>{t('sortDesc')}</span>
                          </DropdownMenu.Item>
                          {['select', 'checkbox', 'member', 'date', 'text'].includes(
                            field.type,
                          ) && (
                            <DropdownMenu.Item
                              onSelect={() =>
                                onGroupByField(
                                  groupByFieldId === field.id ? null : field.id,
                                )
                              }
                              className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-[var(--fill-hover)]"
                            >
                              <Layers className="h-3.5 w-3.5 text-[var(--text-3)]" />
                              <span>{t('groupBy')}</span>
                            </DropdownMenu.Item>
                          )}
                          {!field.is_primary && (
                            <>
                              <DropdownMenu.Separator className="my-1 h-px bg-[var(--separator)]" />
                              <DropdownMenu.Item
                                onSelect={() => onDeleteField(field)}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[var(--danger-text)] outline-none data-[highlighted]:bg-[var(--danger-soft)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>{t('delete')}</span>
                              </DropdownMenu.Item>
                            </>
                          )}
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>

                    {/* Column resize handle */}
                    <div
                      onMouseDown={(e) => startResize(e, field)}
                      className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--brand)]/60"
                    />
                  </div>
                )
              })}

              {/* Row actions column header */}
              <div
                className="flex shrink-0 items-center justify-center border-r border-[var(--separator)]"
                style={{ width: ACTION_COL_WIDTH }}
              />

              {/* Add field button */}
              <button
                type="button"
                onClick={onAddField}
                title={t('addField')}
                className="flex w-11 shrink-0 items-center justify-center text-[var(--text-3)] transition hover:bg-[var(--fill-hover)] hover:text-[var(--primary-text)]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Virtualized Rows */}
            <div
              style={{
                height: rowVirtualizer.getTotalSize(),
                position: 'relative',
              }}
            >
              {rowVirtualizer.getVirtualItems().map((vRow) => {
                const item = flatRows[vRow.index]
                if (!item) return null

                if (item.kind === 'group') {
                  const isCollapsed = Boolean(collapsedGroups[item.groupKey])
                  return (
                    <div
                      key={`grp-${item.groupKey}`}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: vRow.size,
                        transform: `translateY(${vRow.start}px)`,
                      }}
                      className="flex items-center gap-2 border-b border-[var(--separator)] bg-[var(--fill-subtle)] px-3 text-xs font-semibold text-[var(--text)]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [item.groupKey]: !prev[item.groupKey],
                          }))
                        }
                        className="flex items-center gap-1.5"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-3)]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-[var(--text-3)]" />
                        )}
                        <span>{item.label}</span>
                        <span className="rounded-full bg-[var(--fill)] px-2 py-0.5 text-[11px] font-normal tabular-nums text-[var(--text-3)]">
                          {item.count}
                        </span>
                      </button>
                      {groupField && (
                        <button
                          type="button"
                          onClick={() =>
                            onCreateRecord(
                              item.groupKey === '__empty__'
                                ? {}
                                : { [groupField.id]: item.rawGroupVal },
                            )
                          }
                          className="ml-2 inline-flex h-5 items-center gap-1 rounded px-1.5 text-[11px] font-normal text-[var(--text-3)] hover:bg-[var(--fill-hover)] hover:text-[var(--text)]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>{t('newRecordShort')}</span>
                        </button>
                      )}
                    </div>
                  )
                }

                const rec = item.record
                const rowModel = rowById.get(rec.id)
                const isSelected = selectedIds.has(rec.id)

                return (
                  <div
                    key={rec.id}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: vRow.size,
                      transform: `translateY(${vRow.start}px)`,
                    }}
                    className={`group flex items-stretch border-b border-[var(--separator)] transition-colors ${
                      isSelected
                        ? 'bg-[var(--primary-soft)]/50'
                        : 'bg-[var(--block)] tb-hover-block'
                    }`}
                  >
                    {/* Checkbox + row expand (frozen left 0) */}
                    <div
                      className="sticky left-0 z-10 flex shrink-0 items-center justify-center border-r border-[var(--separator)] bg-inherit"
                      style={{ width: SELECT_COL_WIDTH }}
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        onClick={() => onToggleSelect(rec.id)}
                        className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                          isSelected
                            ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                            : 'border-[var(--fill-strong)] bg-[var(--block)] opacity-60 group-hover:opacity-100'
                        }`}
                      >
                        {isSelected && (
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        )}
                      </button>
                    </div>

                    {rowModel
                      ? rowModel.getVisibleCells().map((cell, idx) => {
                          const field = orderedFields[idx]
                          const width =
                            resizingWidth[field.id] ?? field.width ?? 150
                          const isFrozen = idx === 0
                          return (
                            <div
                              key={cell.id}
                              className={`flex shrink-0 items-center overflow-hidden border-r border-[var(--separator)] px-2.5 ${
                                isFrozen
                                  ? 'sticky z-10 bg-inherit shadow-[2px_0_6px_-2px_rgba(0,0,0,0.06)]'
                                  : ''
                              }`}
                              style={{
                                width,
                                left: isFrozen ? SELECT_COL_WIDTH : undefined,
                              }}
                            >
                              <div className="min-w-0 flex-1">
                                {flexRender(
                                  cell.column.columnDef.cell,
                                  cell.getContext(),
                                )}
                              </div>
                              {isFrozen && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onOpenRecord(rec)
                                  }}
                                  title={t('recordDetail')}
                                  className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-3)] opacity-0 transition group-hover:opacity-100 hover:bg-[var(--fill-hover)] hover:text-[var(--primary-text)]"
                                >
                                  <Expand className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )
                        })
                      : null}

                    {/* Quick row actions: Convert to DooTask Task + Delete */}
                    <div
                      className="flex shrink-0 items-center justify-center gap-1 border-r border-[var(--separator)] px-1"
                      style={{ width: ACTION_COL_WIDTH }}
                    >
                      <button
                        type="button"
                        onClick={() => onCreateTaskFromRecord(rec)}
                        title={t('toDooTaskTask')}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-3)] opacity-70 transition hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)] hover:opacity-100"
                      >
                        <ListPlus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(rec)}
                        title={t('delete')}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-3)] opacity-70 transition hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="w-11 shrink-0" />
                  </div>
                )
              })}
            </div>

            {/* Quick inline add row */}
            <div className="flex h-9 items-center border-b border-[var(--separator)] px-3">
              <button
                type="button"
                onClick={() => onCreateRecord()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-3)] transition hover:text-[var(--primary-text)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('newRecord')}</span>
              </button>
            </div>

            {/* Sticky Summary Footer (SUM / AVG / COUNT / EMPTY) */}
            <div className="sticky bottom-0 z-20 flex h-9 items-stretch border-t border-[var(--separator)] bg-[var(--block-2)] text-xs">
              <div
                className="sticky left-0 z-30 flex shrink-0 items-center justify-center border-r border-[var(--separator)] bg-[var(--block-2)] text-[11px] tabular-nums text-[var(--text-3)]"
                style={{ width: SELECT_COL_WIDTH }}
              >
                {records.length}
              </div>

              {orderedFields.map((field, idx) => {
                const width = resizingWidth[field.id] ?? field.width ?? 150
                const isFrozen = idx === 0
                const defaultAgg: SummaryAggType =
                  field.type === 'number' ||
                  (field.type === 'formula' && field.config.format !== 'text')
                    ? 'sum'
                    : idx === 0
                      ? 'count'
                      : 'none'
                const currentAgg = summaryConfig[field.id] ?? defaultAgg
                const val = computeSummaryValue(field, records, currentAgg)
                return (
                  <div
                    key={field.id}
                    className={`flex shrink-0 items-center justify-between gap-1 border-r border-[var(--separator)] px-2 ${
                      isFrozen
                        ? 'sticky z-30 bg-[var(--block-2)] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.06)]'
                        : ''
                    }`}
                    style={{
                      width,
                      left: isFrozen ? SELECT_COL_WIDTH : undefined,
                    }}
                  >
                    <AppSelect
                      variant="compact"
                      className="h-6 bg-transparent px-1 text-[11px] text-[var(--text-3)] hover:bg-[var(--fill)]"
                      value={currentAgg}
                      onValueChange={(v) =>
                        onSummaryChange(field.id, v as SummaryAggType)
                      }
                      options={aggOptions}
                    />
                    {val && (
                      <span className="truncate font-semibold tabular-nums text-[var(--text)]">
                        {val}
                      </span>
                    )}
                  </div>
                )
              })}

              <div style={{ width: ACTION_COL_WIDTH + 44 }} className="shrink-0" />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Filled-Surface Card List (< 768px, zero horizontal scroll) */}
      <div className="tb-safe-bottom flex-1 space-y-2.5 overflow-y-auto md:hidden">
        {records.map((rec) => {
          const title = primaryField
            ? getDisplayText(primaryField, rec) || '未命名记录'
            : rec.id
          const statusField = orderedFields.find((f) => f.type === 'select')
          const statusOpt = statusField
            ? resolveSelectOption(statusField, rec.cells[statusField.id])
            : null
          const memberField = orderedFields.find((f) => f.type === 'member')
          const members =
            memberField && Array.isArray(rec.cells[memberField.id])
              ? (rec.cells[memberField.id] as MemberRef[])
              : []
          const metricFields = orderedFields
            .filter(
              (f) =>
                f.id !== primaryField?.id &&
                f.id !== statusField?.id &&
                f.id !== memberField?.id,
            )
            .slice(0, 4)

          return (
            <div
              key={rec.id}
              onClick={() => onOpenRecord(rec)}
              className="space-y-2.5 rounded-2xl bg-[var(--block)] p-3.5 active:bg-[var(--block-hover)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 text-sm font-semibold leading-snug text-[var(--text)]">
                  {title}
                </div>
                {statusOpt && (
                  <OptionPill
                    label={statusOpt.label}
                    color={statusOpt.color}
                    size="xs"
                  />
                )}
              </div>

              {metricFields.length > 0 && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--fill-subtle)] p-2.5">
                  {metricFields.map((mf) => {
                    const display = getDisplayText(mf, rec)
                    const isFormula = mf.type === 'formula'
                    return (
                      <div key={mf.id} className="min-w-0">
                        <div className="flex items-center gap-1 text-[11px] text-[var(--text-3)]">
                          {isFormula && (
                            <Sigma className="h-3 w-3 shrink-0 text-[var(--primary-text)]" />
                          )}
                          <span className="truncate">{mf.name}</span>
                        </div>
                        <div
                          className={`mt-0.5 truncate text-xs font-medium tabular-nums ${
                            isFormula
                              ? 'text-[var(--primary-text)]'
                              : 'text-[var(--text)]'
                          }`}
                        >
                          {display || '—'}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-[var(--separator)] pt-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1">
                  {members.slice(0, 2).map((m) => (
                    <MemberChip key={m.userid} member={m} compact />
                  ))}
                </div>
                <div
                  className="flex shrink-0 items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onCreateTaskFromRecord(rec)}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 text-[11px] font-medium text-[var(--primary-text)]"
                  >
                    <ListPlus className="h-3 w-3" />
                    <span>{t('toDooTaskTask')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecord(rec)}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--fill)] text-[var(--text-3)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
