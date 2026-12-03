---
name: vue2-best-practices
description: "Write and review Vue 2.7 code: official style-guide priorities, component design (props down, events up), computed vs watch, Options vs Composition API stance, Pinia stores, vue-router 3, bootstrap-vue tables, large-table performance, accessibility. Keeps code mechanically portable to Vue 3."
when_to_use: "Writing or reviewing a .vue component, Pinia store, route or composable in frontend code; choosing computed vs watch; deciding Options API vs Composition API; passing data between components; rendering a big report table; spotting Vue 3 migration blockers (filters, $listeners, event bus, Vue.set). NOT for where files and layers live or import boundaries — that is frontend-architecture."
version: 1.0.0
---

# Vue 2.7 Best Practices

Behaviour and correctness rules for components, stores and routes. Where code lives
(folders, layers, import limits) is [frontend-architecture](../frontend-architecture/SKILL.md).

Stack: Vue 2.7.16, vue-router 3.6, Pinia 2.3 (+ persistedstate), bootstrap 3.3.6 +
bootstrap-vue 2.23, vue-google-charts, vue-multiselect, axios, moment, Vite 5.
Worked examples: [examples.md](examples.md). Sources: [references.md](references.md).

## Severity

- **CRITICAL** — wrong numbers, leaked rules, broken reactivity; fix before merge
- **HIGH** — blocks a Vue 3 move or hurts maintainability; fix when touching the area
- **MEDIUM** — consistency

## Stance: portable to Vue 3

Vue 2 reached end of life on 2023-12-31 (2.7 was the last minor). Every new line
should be cheap to port. Rules (HIGH):

| Avoid | Why (removed or changed in Vue 3) | Use instead |
|---|---|---|
| `filters:` / `{{ x \| fmt }}` | Filters removed | A method, a computed, or a pure function from `lib/format` |
| Event bus (`new Vue()` + `$on/$off/$emit`) | `$on/$off/$once` removed | Pinia store, or props/events |
| `$listeners`, `v-on="$listeners"` | Merged into `$attrs` | Explicit `$emit` of declared events; if you must forward, isolate it in one base component |
| `.sync` modifier | Replaced by `v-model:arg` | `:value` + `@input` (or `v-model` with `model: { prop, event }`) |
| `Vue.set` / `this.$set` for new keys | Removed | Build a new object/array and assign; init all keys up front |
| `$children`, `inline-template`, `.native` | Removed | Props/events, refs, slots |
| `Vue.prototype.$x` globals | No `prototype` on app | Import the module where used |
| `beforeDestroy` / `destroyed` | Renamed | Fine in 2.x; keep cleanup in one place so rename is mechanical |
| Mutating arrays by index (`arr[i] = x`) | Not reactive in Vue 2 | `splice`, `map`, or replace the array |
| Mixins for logic | Poor fit with Vue 3 | Composables (`useX()` in `src/**/use*.js`) |

Also: `data` is always a function; never rely on a prop default factory using `this`.

## Options API or Composition API in 2.7

2.7 backports Composition API and `<script setup>`. The spec leaves the choice open.
Trade-off:

| | Options API | Composition API / `<script setup>` |
|---|---|---|
| Fit with existing code | Same as the 2.1k lines of legacy views | New style next to old |
| Vue 3 port | Works unchanged in Vue 3 | Works unchanged, closer to the Vue 3 idiom |
| Logic reuse | Mixins (avoid) | Composables (preferred) |
| Pitfalls in 2.7 | None new | Vue 2 reactivity caveats still apply; `reactive()`/`ref()` convert the original object instead of proxying; no top-level `await`; no `expose` option on Options components; arrays as `reactive()` root do not track |

**Default for this repo:** new code uses `<script setup>` with small composables;
legacy Options components are migrated when touched, not in bulk. Never mix both
styles *inside* one component. Report pages are mostly config + shared components
(see frontend-architecture), so most of the code is declarative either way.
If the team picks Options-only, every rule in this skill still holds.

## Component Design (CRITICAL)

