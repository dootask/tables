# Tables (多维表格)

Lightweight multi-dimensional business tables for DooTask, engineered with a **MoonBit Native** single-binary backend (`moonbitlang/async` + SQLite WAL) and an **isomorphic MoonBit Wasm-GC / Native formula engine** (45+ built-in functions).

## Key Features

- **Multi-Workbook Workspace & 5 Built-in Templates**: Ready-to-use templates for Procurement Ledger, Lightweight Inventory, Content Calendar, Feature Tracker, and Event Budget—pre-seeded with live formula columns on first startup.
- **11 Field Types + Isomorphic MoonBit Formula Engine**: Text, Number (currency/percent/precision), Single Select, Multi Select, Date, Checkbox, DooTask Member, URL, Image (`selectImage`/`previewImage`), Linked DooTask Task, and **Formula** (`{UnitPrice} * {Qty}`, 45+ functions, DAG dependency recalculation, and circular reference detection—executed identically in browser Wasm-GC and server Native).
- **Multi-View, Excel Paste & Conditional Formatting**: Saved custom Grid/Kanban views with per-view column visibility, resizable sidebar splitter, Excel/Feishu multi-row `Ctrl+V` paste & keyboard navigation, MoonBit formula-driven conditional formatting, and mobile card layout.
- **AI-Native Bidirectional Integration & Public Read-Only Share**: AI-friendly field-name writes & `POST /api/tables/{id}/query` aggregation endpoint, in-app `openAI` triggers (AI Analyze, AI Formula, AI Generate Table), zero-login public read-only pages (`/apps/tables/s/{token}` with password, expiration, and `?embed=1`), real `.xlsx` import/export, OpenAPI 3.0.3, and bilingual AI KB.
