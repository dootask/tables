# Changelog

## 0.2.1

- **Native DooTask Group Picker & Share Modal Polish**:
  - Replaced the custom group dropdown in the Share modal with DooTask's native group selector (`selectUsers({ includeGroups: true, onlyGroups: true, max: 1 })`), displaying a crisp selected-group chip with resolved group name/avatar and graceful dropdown fallback outside the DooTask host.
  - Added a compact segmented switcher between **Link & Settings** and **Embed (iframe)** inside the public share tab, frozen modal exit transitions, and generous top padding / line-height on the summary textarea to prevent first-line clipping.
- **Task Conversion & Member UX**:
  - Converted plain-text newlines in **Create DooTask Task** (`addTask`) descriptions into safe escaped HTML `<p>...</p>` paragraphs so line breaks render cleanly in DooTask tasks.
  - Aligned member picker bars in the record detail drawer to input height (`min-h-10 md:min-h-8`), prevented picker buttons from wrapping, and added lazy circular avatar hydration via `fetchUsers`.
- **iOS WebKit & Mobile Responsiveness**:
  - Added unified iOS / WebKit `date` / `datetime-local` / `time` input rules (`-webkit-appearance: none` + `::-webkit-date-and-time-value` vertical centering) and `min-w-0` parent guards to eliminate horizontal overflow on 390px viewports.
  - Made mobile search inputs full-width with wrapped, equal-height toolbar controls (`h-9` mobile / `h-8` desktop) and standardized modal/drawer footer button sizing (`h-10 md:h-8`).

## 0.2.0

- **AI-Native Bidirectional Integration**:
  - AI-friendly record writes supporting human-readable field names & select option labels alongside IDs.
  - Added `POST /api/tables/{id}/query` for server-side filtering, sorting, pagination, and grouped aggregations (`SUM`/`AVG`/`MIN`/`MAX`/`COUNT`) optimized for AI tool calling.
  - Added 3 in-app DooTask AI Assistant triggers (`openAI`): AI Analyze Table, AI Formula Helper, and AI One-Sentence Table Generator.
  - Added full English AI knowledge base (`ai-kb/en/`) alongside updated Chinese chunks (`ai-kb/zh/`) and OpenAPI 3.0.3 spec.
- **Spreadsheet Efficiency & Power Features**:
  - Multi-row / multi-column Excel & Feishu clipboard paste (`Ctrl+V`) and full keyboard navigation (`Tab`, `Shift+Tab`, `Enter`, arrow keys).
  - MoonBit formula-driven **Conditional Formatting** (row & cell highlighting evaluated identically via Wasm-GC).
  - **Multi-View Manager** with saved custom Grid/Kanban views, per-view filters/grouping, and column visibility toggles.
  - **Image Field** integrated with DooTask native `selectImage` & `previewImage`.
  - **Public Read-Only Share Page** (`/apps/tables/s/{token}`) with optional password gate, expiration, view binding, `.xlsx` export toggle, and `?embed=1` iframe embedding support.
- **UI & Stability Refinements**:
  - Symmetrical workspace layout with pixel-aligned 48px sidebar/toolbar header, draggable sidebar splitter (with persistence & double-click reset), create-record drawer with live formula preview, and flicker-free modal/drawer exit animations.

## 0.1.0

- Initial release of DooTask Tables powered by a MoonBit Native backend (`moonbitlang/async` + SQLite WAL) and an isomorphic MoonBit Wasm-GC/Native formula engine (45+ functions).
