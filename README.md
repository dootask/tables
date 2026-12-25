# Tables (多维表格)

Lightweight multi-dimensional business tables for DooTask, engineered with a **MoonBit Native** single-binary backend (`moonbitlang/async` + SQLite WAL) and an **isomorphic MoonBit Wasm-GC / Native formula engine** (45+ built-in functions).

## Key Features

- **Multi-Workbook Workspace & 5 Built-in Templates**: Ready-to-use templates for Procurement Ledger, Lightweight Inventory, Content Calendar, Feature Tracker, and Event Budget—pre-seeded with live formula columns on first startup.
- **10 Field Types + Isomorphic MoonBit Formula Engine**: Text, Number (currency/percent/precision), Single Select, Multi Select, Date, Checkbox, DooTask Member, URL, Linked DooTask Task, and **Formula** (`{UnitPrice} * {Qty}`, `IF`, `SUM`, `DATEDIF`, `CONCAT`, DAG dependency recalculation, and circular reference detection—executed identically in browser Wasm-GC and server Native).
- **Grid, Kanban & Responsive Detail Drawer**: Inline editing, frozen first column, column resizing, multi-filter/sort, group collapsing, column summary footer, Kanban drag-and-drop by select field, and mobile card layout.
- **Real `.xlsx` Import & Export**: Upload Excel/CSV to create tables automatically, and export formatted `.xlsx` files with evaluated formula results (host-compatible download flow).
- **Deep DooTask Integration**: Native member picker (`selectUsers`), task creation pre-fill (`addTask`), direct task preview (`openTask`), group summary push (`dialog/msg/sendtext`), OpenAPI (`doo app call`), and built-in AI knowledge base.
