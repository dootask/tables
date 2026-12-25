import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

export type Locale = 'zh' | 'en'

const zh = {
  appTitle: '多维表格',
  tabGrid: '表格',
  tabKanban: '看板',
  tabTemplates: '模板',
  newRecord: '新建记录',
  newRecordShort: '新建',
  loading: '加载中...',
  saving: '保存中...',
  close: '关闭',
  cancel: '取消',
  confirm: '确定',
  save: '保存',
  delete: '删除',
  edit: '编辑',
  rename: '重命名',
  create: '创建',
  reset: '重置',
  searchPlaceholder: '搜索记录...',
  filterBtn: '筛选',
  addFilter: '添加条件',
  noFilters: '暂无筛选条件',
  groupBy: '分组',
  noGroup: '不分组',
  ungrouped: '未分组',
  sortAsc: '升序排列',
  sortDesc: '降序排列',
  clearSort: '清除排序',
  importData: '导入',
  exportXlsx: '导出',
  exporting: '导出中...',
  shareToGroup: '分享到群',
  workbooks: '工作簿',
  newWorkbook: '新建工作簿',
  newTable: '新建数据表',
  editWorkbook: '编辑工作簿',
  editTable: '重命名数据表',
  deleteWorkbookTitle: '删除工作簿',
  deleteWorkbookDesc: '确定删除「{name}」及其所有数据表与记录吗？此操作不可撤销。',
  deleteTableTitle: '删除数据表',
  deleteTableDesc: '确定删除数据表「{name}」及其全部记录吗？',
  deleteFieldTitle: '删除字段',
  deleteFieldDesc: '确定删除字段「{name}」吗？引用此字段的公式可能报错。',
  deleteRecordTitle: '删除记录',
  deleteRecordDesc: '确定删除这条记录吗？',
  batchDeleteTitle: '批量删除记录',
  batchDeleteDesc: '确定删除已选中的 {n} 条记录吗？',
  selectedCount: '已选 {n} 项',
  batchDelete: '批量删除',
  addField: '添加字段',
  editField: '编辑字段',
  fieldName: '字段名称',
  fieldNamePlaceholder: '例如：单价、状态、含税总价',
  fieldType: '字段类型',
  fieldWidth: '列宽（px）',
  field_text: '文本',
  field_number: '数字',
  field_select: '单选',
  field_multi_select: '多选',
  field_date: '日期',
  field_checkbox: '复选框',
  field_member: '成员',
  field_url: '链接',
  field_task: '关联任务',
  field_formula: '公式',
  numberFormat: '数字格式',
  format_number: '普通数字',
  format_currency: '货币金额',
  format_percent: '百分比',
  format_text: '文本结果',
  precision: '小数位数',
  currencySymbol: '货币符号',
  optionsConfig: '选项配置',
  addOption: '添加选项',
  optionPlaceholder: '选项名称',
  formulaExpression: '公式表达式',
  formulaPlaceholder: '例如：ROUND({单价} * {数量} * 1.13, 2)',
  insertField: '点击插入字段',
  formulaFunctions: '内置函数（{n}）',
  searchFunctions: '搜索函数名或用途...',
  formulaValid: '语法有效',
  formulaInvalid: '公式存在错误',
  formulaDeps: '依赖字段',
  formulaPreview: '首行实时预览',
  formulaNoRows: '当前表暂无数据行，将使用空行试算',
  formulaErrorPrefix: '公式错误',
  engineWasm: 'MoonBit Wasm-GC',
  engineJs: 'MoonBit JS',
  toDooTaskTask: '转为 DooTask 任务',
  openTask: '查看任务',
  taskStandaloneHint: '请在 DooTask 客户端内打开以使用原生任务创建',
  memberStandaloneHint: '请在 DooTask 客户端内使用成员选择器',
  pickMember: '选择成员',
  noMember: '未指定',
  recordDetail: '记录详情',
  formulaBreakdown: '公式实时计算明细',
  versionConflict: '该记录已被其他成员更新，已为你刷新最新内容',
  liveSynced: '实时同步中',
  syncOffline: '离线重连中',
  kanbanGroupField: '看板分组字段',
  kanbanNoSelectField: '当前表没有「单选」类型字段，无法按状态分列展示看板。',
  kanbanAddSelectField: '添加一个单选字段',
  kanbanAddCard: '添加记录',
  templatesTitle: '从模板快速开始',
  templatesSubtitle: '精选 5 套内置多维表格模板，开箱即含公式与示例数据',
  templateUseWorkbook: '新建工作簿',
  templateUseTable: '添加到当前工作簿',
  templateFields: '{n} 字段',
  templateFormulas: '{n} 公式',
  templateRows: '{n} 示例行',
  workbookName: '工作簿名称',
  workbookNamePlaceholder: '例如：采购与供应链台账',
  workbookDesc: '描述（可选）',
  workbookDescPlaceholder: '简要说明用途',
  workbookFromTemplate: '从模板创建（可选）',
  blankWorkbook: '空白工作簿',
  tableName: '数据表名称',
  tableNamePlaceholder: '例如：采购明细表',
  emptyRecords: '暂无记录',
  emptyRecordsHint: '点击右上角「新建记录」或导入 Excel/CSV 开始使用',
  emptyWorkbooks: '还没有工作簿',
  emptyWorkbooksHint: '从左侧或模板库新建一个工作簿开始吧',
  importTitle: '导入 Excel / CSV',
  importDropHint: '拖拽 .xlsx / .csv 文件到此处，或点击选择文件',
  importMode: '导入方式',
  importNewTable: '新建为当前工作簿的数据表',
  importAppend: '追加到当前数据表',
  importNewTableName: '新数据表名称',
  importPreview: '数据预览（共 {rows} 行，前 5 行）',
  importColMapping: '列类型识别（可调整）',
  importRun: '开始导入',
  importSuccess: '成功导入 {n} 条记录',
  exportSuccess: '已生成 .xlsx 并开始下载',
  shareTitle: '分享汇总到 DooTask 群聊',
  shareSelectDialog: '选择群聊 / 会话',
  shareDialogPlaceholder: '请选择要发送的目标会话',
  shareSummaryText: '汇总内容（可编辑）',
  shareSend: '发送到群聊',
  shareSuccess: '已发送汇总消息到群聊',
  shareNoDialogs: '未获取到可用会话（独立模式下不可用）',
  agg_none: '不统计',
  agg_sum: '求和',
  agg_avg: '均值',
  agg_count: '非空数',
  agg_empty: '空值数',
  op_contains: '包含',
  op_not_contains: '不包含',
  op_eq: '等于',
  op_neq: '不等于',
  op_gt: '大于',
  op_gte: '大于等于',
  op_lt: '小于',
  op_lte: '小于等于',
  op_is_empty: '为空',
  op_is_not_empty: '非空',
  rowsCount: '{n} 条记录',
  saved: '已保存',
  created: '已创建',
  deleted: '已删除',
  copyLink: '打开链接',
  urlPlaceholder: 'https://...',
  taskIdPlaceholder: '任务 ID',
  taskNamePlaceholder: '任务标题',
  unsavedHint: '有未保存的修改',
  sidebarToggle: '切换工作簿侧栏',
  switchTable: '切换数据表',
} as const

