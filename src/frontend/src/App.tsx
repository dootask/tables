import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  LayoutGrid,
  PanelLeft,
  Plus,
  Sparkles,
  Table2,
  TableProperties,
} from 'lucide-react'
import { Toaster } from 'sonner'
import { FieldEditorModal } from '@/components/FieldEditorModal'
import { ImportModal } from '@/components/ImportModal'
import { KanbanView } from '@/components/KanbanView'
import { RecordDetailDrawer } from '@/components/RecordDetailDrawer'
import { ShareDialogModal } from '@/components/ShareDialogModal'
import { Sidebar } from '@/components/Sidebar'
import { TableGridView } from '@/components/TableGridView'
import { TemplatesView } from '@/components/TemplatesView'
import { Toolbar } from '@/components/Toolbar'
import { TableNameModal, WorkbookModal } from '@/components/WorkbookModal'
import {
  ApiError,
  batchCreateRecordsApi,
  batchDeleteRecordsApi,
  connectTableEvents,
  createFieldApi,
  createRecordApi,
  createTableApi,
  createWorkbookApi,
  deleteFieldApi,
  deleteRecordApi,
  deleteTableApi,
  deleteWorkbookApi,
  fetchTableDetail,
  fetchTemplates,
  fetchWorkbooks,
  updateFieldApi,
  updateRecordApi,
  updateTableApi,
  updateWorkbookApi,
} from '@/lib/api'
import {
  confirmAction,
  openDooTaskAddTask,
  showToast,
  useDooTask,
} from '@/lib/dootask'
import { exportTableToXlsx } from '@/lib/excel'
import {
  buildTaskPayloadFromRecord,
  filterAndSortRecords,
} from '@/lib/format'
import {
  initFormulaEngine,
  recomputeAllRecordsLocally,
  recomputeRecordLocally,
} from '@/lib/formula-engine'
import { useLocale } from '@/lib/i18n'
import type {
  CellValue,
  Field,
  FieldConfig,
  FieldType,
  FilterCondition,
  SortRule,
  SummaryAggType,
  TableDetail,
  TableRecord,
  TableSummary,
  TemplateInfo,
  TopTab,
  ViewConfig,
  Workbook,
} from '@/lib/types'