1. **Props down, events up.** A child never mutates a prop, a store it was not given,
   or `$parent`/`$root`. Emit a named event (`update:filters`, `change`), let the owner decide.
2. **Declare props fully**: type, `required`/`default`; object/array defaults via factory.
   Declare `emits`-style contract in a comment or JSDoc (Vue 2 `emits` is type-check only).
3. **One component, one job.** A template over ~150 lines or a script over ~250 is a
   signal to split (filter panel, table, chart, state banner). See the 937-line view below.
4. **Components are presentational where possible**: data in through props, events out.
   Fetching belongs to a store action or a page-level composable, not to leaf components.
5. **Keyed `v-for`, never with `v-if` on the same element** (style guide, priority A). Use a stable id
   as key, not the index, when rows can reorder or be sorted.
6. **Never use `v-if` + `v-else` on the same component type without a `key`** when internal state must reset.
7. **Do not use `$refs` to read or write child state**; use them for focus, scroll, measuring only.
8. **Slots over config booleans** when a parent customises content (`#cell(name)` in `b-table`).
9. **Scoped styles** for components (priority A); no element selectors with `scoped`.

## Style Guide Priorities

Follow https://v2.vuejs.org/v2/style-guide/ in this order.

**A — essential (CRITICAL):** multi-word component names; `data` as a function; detailed
prop definitions; keyed `v-for`; no `v-if` with `v-for` on one element; scoped styling;
private property names (`$_` prefix in plugins/mixins).

**B — strongly recommended (HIGH):** one component per file; PascalCase SFC filenames;
`Base*` prefix for presentational base components; `The*` for single-instance
(`TheHeader`); tightly coupled children prefixed with the parent name
(`ReportTable`, `ReportTableRow`); general-to-specific word order; self-closing
components; PascalCase in templates; full words, not abbreviations; camelCase prop names
declared, kebab-case in templates; one attribute per line on multi-attribute elements;
only simple expressions in templates; simple computed properties; quoted attribute values;
directive shorthands used consistently (`:`, `@`, `#`).

**C — recommended (MEDIUM):** option order (`name`, `components`, `props`, `emits`-comment,
`data`, `computed`, `watch`, lifecycle, `methods`); attribute order; blank lines between options.

**D — use with caution:** implicit parent-child communication (`this.$parent`), non-Flux state
management (the event bus, ad hoc singletons) — both are banned here.

## Computed vs Watch vs Method (CRITICAL)

- **Derived value → `computed`.** Never copy derived data into `data` and keep it in sync with a watcher.
- **Side effect on change (URL write, fetch, storage) → `watch`.** Keep it tiny and name the effect.
- **Needs an argument or must run each call → method.**
- A computed must be **pure**: no mutation, no fetch, no `sort()` on a reactive array
  (`[...items].sort()` — `Array.prototype.sort` mutates in place).
- Do not chain watchers that reset each other (`selectedReportType` watcher nulling five fields).
  Model the filters as one object and write one `reset()` action.
- Do not derive business values (totals, percentages, margins, "other" slices) in a
  computed; display what the API returns. Formatting (`toFixed`, `Intl.NumberFormat`) is fine.
- `watch` an array/object: you need `deep: true` only when mutating in place; prefer replacing.

## Pinia (Vue 2.7, Pinia 2.3)

Setup (already in `plugins/pinia.js`): `Vue.use(PiniaVuePlugin)`, `createPinia()`, pass
`pinia` to the root `new Vue({ pinia })`. Pinia 2 on Vue 2.7 needs no extra Composition API package.

Rules:

- **One store per concern**: reference data (countries, statuses), one store per report,
  `useAccessStore` (actor + capabilities), UI shell state. No god store.
- **State = minimal serialisable facts**; **getters = derived**; **actions = the only place
  that calls the API and mutates**. Components do not `store.x = ...` for anything except
  trivial form fields; call an action.
- **Initialise all keys** in `state()`; no adding keys later (Vue 2 reactivity).
- **Never put functions, class instances, DOM nodes or moment objects in state.**
- **Loading and error live in state** (`status: 'idle'|'loading'|'ready'|'error'`) so every
  report can show the four states (loading, empty, error, partial).