type DictKey = keyof typeof zh

const en: Record<DictKey, string> = {
  appTitle: 'Tables',
  tabGrid: 'Grid',
  tabKanban: 'Kanban',
  tabTemplates: 'Templates',
  newRecord: 'New Record',
  newRecordShort: 'New',
  loading: 'Loading...',
  saving: 'Saving...',
  close: 'Close',
  cancel: 'Cancel',
  confirm: 'Confirm',
  save: 'Save',
  delete: 'Delete',
  edit: 'Edit',
  rename: 'Rename',
  create: 'Create',
  reset: 'Reset',
  searchPlaceholder: 'Search records...',
  filterBtn: 'Filter',
  addFilter: 'Add condition',
  noFilters: 'No filters applied',
  groupBy: 'Group',
  noGroup: 'No group',
  ungrouped: 'Ungrouped',
  sortAsc: 'Sort Ascending',
  sortDesc: 'Sort Descending',
  clearSort: 'Clear Sort',
  importData: 'Import',
  exportXlsx: 'Export',
  exporting: 'Exporting...',
  shareToGroup: 'Share',
  workbooks: 'Workbooks',
  newWorkbook: 'New Workbook',
  newTable: 'New Table',
  editWorkbook: 'Edit Workbook',
  editTable: 'Rename Table',
  deleteWorkbookTitle: 'Delete Workbook',
  deleteWorkbookDesc:
    'Delete "{name}" and all of its tables and records? This cannot be undone.',
  deleteTableTitle: 'Delete Table',
  deleteTableDesc: 'Delete table "{name}" and all its records?',
  deleteFieldTitle: 'Delete Field',
  deleteFieldDesc:
    'Delete field "{name}"? Formulas referencing it may fail.',
  deleteRecordTitle: 'Delete Record',
  deleteRecordDesc: 'Delete this record?',
  batchDeleteTitle: 'Batch Delete',
  batchDeleteDesc: 'Delete {n} selected records?',
  selectedCount: '{n} selected',
  batchDelete: 'Delete Selected',
  addField: 'Add Field',
  editField: 'Edit Field',
  fieldName: 'Field Name',
  fieldNamePlaceholder: 'e.g. Unit Price, Status, Total',
  fieldType: 'Field Type',
  fieldWidth: 'Column Width (px)',
  field_text: 'Text',
  field_number: 'Number',
  field_select: 'Single Select',
  field_multi_select: 'Multi Select',
  field_date: 'Date',
  field_checkbox: 'Checkbox',
  field_member: 'Member',
  field_url: 'URL',
  field_task: 'Task',
  field_formula: 'Formula',
  numberFormat: 'Number Format',
  format_number: 'Number',
  format_currency: 'Currency',
  format_percent: 'Percent',
  format_text: 'Text',
  precision: 'Decimal Places',
  currencySymbol: 'Currency',
  optionsConfig: 'Options',
  addOption: 'Add Option',
  optionPlaceholder: 'Option label',
  formulaExpression: 'Formula Expression',
  formulaPlaceholder: 'e.g. ROUND({Price} * {Qty} * 1.13, 2)',
  insertField: 'Click to insert field',
  formulaFunctions: 'Functions ({n})',
  searchFunctions: 'Search function name or description...',
  formulaValid: 'Formula valid',
  formulaInvalid: 'Formula has errors',
  formulaDeps: 'Dependencies',
  formulaPreview: 'Live Preview (First Row)',
  formulaNoRows: 'No rows yet, evaluating with empty row',
  formulaErrorPrefix: 'Formula Error',
  engineWasm: 'MoonBit Wasm-GC',
  engineJs: 'MoonBit JS',
  toDooTaskTask: 'Create DooTask Task',
  openTask: 'Open Task',
  taskStandaloneHint: 'Open inside DooTask host to create native tasks',
  memberStandaloneHint: 'Open inside DooTask host to pick members',
  pickMember: 'Select Member',
  noMember: 'Unassigned',
  recordDetail: 'Record Detail',
  formulaBreakdown: 'Live Formula Breakdown',
  versionConflict:
    'This record was modified by another teammate. Refreshed with latest version.',
  liveSynced: 'Live Sync',
  syncOffline: 'Reconnecting',
  kanbanGroupField: 'Kanban Column Field',
  kanbanNoSelectField:
    'This table has no Single Select field for Kanban columns.',
  kanbanAddSelectField: 'Add a Single Select field',
  kanbanAddCard: 'Add card',
  templatesTitle: 'Start from Templates',
  templatesSubtitle:
    '5 built-in templates preloaded with MoonBit formulas and sample data',
  templateUseWorkbook: 'Create Workbook',
  templateUseTable: 'Add to Current Workbook',
  templateFields: '{n} fields',
  templateFormulas: '{n} formulas',
  templateRows: '{n} sample rows',
  workbookName: 'Workbook Name',
  workbookNamePlaceholder: 'e.g. Procurement Ledger',
  workbookDesc: 'Description (optional)',
  workbookDescPlaceholder: 'Short summary',
  workbookFromTemplate: 'From Template (optional)',
  blankWorkbook: 'Blank Workbook',
  tableName: 'Table Name',
  tableNamePlaceholder: 'e.g. Orders',
  emptyRecords: 'No records yet',
  emptyRecordsHint: 'Click "New Record" or import Excel/CSV to get started',
  emptyWorkbooks: 'No workbooks yet',
  emptyWorkbooksHint: 'Create a workbook or pick a template to start',
  importTitle: 'Import Excel / CSV',
  importDropHint: 'Drop a .xlsx or .csv file here, or click to browse',
  importMode: 'Import Mode',
  importNewTable: 'Create as new table in current workbook',
  importAppend: 'Append to current table',
  importNewTableName: 'New Table Name',
  importPreview: 'Preview ({rows} rows total, first 5 shown)',
  importColMapping: 'Detected Column Types',
  importRun: 'Import Now',
  importSuccess: 'Imported {n} records',
  exportSuccess: '.xlsx generated and download started',
  shareTitle: 'Share Summary to DooTask Group',
  shareSelectDialog: 'Target Group / Chat',
  shareDialogPlaceholder: 'Choose a dialog',
  shareSummaryText: 'Summary Message (editable)',
  shareSend: 'Send to Group',
  shareSuccess: 'Summary sent to group',
  shareNoDialogs: 'No dialogs available (requires DooTask host)',
  agg_none: 'None',
  agg_sum: 'Sum',
  agg_avg: 'Avg',
  agg_count: 'Filled',
  agg_empty: 'Empty',
  op_contains: 'contains',
  op_not_contains: 'not contains',
  op_eq: 'equals',
  op_neq: 'not equals',
  op_gt: '>',
  op_gte: '>=',
  op_lt: '<',
  op_lte: '<=',
  op_is_empty: 'is empty',
  op_is_not_empty: 'is not empty',
  rowsCount: '{n} records',
  saved: 'Saved',
  created: 'Created',
  deleted: 'Deleted',
  copyLink: 'Open Link',
  urlPlaceholder: 'https://...',
  taskIdPlaceholder: 'Task ID',
  taskNamePlaceholder: 'Task Title',
  unsavedHint: 'You have unsaved changes',
  sidebarToggle: 'Toggle workbooks sidebar',
  switchTable: 'Switch table',
}