export function App() {
  const { locale, t } = useLocale()
  const { status: hostStatus, theme } = useDooTask()

  // Top-level navigation & layout
  const [activeTab, setActiveTab] = useState<TopTab>('grid')
  const [sidebarDesktopOpen, setSidebarDesktopOpen] = useState(true)
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false)

  // Data state
  const [workbooks, setWorkbooks] = useState<Workbook[]>([])
  const [templates, setTemplates] = useState<TemplateInfo[]>([])
  const [activeWorkbookId, setActiveWorkbookId] = useState<string | null>(null)
  const [activeTableId, setActiveTableId] = useState<string | null>(null)
  const [tableDetail, setTableDetail] = useState<TableDetail | null>(null)
  const [loadingBoot, setLoadingBoot] = useState(true)
  const [loadingTable, setLoadingTable] = useState(false)
  const [sseConnected, setSseConnected] = useState(false)
  const [exporting, setExporting] = useState(false)

  // View state
  const [keyword, setKeyword] = useState('')
  const [filters, setFilters] = useState<FilterCondition[]>([])
  const [sorts, setSorts] = useState<SortRule[]>([])
  const [groupByFieldId, setGroupByFieldId] = useState<string | null>(null)
  const [kanbanFieldId, setKanbanFieldId] = useState<string | null>(null)
  const [summaryConfig, setSummaryConfig] = useState<
    Record<string, SummaryAggType>
  >({})
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Modals & Drawers
  const [detailRecordId, setDetailRecordId] = useState<string | null>(null)
  const [createDrawer, setCreateDrawer] = useState<{
    open: boolean
    initialCells?: Record<string, CellValue>
  }>({ open: false })
  const [autoFocusRecordId, setAutoFocusRecordId] = useState<string | null>(
    null,
  )
  const [fieldModal, setFieldModal] = useState<{
    open: boolean
    field: Field | null
    defaultType?: FieldType
  }>({ open: false, field: null })
  const [workbookModal, setWorkbookModal] = useState<{
    open: boolean
    workbook: Workbook | null
  }>({ open: false, workbook: null })
  const [tableModal, setTableModal] = useState<{
    open: boolean
    workbookId: string | null
    table: TableSummary | null
  }>({ open: false, workbookId: null, table: null })
  const [importOpen, setImportOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)

  const tableDetailRef = useRef<TableDetail | null>(null)
  tableDetailRef.current = tableDetail

  // Initialize MoonBit isomorphic formula engine on mount (Wasm-GC -> JS fallback)
  useEffect(() => {
    void initFormulaEngine()
  }, [])

  // Load workbooks & templates once host handshake finishes
  const refreshWorkbooks = useCallback(
    async (preferTableId?: string | null) => {
      try {
        const [wbs, tpls] = await Promise.all([
          fetchWorkbooks(),
          fetchTemplates().catch(() => [] as TemplateInfo[]),
        ])
        setWorkbooks(wbs)
        if (tpls.length > 0) setTemplates(tpls)

        if (wbs.length === 0) {
          setActiveWorkbookId(null)
          setActiveTableId(null)
          setTableDetail(null)
          return
        }

        // Resolve target workbook + table
        const targetId = preferTableId ?? activeTableId
        if (targetId) {
          for (const wb of wbs) {
            const hit = wb.tables.find((tb) => tb.id === targetId)
            if (hit) {
              setActiveWorkbookId(wb.id)
              setActiveTableId(hit.id)
              return
            }
          }
        }
        const firstWb = wbs.find((wb) => wb.tables.length > 0) ?? wbs[0]
        setActiveWorkbookId(firstWb.id)
        setActiveTableId(firstWb.tables[0]?.id ?? null)
      } catch (err) {
        await showToast('error', (err as Error).message)
      }
    },
    [activeTableId],
  )

  useEffect(() => {
    if (hostStatus === 'loading') return
    let cancelled = false
    setLoadingBoot(true)
    void refreshWorkbooks().finally(() => {
      if (!cancelled) setLoadingBoot(false)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostStatus])

  // Load active table details
  const loadTable = useCallback(async (tableId: string) => {
    setLoadingTable(true)
    try {
      const detail = await fetchTableDetail(tableId)
      setTableDetail(detail)
      setSelectedIds(new Set())

      // Restore persisted view settings if present
      const gridView = detail.views?.find((v) => v.type === 'grid')
      const kanbanView = detail.views?.find((v) => v.type === 'kanban')
      setFilters(gridView?.filters ?? [])
      setSorts(gridView?.sorts ?? [])
      setGroupByFieldId(gridView?.group_by_field_id ?? null)
      setSummaryConfig(gridView?.summary ?? {})
      const firstSelect = detail.fields.find((f) => f.type === 'select')
      setKanbanFieldId(kanbanView?.kanban_field_id ?? firstSelect?.id ?? null)
    } catch (err) {
      await showToast('error', (err as Error).message)
    } finally {
      setLoadingTable(false)
    }
  }, [])

  useEffect(() => {
    if (!activeTableId) {
      setTableDetail(null)
      return
    }
    void loadTable(activeTableId)
  }, [activeTableId, loadTable])

  // Real-time SSE sync for active table
  useEffect(() => {
    if (!activeTableId || hostStatus === 'loading') return
    return connectTableEvents(activeTableId, {
      onStatus: setSseConnected,
      onRecordCreated: (rec) => {
        setTableDetail((prev) => {
          if (!prev || prev.table.id !== activeTableId) return prev
          if (prev.records.some((r) => r.id === rec.id)) return prev
          return { ...prev, records: [...prev.records, rec] }
        })
      },
      onRecordUpdated: (rec) => {
        setTableDetail((prev) => {
          if (!prev || prev.table.id !== activeTableId) return prev
          const exists = prev.records.some((r) => r.id === rec.id)
          return {
            ...prev,
            records: exists
              ? prev.records.map((r) =>
                  r.id === rec.id && rec.version >= r.version ? rec : r,
                )
              : [...prev.records, rec],
          }
        })
      },
      onRecordDeleted: (payload) => {
        const deletedIds = new Set(
          'ids' in payload ? payload.ids : [payload.id],
        )
        setTableDetail((prev) => {
          if (!prev || prev.table.id !== activeTableId) return prev
          return {
            ...prev,
            records: prev.records.filter((r) => !deletedIds.has(r.id)),
          }
        })
      },
      onSchemaUpdated: () => {
        void loadTable(activeTableId)
      },
    })
  }, [activeTableId, hostStatus, loadTable])

  // Persist view config debounced
  const persistViewTimer = useRef<number | null>(null)
  const schedulePersistViews = useCallback(
    (next: {
      filters?: FilterCondition[]
      sorts?: SortRule[]
      groupByFieldId?: string | null
      kanbanFieldId?: string | null
      summaryConfig?: Record<string, SummaryAggType>
    }) => {
      if (!activeTableId) return
      if (persistViewTimer.current) {
        window.clearTimeout(persistViewTimer.current)
      }
      persistViewTimer.current = window.setTimeout(() => {
        const views: ViewConfig[] = [
          {
            id: 'view_grid',
            type: 'grid',
            name: 'Grid',
            group_by_field_id: next.groupByFieldId ?? groupByFieldId,
            filters: next.filters ?? filters,
            sorts: next.sorts ?? sorts,
            summary: next.summaryConfig ?? summaryConfig,
          },
          {
            id: 'view_kanban',
            type: 'kanban',
            name: 'Kanban',
            kanban_field_id: next.kanbanFieldId ?? kanbanFieldId,
          },
        ]
        void updateTableApi(activeTableId, { views }).catch(() => {})
      }, 600)
    },
    [
      activeTableId,
      filters,
      sorts,
      groupByFieldId,
      kanbanFieldId,
      summaryConfig,
    ],
  )

  const fields = tableDetail?.fields ?? []
  const records = tableDetail?.records ?? []

  const filteredRecords = useMemo(
    () => filterAndSortRecords(records, fields, keyword, filters, sorts),
    [records, fields, keyword, filters, sorts],
  )

  const detailRecord = useMemo(
    () => records.find((r) => r.id === detailRecordId) ?? null,
    [records, detailRecordId],
  )

  // Cell edit with instant MoonBit local formula recalculation + PATCH
  const handleCellCommit = useCallback(
    async (recordId: string, fieldId: string, value: CellValue) => {
      const current = tableDetailRef.current
      if (!current) return
      const target = current.records.find((r) => r.id === recordId)
      if (!target) return

      const optimisticRaw: TableRecord = {
        ...target,
        cells: { ...target.cells, [fieldId]: value },
      }
      const optimistic = recomputeRecordLocally(current.fields, optimisticRaw)

      // Optimistic update immediately
      setTableDetail((prev) =>
        prev
          ? {
              ...prev,
              records: prev.records.map((r) =>
                r.id === recordId ? optimistic : r,
              ),
            }
          : prev,
      )

      try {
        const saved = await updateRecordApi(
          recordId,
          { [fieldId]: value },
          target.version,
        )
        setTableDetail((prev) =>
          prev
            ? {
                ...prev,
                records: prev.records.map((r) =>
                  r.id === recordId ? saved : r,
                ),
              }
            : prev,
        )
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          await showToast('warning', t('versionConflict'))
          if (err.conflictRecord) {
            setTableDetail((prev) =>
              prev
                ? {
                    ...prev,
                    records: prev.records.map((r) =>
                      r.id === recordId ? err.conflictRecord! : r,
                    ),
                  }
                : prev,
            )
          } else if (activeTableId) {
            void loadTable(activeTableId)
          }
          return
        }
        // Revert on error
        setTableDetail((prev) =>
          prev
            ? {
                ...prev,
                records: prev.records.map((r) =>
                  r.id === recordId ? target : r,
                ),
              }
            : prev,
        )
        await showToast('error', (err as Error).message)
      }
    },
    [activeTableId, loadTable, t],
  )

  async function handleCreateRecord(
    initialCells: Record<string, CellValue> = {},
    options?: { autoFocusInline?: boolean },
  ) {
    if (!activeTableId) return
    try {
      const created = await createRecordApi(activeTableId, initialCells)
      setTableDetail((prev) => {
        if (!prev) return prev
        if (prev.records.some((r) => r.id === created.id)) return prev
        return { ...prev, records: [...prev.records, created] }
      })
      setWorkbooks((prev) =>
        prev.map((wb) => ({
          ...wb,
          tables: wb.tables.map((tb) =>
            tb.id === activeTableId
              ? { ...tb, record_count: tb.record_count + 1 }
              : tb,
          ),
        })),
      )
      if (options?.autoFocusInline && window.innerWidth >= 768) {
        setAutoFocusRecordId(created.id)
      }
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  async function handleDeleteRecord(record: TableRecord) {
    const ok = await confirmAction({
      title: t('deleteRecordTitle'),
      content: t('deleteRecordDesc'),
      okType: 'danger',
    })
    if (!ok) return
    try {
      await deleteRecordApi(record.id)
      setTableDetail((prev) =>
        prev
          ? { ...prev, records: prev.records.filter((r) => r.id !== record.id) }
          : prev,
      )
      setWorkbooks((prev) =>
        prev.map((wb) => ({
          ...wb,
          tables: wb.tables.map((tb) =>
            tb.id === activeTableId
              ? { ...tb, record_count: Math.max(0, tb.record_count - 1) }
              : tb,
          ),
        })),
      )
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.delete(record.id)
        return next
      })
      if (detailRecordId === record.id) setDetailRecordId(null)
      await showToast('success', t('deleted'))
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  async function handleBatchDelete() {
    if (!activeTableId || selectedIds.size === 0) return
    const ids = Array.from(selectedIds)
    const ok = await confirmAction({
      title: t('batchDeleteTitle'),
      content: t('batchDeleteDesc', { n: ids.length }),
      okType: 'danger',
    })
    if (!ok) return
    try {
      await batchDeleteRecordsApi(activeTableId, ids)
      const idSet = new Set(ids)
      setTableDetail((prev) =>
        prev
          ? {
              ...prev,
              records: prev.records.filter((r) => !idSet.has(r.id)),
            }
          : prev,
      )
      setSelectedIds(new Set())
      await showToast('success', t('deleted'))
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  async function handleCreateTaskFromRecord(record: TableRecord) {
    if (!tableDetail) return
    const payload = buildTaskPayloadFromRecord(
      tableDetail.table.name,
      tableDetail.fields,
      record,
    )
    const res = await openDooTaskAddTask(payload)
    if (res === 'unsupported') {
      await showToast('info', t('taskStandaloneHint'))
    }
  }

  // Field CRUD
  async function handleSubmitField(payload: {
    name: string
    type: FieldType
    config: FieldConfig
    width: number
  }) {
    if (!activeTableId) return
    try {
      if (fieldModal.field) {
        const updated = await updateFieldApi(fieldModal.field.id, payload)
        setTableDetail((prev) => {
          if (!prev) return prev
          const nextFields = prev.fields.map((f) =>
            f.id === updated.id ? updated : f,
          )
          return {
            ...prev,
            fields: nextFields,
            records: recomputeAllRecordsLocally(nextFields, prev.records),
          }
        })
        await showToast('success', t('saved'))
      } else {
        const created = await createFieldApi(activeTableId, payload)
        setTableDetail((prev) => {
          if (!prev) return prev
          const nextFields = [...prev.fields, created]
          return {
            ...prev,
            fields: nextFields,
            records: recomputeAllRecordsLocally(nextFields, prev.records),
          }
        })
        await showToast('success', t('created'))
      }
      // Refresh authoritative server formula evaluation
      void loadTable(activeTableId)
    } catch (err) {
      await showToast('error', (err as Error).message)
      throw err
    }
  }

  async function handleDeleteField(field: Field) {
    if (!activeTableId) return
    const ok = await confirmAction({
      title: t('deleteFieldTitle'),
      content: t('deleteFieldDesc', { name: field.name }),
      okType: 'danger',
    })
    if (!ok) return
    try {
      await deleteFieldApi(field.id)
      await showToast('success', t('deleted'))
      await loadTable(activeTableId)
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  async function handleResizeField(field: Field, width: number) {
    setTableDetail((prev) =>
      prev
        ? {
            ...prev,
            fields: prev.fields.map((f) =>
              f.id === field.id ? { ...f, width } : f,
            ),
          }
        : prev,
    )
    try {
      await updateFieldApi(field.id, { width })
    } catch {
      // ignore non-fatal width save errors
    }
  }

  // Workbook & Table CRUD
  async function handleSubmitWorkbook(payload: {
    name: string
    description?: string
    template_id?: string
  }) {
    try {
      if (workbookModal.workbook) {
        await updateWorkbookApi(workbookModal.workbook.id, {
          name: payload.name,
          description: payload.description,
        })
        await showToast('success', t('saved'))
        await refreshWorkbooks(activeTableId)
      } else {
        const created = await createWorkbookApi(payload)
        await showToast('success', t('created'))
        const firstTblId = created.tables?.[0]?.id ?? null
        await refreshWorkbooks(firstTblId)
        setActiveTab('grid')
      }
    } catch (err) {
      await showToast('error', (err as Error).message)
      throw err
    }
  }

  async function handleDeleteWorkbook(wb: Workbook) {
    const ok = await confirmAction({
      title: t('deleteWorkbookTitle'),
      content: t('deleteWorkbookDesc', { name: wb.name }),
      okType: 'danger',
    })
    if (!ok) return
    try {
      await deleteWorkbookApi(wb.id)
      await showToast('success', t('deleted'))
      await refreshWorkbooks(null)
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  async function handleSubmitTable(name: string) {
    try {
      if (tableModal.table) {
        await updateTableApi(tableModal.table.id, { name })
        await showToast('success', t('saved'))
        await refreshWorkbooks(tableModal.table.id)
        if (activeTableId === tableModal.table.id) {
          setTableDetail((prev) =>
            prev ? { ...prev, table: { ...prev.table, name } } : prev,
          )
        }
      } else if (tableModal.workbookId) {
        const created = await createTableApi(tableModal.workbookId, { name })
        const newId = 'id' in created ? created.id : created.table.id
        await showToast('success', t('created'))
        await refreshWorkbooks(newId)
        setActiveTab('grid')
      }
    } catch (err) {
      await showToast('error', (err as Error).message)
      throw err
    }
  }

  async function handleDeleteTable(tbl: TableSummary) {
    const ok = await confirmAction({
      title: t('deleteTableTitle'),
      content: t('deleteTableDesc', { name: tbl.name }),
      okType: 'danger',
    })
    if (!ok) return
    try {
      await deleteTableApi(tbl.id)
      await showToast('success', t('deleted'))
      await refreshWorkbooks(activeTableId === tbl.id ? null : activeTableId)
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  // Templates actions
  async function handleCreateWorkbookFromTemplate(tpl: TemplateInfo) {
    try {
      const name = locale === 'en' ? tpl.name_en || tpl.name : tpl.name
      const created = await createWorkbookApi({
        name,
        template_id: tpl.id,
      })
      const firstTblId = created.tables?.[0]?.id ?? null
      await refreshWorkbooks(firstTblId)
      setActiveTab('grid')
      await showToast('success', t('created'))
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  async function handleCreateTableFromTemplate(tpl: TemplateInfo) {
    if (!activeWorkbookId) return
    try {
      const name = locale === 'en' ? tpl.name_en || tpl.name : tpl.name
      const created = await createTableApi(activeWorkbookId, {
        name,
        template_id: tpl.id,
      })
      const newId = 'id' in created ? created.id : created.table.id
      await refreshWorkbooks(newId)
      setActiveTab('grid')
      await showToast('success', t('created'))
    } catch (err) {
      await showToast('error', (err as Error).message)
    }
  }

  // Excel / CSV Import & Export
  async function handleImportNewTable(payload: {
    name: string
    fields: Array<{
      name: string
      type: FieldType
      config: FieldConfig
      width: number
    }>
    records: Array<{ cells: Record<string, CellValue> }>
  }) {
    let targetWbId = activeWorkbookId
    if (!targetWbId) {
      const wb = await createWorkbookApi({ name: payload.name })
      targetWbId = wb.id
    }
    const created = await createTableApi(targetWbId, payload)
    const newId = 'id' in created ? created.id : created.table.id
    await refreshWorkbooks(newId)
    setActiveTab('grid')
    await showToast('success', t('importSuccess', { n: payload.records.length }))
  }

  async function handleImportAppend(
    rows: Array<{ cells: Record<string, CellValue> }>,
  ) {
    if (!activeTableId) return
    const res = await batchCreateRecordsApi(activeTableId, rows)
    await loadTable(activeTableId)
    await refreshWorkbooks(activeTableId)
    await showToast('success', t('importSuccess', { n: res.created }))
  }

  async function handleExportXlsx() {
    if (!tableDetail) return
    setExporting(true)
    try {
      await exportTableToXlsx(
        tableDetail.table.name,
        tableDetail.fields,
        filteredRecords,
      )
      await showToast('success', t('exportSuccess'))
    } catch (err) {
      await showToast('error', (err as Error).message)
    } finally {
      setExporting(false)
    }
  }

  const tabs: Array<{ id: TopTab; label: string; icon: typeof Table2 }> = [
    { id: 'grid', label: t('tabGrid'), icon: Table2 },
    { id: 'kanban', label: t('tabKanban'), icon: LayoutGrid },
    { id: 'templates', label: t('tabTemplates'), icon: Sparkles },
  ]

  const headerTitle =
    activeTab === 'templates'
      ? t('appTitle')
      : tableDetail?.table.name || t('appTitle')

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--canvas)]">
      <Toaster
        position="top-center"
        theme={theme}
        richColors
        toastOptions={{ duration: 2600 }}
      />

      {/* Transparent, borderless immersive topbar aligned with DooTask capsule */}
      <header
        className="flex shrink-0 items-center gap-2.5 bg-transparent pl-4 md:gap-3 md:pl-6"
        style={{
          paddingTop: 'var(--capsule-top, 12px)',
          paddingBottom: '12px',
          paddingRight: 'var(--capsule-inset, 24px)',
          minHeight:
            'calc(var(--capsule-top, 12px) + var(--capsule-height, 30px) + 12px)',
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5 md:gap-3">
          {/* Sidebar toggle (desktop collapses left sidebar; mobile opens drawer) */}
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 768) {
                setSidebarMobileOpen(true)
              } else {
                setSidebarDesktopOpen((v) => !v)
              }
            }}
            title={t('sidebarToggle')}
            className="flex h-[var(--capsule-height,30px)] w-[var(--capsule-height,30px)] shrink-0 items-center justify-center rounded-lg text-[var(--text-2)] transition tb-hover-fill hover:text-[var(--text)] md:h-8 md:w-8"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          {/* 28×28 brand-green icon box + title */}
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <TableProperties className="h-4 w-4" />
            </span>
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-foreground">
              {headerTitle}
            </h1>
          </div>

          {/* Desktop gray segmented pill rail with white active tab */}
          <nav className="hidden items-center gap-0.5 rounded-xl border border-border/40 bg-muted/80 p-0.5 md:inline-flex">
            {tabs.map((item) => {
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex h-[28px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 text-[13px] transition-all duration-150 ${
                    active
                      ? 'bg-[var(--segment)] font-semibold text-foreground shadow-xs'
                      : 'font-medium text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Right brand-green pill primary CTA aligned with capsule */}
        {activeTab === 'templates' ? (
          <button
            type="button"
            onClick={() => setWorkbookModal({ open: true, workbook: null })}
            className="inline-flex h-[var(--capsule-height,30px)] shrink-0 items-center justify-center gap-1 rounded-full bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition tb-hover-primary md:h-8"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('newWorkbook')}</span>
            <span className="sm:hidden">{t('newRecordShort')}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!activeTableId}
            onClick={() => {
              setDetailRecordId(null)
              setCreateDrawer({ open: true })
            }}
            className="inline-flex h-[var(--capsule-height,30px)] shrink-0 items-center justify-center gap-1 rounded-full bg-primary px-3.5 text-[13px] font-medium text-primary-foreground transition tb-hover-primary disabled:opacity-50 md:h-8"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('newRecord')}</span>
            <span className="sm:hidden">{t('newRecordShort')}</span>
          </button>
        )}
      </header>

      {/* Mobile compact segmented pill bar (transparent, borderless) */}
      <div className="bg-transparent px-4 pb-1.5 md:hidden">
        <div className="flex items-center gap-0.5 rounded-xl border border-border/40 bg-muted/80 p-0.5">
          {tabs.map((item) => {
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex h-[28px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] px-2 text-[13px] transition-all duration-150 ${
                  active
                    ? 'bg-[var(--segment)] font-semibold text-foreground shadow-xs'
                    : 'font-medium text-muted-foreground'
                }`}
              >
                <span className="truncate">{item.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main Content Area: Symmetrical outer padding + unified desktop workspace card */}
      <div className="flex min-h-0 flex-1 overflow-hidden px-4 pb-4 pt-0.5 md:px-6 md:pb-6">
        <div
          className={`flex min-h-0 min-w-0 flex-1 overflow-hidden ${
            activeTab === 'templates'
              ? ''
              : 'md:rounded-2xl md:border md:border-[var(--separator)] md:bg-[var(--block)]'
          }`}
        >
          <Sidebar
            workbooks={workbooks}
            activeWorkbookId={activeWorkbookId}
            activeTableId={activeTableId}
            desktopOpen={sidebarDesktopOpen && activeTab !== 'templates'}
            mobileOpen={sidebarMobileOpen}
            onCloseMobile={() => setSidebarMobileOpen(false)}
            onSelectTable={(wbId, tblId) => {
              setActiveWorkbookId(wbId)
              setActiveTableId(tblId)
              if (activeTab === 'templates') setActiveTab('grid')
            }}
            onCreateWorkbook={() =>
              setWorkbookModal({ open: true, workbook: null })
            }
            onEditWorkbook={(wb) =>
              setWorkbookModal({ open: true, workbook: wb })
            }
            onDeleteWorkbook={(wb) => void handleDeleteWorkbook(wb)}
            onCreateTable={(wbId) =>
              setTableModal({ open: true, workbookId: wbId, table: null })
            }
            onEditTable={(tbl) =>
              setTableModal({
                open: true,
                workbookId: tbl.workbook_id,
                table: tbl,
              })
            }
            onDeleteTable={(tbl) => void handleDeleteTable(tbl)}
          />

          <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-hidden md:gap-0">
          {activeTab === 'templates' ? (
            <TemplatesView
              templates={templates}
              hasActiveWorkbook={Boolean(activeWorkbookId)}
              onCreateWorkbookFromTemplate={handleCreateWorkbookFromTemplate}
              onCreateTableFromTemplate={handleCreateTableFromTemplate}
            />
          ) : loadingBoot ? (
            <div className="flex flex-1 items-center justify-center rounded-2xl bg-[var(--block)] text-sm text-[var(--text-3)]">
              {t('loading')}
            </div>
          ) : !activeTableId ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-[var(--block)] p-10 text-center">
              <div className="text-sm font-semibold text-[var(--text)]">
                {t('emptyWorkbooks')}
              </div>
              <div className="mt-1 text-xs text-[var(--text-3)]">
                {t('emptyWorkbooksHint')}
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setWorkbookModal({ open: true, workbook: null })
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 text-xs font-medium text-white tb-hover-primary"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t('newWorkbook')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('templates')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--fill-button)] px-4 text-xs font-medium text-[var(--text)] hover:bg-[var(--fill-button-hover)]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t('tabTemplates')}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <Toolbar
                fields={fields}
                keyword={keyword}
                onKeywordChange={setKeyword}
                filters={filters}
                onFiltersChange={(next) => {
                  setFilters(next)
                  schedulePersistViews({ filters: next })
                }}
                groupByFieldId={groupByFieldId}
                onGroupByChange={(fid) => {
                  setGroupByFieldId(fid)
                  schedulePersistViews({ groupByFieldId: fid })
                }}
                sorts={sorts}
                onSortsChange={(next) => {
                  setSorts(next)
                  schedulePersistViews({ sorts: next })
                }}
                selectedCount={selectedIds.size}
                onBatchDelete={() => void handleBatchDelete()}
                onOpenImport={() => setImportOpen(true)}
                onExportXlsx={() => void handleExportXlsx()}
                exporting={exporting}
                onOpenShare={() => setShareOpen(true)}
                sseConnected={sseConnected}
                totalCount={records.length}
                filteredCount={filteredRecords.length}
                hideGroupBy={activeTab === 'kanban'}
              />

              {loadingTable && !tableDetail ? (
                <div className="flex flex-1 items-center justify-center rounded-2xl bg-[var(--block)] text-sm text-[var(--text-3)]">
                  {t('loading')}
                </div>
              ) : activeTab === 'grid' ? (
                <TableGridView
                  fields={fields}
                  records={filteredRecords}
                  selectedIds={selectedIds}
                  onToggleSelect={(id) => {
                    setSelectedIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(id)) next.delete(id)
                      else next.add(id)
                      return next
                    })
                  }}
                  onToggleSelectAll={() => {
                    setSelectedIds((prev) => {
                      const allIn =
                        filteredRecords.length > 0 &&
                        filteredRecords.every((r) => prev.has(r.id))
                      if (allIn) return new Set()
                      return new Set(filteredRecords.map((r) => r.id))
                    })
                  }}
                  onCellCommit={(rid, fid, val) =>
                    void handleCellCommit(rid, fid, val)
                  }
                  onOpenRecord={(rec) => {
                    setCreateDrawer({ open: false })
                    setDetailRecordId(rec.id)
                  }}
                  onCreateRecord={(cells) =>
                    void handleCreateRecord(cells, { autoFocusInline: true })
                  }
                  autoFocusRecordId={autoFocusRecordId}
                  onAutoFocusConsumed={() => setAutoFocusRecordId(null)}
                  onDeleteRecord={(rec) => void handleDeleteRecord(rec)}
                  onCreateTaskFromRecord={(rec) =>
                    void handleCreateTaskFromRecord(rec)
                  }
                  onAddField={() =>
                    setFieldModal({
                      open: true,
                      field: null,
                      defaultType: 'text',
                    })
                  }
                  onEditField={(f) =>
                    setFieldModal({ open: true, field: f })
                  }
                  onDeleteField={(f) => void handleDeleteField(f)}
                  onResizeField={(f, w) => void handleResizeField(f, w)}
                  sorts={sorts}
                  onSortField={(fid, dir) => {
                    const next: SortRule[] = [{ field_id: fid, direction: dir }]
                    setSorts(next)
                    schedulePersistViews({ sorts: next })
                  }}
                  groupByFieldId={groupByFieldId}
                  onGroupByField={(fid) => {
                    setGroupByFieldId(fid)
                    schedulePersistViews({ groupByFieldId: fid })
                  }}
                  summaryConfig={summaryConfig}
                  onSummaryChange={(fid, agg) => {
                    const next = { ...summaryConfig, [fid]: agg }
                    setSummaryConfig(next)
                    schedulePersistViews({ summaryConfig: next })
                  }}
                />
              ) : (
                <KanbanView
                  fields={fields}
                  records={filteredRecords}
                  kanbanFieldId={kanbanFieldId}
                  onKanbanFieldChange={(fid) => {
                    setKanbanFieldId(fid)
                    schedulePersistViews({ kanbanFieldId: fid })
                  }}
                  onMoveRecord={(rid, fid, optId) =>
                    void handleCellCommit(rid, fid, optId)
                  }
                  onOpenRecord={(rec) => {
                    setCreateDrawer({ open: false })
                    setDetailRecordId(rec.id)
                  }}
                  onCreateRecord={(cells) => {
                    setDetailRecordId(null)
                    setCreateDrawer({ open: true, initialCells: cells })
                  }}
                  onCreateTaskFromRecord={(rec) =>
                    void handleCreateTaskFromRecord(rec)
                  }
                  onAddSelectField={() =>
                    setFieldModal({
                      open: true,
                      field: null,
                      defaultType: 'select',
                    })
                  }
                />
              )}
            </>
          )}
        </main>
        </div>
      </div>

      {/* Record Create & Detail Right Slide-Over Drawer */}
      <RecordDetailDrawer
        record={detailRecord}
        createOpen={createDrawer.open}
        createInitialCells={createDrawer.initialCells}
        fields={fields}
        onClose={() => {
          setDetailRecordId(null)
          setCreateDrawer({ open: false })
        }}
        onCommitCell={(rid, fid, val) => void handleCellCommit(rid, fid, val)}
        onCreateSubmit={async (cells) => {
          await handleCreateRecord(cells)
        }}
        onCreateTask={(rec) => void handleCreateTaskFromRecord(rec)}
        onDelete={(rec) => void handleDeleteRecord(rec)}
      />

      {/* Field & Interactive Formula Editor Modal */}
      <FieldEditorModal
        open={fieldModal.open}
        field={fieldModal.field}
        defaultType={fieldModal.defaultType}
        allFields={fields}
        sampleRecord={records[0] ?? null}
        onClose={() => setFieldModal({ open: false, field: null })}
        onSubmit={handleSubmitField}
      />

      {/* Workbook Create / Edit Modal */}
      <WorkbookModal
        open={workbookModal.open}
        workbook={workbookModal.workbook}
        templates={templates}
        onClose={() => setWorkbookModal({ open: false, workbook: null })}
        onSubmit={handleSubmitWorkbook}
      />

      {/* Table Create / Rename Modal */}
      <TableNameModal
        open={tableModal.open}
        table={tableModal.table}
        onClose={() =>
          setTableModal({ open: false, workbookId: null, table: null })
        }
        onSubmit={handleSubmitTable}
      />

      {/* Excel / CSV Import Modal */}
      <ImportModal
        open={importOpen}
        hasCurrentTable={Boolean(activeTableId)}
        currentFields={fields}
        onClose={() => setImportOpen(false)}
        onImportNewTable={handleImportNewTable}
        onImportAppend={handleImportAppend}
      />

      {/* Share Summary to DooTask Group Modal */}
      <ShareDialogModal
        open={shareOpen}
        tableId={activeTableId}
        tableName={tableDetail?.table.name ?? ''}
        fields={fields}
        records={filteredRecords}
        onClose={() => setShareOpen(false)}
      />
    </div>
  )
}