- **Races:** keep a request counter or an `AbortController` in the action; ignore stale
  responses when filters change quickly.
- Prefer **destructuring with `storeToRefs`** for state/getters, plain destructuring for actions.
- **Persistence (`pinia-plugin-persistedstate`) is opt-in per store and never for report
  data or anything per-actor.** Report parameters live in the URL, not localStorage
  (spec RPT-06). Persisting a response can show company A's data to persona B.
- Test a store with `setActivePinia(createPinia())`; test components with
  `@pinia/testing` (see frontend-architecture, testing section).
- Option stores vs setup stores: either works; pick **one style per repo**. Option
  stores read closer to the legacy code and make `stubActions` simpler in tests.

## vue-router 3 (3.6)

- **Parameters in the URL, always.** Filters, dates, grouping, sort, selected persona-independent
  options go to `route.query`. The store hydrates from the route on entry and writes back with
  `router.replace({ query })` on change (debounced, `replace` not `push`, ignore `NavigationDuplicated`).
- **Pass route data to pages as props** (`props: route => ({ ... })`, keep the function stateless) so
  pages do not read `$route` directly.
- **Lazy-load report pages** (`() => import(...)`, already done in `router.js`).
- **Guards**: `beforeEach` for progress/title only. Never put authorization logic in guards;
  at most hide navigation based on capabilities (the server decides).
- **Do not key `<router-view>` by `$route.path` unless you want a full remount** per path (`views/App.vue:11`).
  A query change must update the page, not recreate it.
- `mode: 'history'` needs the server fallback to index (Laravel route or Vite dev server).
- Never use an unknown-path `*` redirect that hides 404 for a real report URL.

## bootstrap-vue 2.23 on Bootstrap 3.3.6

bootstrap-vue 2 targets **Bootstrap 4**. This repo ships Bootstrap 3 CSS, so some component
classes will look wrong. Treat that as debt: when the design system replaces Bootstrap CSS,
keep `b-*` components behind our own wrappers (`ReportTable`, `FilterSelect`) so only
the wrappers change. Also note bootstrap-vue is not maintained for Vue 3.

- Import via the plugin or per-component; do not mix global plugin and ad hoc imports in one place.
- `b-table`: always pass `primary-key` (rows have an id), `show-empty` + `empty-text`,
  `busy` + `#table-busy` slot, `caption` or `aria-label`. Use `#cell(key)` slots for formatting.
- Use `no-local-sorting` when the server sorts; otherwise a `sort-compare` that is pure.
- Use built-in `sticky-header` and `sticky-column` + `no-border-collapse` instead of custom
  scroll listeners (see legacy note below).
- `foot-clone` duplicates the header; for Total/Average rows use `#custom-foot` or a
  dedicated slot fed by API totals.

## Performance: large report tables (HIGH)

- Rows × periods × metrics gets big. Render only visible columns; keep the **column set a
  computed** from config, not rebuilt with `structuredClone` per call.
- Freeze big read-only API payloads: `this.items = Object.freeze(rows)` or `markRaw` for
  each row so Vue 2 does not install getters/setters on thousands of fields.
- Never recompute pivot/aggregate in a computed that runs on every sort; the API returns the pivot.
- Charts get a **precomputed, small** series (top N from the API), not the whole table.
- Use `v-once` for static cells, `fixed` on `b-table` for equal-width columns, and paginate or
  virtualise above ~500 rows.
- No `window` `scroll`/`resize` listeners that run on every `updated()`; use CSS sticky.
- Debounce filter changes that trigger requests (300 ms). Lazy-load heavy libs (charts) per page.
- Clean up in `beforeDestroy` / `onBeforeUnmount`: listeners, timers, `AbortController`.

## Accessibility (HIGH)

- Real `<button>`/`<a>`, never `<div @click>`. Icon-only buttons need `aria-label`.
- Every filter control has a visible `<label for>` or `aria-label`; multiselect needs a label and keyboard operation.
- Tables: `caption`, `scope` on headers (b-table sets it), sortable headers announce sort
  (`aria-sort` is emitted by `b-table`), number columns right-aligned with `font-variant-numeric: tabular-nums`.
