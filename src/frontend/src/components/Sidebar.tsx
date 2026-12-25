import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Edit3,
  FolderKanban,
  MoreHorizontal,
  Plus,
  Table2,
  Trash2,
} from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { AnimatedDrawer } from '@/components/ui/ModalShell'
import { overlayCollisionPadding } from '@/lib/host-layout'
import { useLocale } from '@/lib/i18n'
import type { TableSummary, Workbook } from '@/lib/types'

interface SidebarProps {
  workbooks: Workbook[]
  activeWorkbookId: string | null
  activeTableId: string | null
  desktopOpen: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
  onSelectTable: (workbookId: string, tableId: string) => void
  onCreateWorkbook: () => void
  onEditWorkbook: (wb: Workbook) => void
  onDeleteWorkbook: (wb: Workbook) => void
  onCreateTable: (workbookId: string) => void
  onEditTable: (table: TableSummary) => void
  onDeleteTable: (table: TableSummary) => void
}

export function Sidebar({
  workbooks,
  activeWorkbookId,
  activeTableId,
  desktopOpen,
  mobileOpen,
  onCloseMobile,
  onSelectTable,
  onCreateWorkbook,
  onEditWorkbook,
  onDeleteWorkbook,
  onCreateTable,
  onEditTable,
  onDeleteTable,
}: SidebarProps) {
  const { t } = useLocale()
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  function toggleWb(id: string) {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--separator)] px-3.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-3)]">
          {t('workbooks')}
        </span>
        <button
          type="button"
          onClick={onCreateWorkbook}
          className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--fill)] px-2.5 text-xs font-medium text-[var(--text)] transition hover:bg-[var(--fill-hover)]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('newRecordShort')}</span>
        </button>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto px-2.5 py-2.5">
        {workbooks.length === 0 ? (
          <div className="rounded-xl bg-[var(--fill-subtle)] px-3 py-6 text-center text-xs text-[var(--text-3)]">
            {t('emptyWorkbooks')}
          </div>
        ) : (
          workbooks.map((wb) => {
            const isOpen = !collapsed[wb.id]
            const isWbActive = wb.id === activeWorkbookId
            return (
              <div key={wb.id} className="space-y-0.5">
                <div
                  className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 transition ${
                    isWbActive
                      ? 'bg-[var(--fill)] text-[var(--text)]'
                      : 'text-[var(--text-2)] tb-hover-fill'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleWb(wb.id)}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-3)] hover:text-[var(--text)]"
                  >
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (wb.tables[0]) {
                        onSelectTable(wb.id, wb.tables[0].id)
                        onCloseMobile()
                      } else {
                        toggleWb(wb.id)
                      }
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <FolderKanban className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
                    <span className="truncate text-[13px] font-medium">
                      {wb.name}
                    </span>
                  </button>

                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        onClick={(e) => e.stopPropagation()}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--text-3)] opacity-70 hover:bg-[var(--fill-hover)] hover:text-[var(--text)] hover:opacity-100"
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
                          onSelect={() => onCreateTable(wb.id)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-[var(--fill-hover)]"
                        >
                          <Plus className="h-3.5 w-3.5 text-[var(--text-3)]" />
                          <span>{t('newTable')}</span>
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          onSelect={() => onEditWorkbook(wb)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-[var(--fill-hover)]"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-[var(--text-3)]" />
                          <span>{t('editWorkbook')}</span>
                        </DropdownMenu.Item>
                        <DropdownMenu.Separator className="my-1 h-px bg-[var(--separator)]" />
                        <DropdownMenu.Item
                          onSelect={() => onDeleteWorkbook(wb)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[var(--danger-text)] outline-none data-[highlighted]:bg-[var(--danger-soft)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t('delete')}</span>
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>

                {isOpen && (
                  <div className="ml-4 space-y-0.5 border-l border-[var(--separator)] pl-2">
                    {wb.tables.map((tbl) => {
                      const active = tbl.id === activeTableId
                      return (
                        <div
                          key={tbl.id}
                          className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 transition ${
                            active
                              ? 'bg-[var(--primary-soft)] font-medium text-[var(--primary-text)]'
                              : 'text-[var(--text-2)] tb-hover-fill hover:text-[var(--text)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTable(wb.id, tbl.id)
                              onCloseMobile()
                            }}
                            className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[13px]"
                          >
                            <Table2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                            <span className="truncate">{tbl.name}</span>
                            <span className="ml-auto shrink-0 text-[11px] tabular-nums opacity-60">
                              {tbl.record_count}
                            </span>
                          </button>
                          <DropdownMenu.Root>
                            <DropdownMenu.Trigger asChild>
                              <button
                                type="button"
                                onClick={(e) => e.stopPropagation()}
                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-3)] opacity-0 transition group-hover:opacity-100 hover:bg-[var(--fill-hover)] hover:text-[var(--text)]"
                              >
                                <MoreHorizontal className="h-3 w-3" />
                              </button>
                            </DropdownMenu.Trigger>
                            <DropdownMenu.Portal>
                              <DropdownMenu.Content
                                align="end"
                                sideOffset={4}
                                collisionPadding={overlayCollisionPadding()}
                                className="z-[90] w-36 rounded-xl bg-[var(--overlay)] p-1 text-xs text-[var(--text)] animate-in fade-in-0 zoom-in-95 duration-150"
                                style={{ boxShadow: 'var(--overlay-shadow)' }}
                              >
                                <DropdownMenu.Item
                                  onSelect={() => onEditTable(tbl)}
                                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none data-[highlighted]:bg-[var(--fill-hover)]"
                                >
                                  <Edit3 className="h-3.5 w-3.5 text-[var(--text-3)]" />
                                  <span>{t('rename')}</span>
                                </DropdownMenu.Item>
                                <DropdownMenu.Item
                                  onSelect={() => onDeleteTable(tbl)}
                                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[var(--danger-text)] outline-none data-[highlighted]:bg-[var(--danger-soft)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>{t('delete')}</span>
                                </DropdownMenu.Item>
                              </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                          </DropdownMenu.Root>
                        </div>
                      )
                    })}

                    <button
                      type="button"
                      onClick={() => onCreateTable(wb.id)}
                      className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[var(--text-3)] transition hover:bg-[var(--fill-subtle)] hover:text-[var(--text)]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{t('newTable')}</span>
                    </button>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop collapsible sidebar (flush inside unified workspace card) */}
      {desktopOpen && (
        <aside className="hidden w-[224px] shrink-0 flex-col border-r border-[var(--separator)] bg-[var(--block-2)]/75 md:flex">
          {content}
        </aside>
      )}

      {/* Mobile slide-over drawer */}
      <AnimatedDrawer
        open={mobileOpen}
        onClose={onCloseMobile}
        side="left"
        widthClass="max-w-[290px]"
        title={t('workbooks')}
      >
        <div className="-mx-4 -my-4 h-full">{content}</div>
      </AnimatedDrawer>
    </>
  )
}