export function normalizeLocale(raw?: string | null): Locale {
  if (!raw) return 'zh'
  const lower = raw.toLowerCase()
  if (lower.startsWith('en')) return 'en'
  return 'zh'
}

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh'
  const qp = new URLSearchParams(window.location.search).get('lang')
  if (qp) return normalizeLocale(qp)
  return normalizeLocale(navigator.language)
}

let currentLocale: Locale = readInitialLocale()
const listeners = new Set<(loc: Locale) => void>()

export function setAppLocale(loc: Locale): void {
  if (currentLocale === loc) return
  currentLocale = loc
  for (const fn of listeners) fn(loc)
}

export function getAppLocale(): Locale {
  return currentLocale
}

interface LocaleContextValue {
  locale: Locale
  t: (key: DictKey, vars?: Record<string, string | number>) => string
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'zh',
  t: (k) => zh[k],
})

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(currentLocale)

  useEffect(() => {
    const fn = (loc: Locale) => setLocale(loc)
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  }, [])

  const dict = locale === 'en' ? en : zh

  const t = (key: DictKey, vars?: Record<string, string | number>): string => {
    let text: string = dict[key] ?? zh[key] ?? key
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{${k}}`, String(v))
      }
    }
    return text
  }

  return (
    <LocaleContext.Provider value={{ locale, t }}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext)
}