- **Colour is never the only signal.** Profit green/red needs a sign (`+`/`−`) or icon too
  (spec UI-02).
- States (loading, empty, error) use `role="status"` / `role="alert"`; do not just swap content silently.
- Charts need a text alternative: a caption with the key reading, plus a "view as table" path
  (the table below already is one).
- Focus: after a filter change keep focus where it was; after navigation move focus to the page `<h1>`.

## Legacy — don't copy (the removed `resources/js`, kept as history)

| Where | What | Do instead |
|---|---|---|
| `views/finance/financialReport/FinancialReportAll.vue:761`, `FinancialReportAllProfitBy.vue:605` | `dto.addFilter('profit', '>', 0)` hard-codes a business rule (hiding loss-making rows) in the view; it contradicts spec RPT-04 (explicit filter, default by PDR) | The API owns it; the UI sends an explicit `hideLossMaking` param and shows it as a filter |
| `FinancialReportAll.vue:62-119, 597-630, 768-832` | `if ssp / if dsp` duplication: every filter, dimension and column is written twice; `code === 'dsp' && code !== 'region'` is a dead condition (line 82+) | One config per report side; the API field names are chosen by the server for a named report |
| `services/auth-service.js:18` | `hasPermission()` always returns `true` (workshop stub), yet `SelectSspIntegration.vue:84-91`, `RouteTabs.vue:41`, `TableFieldsSettings.vue:108` filter on it | Capabilities from `GET /api/me` in `access/`; UI hides only, the server enforces |
| `FinancialReportAll.vue:675-690` | Pie "other" slice: `otherVal` filters rows whose name is not in `names`, but `names` holds every row, so it is always 0; the slice limit `20` and the top-20 sort are client-side business logic | API returns top N and "Other" (spec RPT-05) |
| `FinancialReportAll.vue:279,284` | `toFixed(2)` on values, `tableTotals` read from a row named `'Total'` | Format only; the API returns typed `totals` separately |
| `app.js:32` | `Vue.prototype.$eventBus = new Vue()` (event bus, removed in Vue 3) | Store or props/events |
| `mixins/bTableStickyHeader.js` (all) | Mixin with `window` scroll/resize listeners and an `updated()` hook that re-measures on every render | `b-table` `sticky-header` + CSS |
| `FinancialReportAll.vue:332-334`, `TableGeneralArpc.vue:44` | Mixins for formatting and sticky logic | Pure function in `lib/format`, composable |
| `store/users.js:9-10` | `hasInitialized` declared as a top-level store option (not state); `persist` toggled by env for a users list; role-name strings (`'manager-bizdev'`) as filters in getters | Keep flags in `state`; role semantics belong to the API |
| `views/App.vue:11` | `<router-view :key="$route.path">` remounts on path change | Let route components react to `route.query` |
| `FinancialReportAll.vue:750-841` | Page-local `getReport`, resets by watcher, no URL state, `this.items = []` clears before each load (flash of empty) | Report store + URL sync, keep previous rows while `status === 'loading'` |
| `FinancialReportAll.vue:646-690` | `.sort()` on a computed's source array (`tableItems` is a filtered copy, so safe by luck); repeated `filter().map().reduce()` per name is O(n²) | Server aggregation; if client grouping stays, use a `Map` |

## Review Checklist

- [ ] No prop mutation; every child change goes through an event or an action
- [ ] No business rule, formula or permission decision in a `.vue` or store getter
- [ ] No filters, event bus, `$listeners`, `.sync`, `$set`, `$children`, mixins in new code
- [ ] `v-for` keyed by id; no `v-if` on the same element
- [ ] Derived data is `computed`; watchers only for side effects
- [ ] Store: all state keys initialised, loading/error in state, stale responses ignored
- [ ] Report parameters round-trip through the URL
- [ ] Table: `primary-key`, empty/busy states, caption, sign + colour, no scroll listener hacks
- [ ] Listeners/timers cleaned up
- [ ] Tests for stores (pure) and for one interaction per component (see frontend-architecture)
