---
status: draft
date: 2026-12-01
owner: Ivan Lapa
architecture: ../architecture/target-architecture.md
---

# Abstract Project Spec: Exchange Financial Reporting

> **Draft for discussion.** It describes what the product should be, not how the code works today and not how
> we get there. Facts about the current code live in the README and, later, in `docs/specs/system/`.

## Goal and boundaries

**Exchange Financial Reporting** is the finance part of an ad-exchange platform. The exchange sits between
companies that **sell** ad traffic (sellers, SSP side) and companies that **buy** it (buyers, DSP side). It pays
sellers, charges buyers and keeps the difference.

The product serves three personas over the same data, each with its own view:

1. **The exchange** sees everything: what every company sold and bought, the exchange profit and margin, and the
   dynamics.
2. **A buyer** sees what it bought, for how much, and the trend.
3. **A seller** sees what it sold, for how much, and the trend.

A company that both buys and sells is **one company**, not two. It sees both sides of its own business, and the
exchange sees it as one row with both sides together.

This repository has two purposes:

- **A demo project for AI-assisted engineering workshops.** It is a realistic codebase on which we show
  spec-driven development, a harness (docs, agents, checks, run records), parallel agents and AI review.
- **A template.** Participants create their own copy and repeat the steps.

## Constraints

- **CON-01. Three separate parts.** Frontend, backend and database are separate parts with explicit contracts
  ([architecture](../architecture/target-architecture.md)).
- **CON-02. Onion backend.** Business rules live in the domain layer, independent of the framework and the
  database.
- **CON-03. Numbers are the contract.** A change to a metric formula or an aggregation is a product decision
  (PDR) with a spec, never a side effect of other work.
- **CON-04. Access is enforced on the server.** What a persona may see is decided by the backend. The UI only
  reflects it.
- **CON-05. One source of truth per rule.** A formula, a permission or a company identity is defined in exactly
  one place.
- **CON-06. Frontend stays on Vue 2.7.** New code uses the Composition API (`<script setup>` + composables) and
  avoids Vue 2-only features, so that a later Vue 3 migration is mechanical. The migration itself is a separate
  feature.
- **CON-07. Synthetic data, local only.** The seed is synthetic. The app must not be deployed to a public host.

## Glossary

| Term | Meaning |
|---|---|
| Exchange | The platform operator. It earns `buyer spend − seller payout` |
| Seller (SSP side) | A company that sells traffic to the exchange. The exchange pays it (`sspSpend`) |
| Buyer (DSP side) | A company that buys traffic through the exchange. It pays the exchange (`dspSpend`) |
| Company | A real business with an id. It can be a seller, a buyer or both |
| Account | A company's presence on one side (supply account, demand account), with its own endpoints, manager, status and priority |
| Endpoint | A technical integration of an account (region, protocol). An account has 1–3 endpoints |
| Gross profit | `dspSpend − sspSpend` |
| Net profit | Gross profit after the buyer revenue share and SWYM deals |
| Margin % | Σ profit / Σ dspSpend × 100 (weighted) |
| Share % | A company's profit / total profit × 100 |
| ARPC | Average revenue per company, by priority (high / medium / low) |
| Persona | Whose eyes the app shows the data through: `exchange`, `buyer` or `seller` |
| Actor | The current user: a persona plus, for buyer and seller, the company they act for |

## Personas and scenarios

Three personas see the same data, each through its own eyes:

- **Exchange:** everything, including margin.
- **Buyer:** its own purchases only.
- **Seller:** its own sales only.

A company on both sides sees both of its own sides. A persona switcher is the temporary way to choose a
persona; sign-in with three accounts is the permanent one.

- Who they are, what each sees and never sees, and how a persona is chosen: [personas.md](../product/personas.md).
- The main scenarios (UC-01…UC-16) in Given / When / Then: [user-scenarios.md](../product/user-scenarios.md).

## Requirements

Requirement IDs are stable. Feature specs refer to them and say what they add or change.

### Reports (RPT)

- **RPT-01. Named reports.**
  - Every report is defined on the server: allowed dimensions, metrics, filters, granularities and personas.
  - The client asks for a report by name and parameters, never by raw columns.
  - An unknown field is rejected (HTTP 422).
- **RPT-02. One formula per metric.** Each metric is defined once. The same data gives the same number in every
  report and on every tab.
- **RPT-03. Period pivot.**
  - A report shows metrics per period (day, week, month, quarter) plus Total and Average.
  - Percentages in Total are weighted, not averaged.
- **RPT-04. Loss-making rows.** Hiding loss-making companies is an explicit filter with a default set by a PDR.
- **RPT-05. Charts.**
  - The trend chart shows the top N rows and says so.
  - The share chart has an "Other" slice, so slices add up to the total.
- **RPT-06. Shareable state.** All report parameters are in the URL. Opening the URL reproduces the report.

### Companies (CMP)

- **CMP-01. Identity by id.** Companies are referenced by id everywhere. Names are display data, so a rename
  never breaks a report.
- **CMP-02. One company, two sides.**
  - A company can have a seller account, a buyer account or both.
  - Links are stored explicitly and confirmed by a person; name matching only suggests them.
- **CMP-03. Company report.** The *by company* report shows one row per company: sold, bought, balance, and the
  exchange profit from both sides.
- **CMP-04. Per-side attributes.**
  - Manager, status and priority belong to an account (side).
  - The company report says which side an attribute comes from.
  - `[NEEDS CLARIFICATION: which manager to show and filter by for a company on both sides]`

### Personas and access (ACC)

- **ACC-01. Personas.** `exchange`, `buyer`, `seller`. Buyer and seller always act for one company.
- **ACC-02. Server-side scope.** For buyer and seller, the company comes from the actor, never from a request
  filter.
- **ACC-03. Margin stays inside.** Exchange profit, margin, share and the other side's prices are never returned
  to buyer or seller, including in exports.
- **ACC-04. Capabilities to the client.** The client gets the actor's allowed reports and columns from the
  server and shows only those.
- **ACC-05. Persona switcher (temporary).** In the demo environment the header switcher selects the actor. The
  server applies ACC-01–04 to it exactly as to a signed-in user. The switcher is disabled outside the demo
  environment.
- **ACC-06. Sign-in (permanent).** Three seeded accounts (exchange, buyer, seller) sign in. The actor comes from
  the session.

### Export (EXP)

- **EXP-01. Same data.** An export contains exactly the rows and columns of the report on screen, under the same
  access rules.

### UI (UI)

- **UI-01. Design system.** One set of tokens and components (filters, table, charts, states) described in
  `docs/design/design-system.md`.
- **UI-02. Data-dense tables.** Sticky header and first column, tabular numerals, sorting, and profit colors that
  work for color-blind users. Total and Average rows are clearly set apart.
- **UI-03. States.** Every report has loading, empty, error and partial-data states.
- **UI-04. Persona is visible.** The current persona and company are always shown in the header.

### Insights (INS), outline only

- **INS-01.** Detect drops and spikes per company against its own baseline.
- **INS-02.** List new and lost companies for a period.
- **INS-03.** An insight links to the report that explains it.

## First demo

**What a workshop participant sees:**

1. **A redesigned financial report** on the design system: the same numbers, data-dense and readable.
2. **The persona switcher.** Exchange, Buyer and Seller each see their own view of the same data; margin
   disappears for buyer and seller.
3. **The *by company* report.** A company on both sides is one row with sold, bought, balance and profit
   (the client's request from the meeting).
4. **Small fixes,** each showing a pipeline mode: weighted totals and the "Other" slice, filters in the URL, and
   the loss-making toggle.
5. **The harness in the repo.** Docs, decisions, agents, skills, checks and run records, used for every change
   above.

**Acceptance:**

- **DEMO-AC-1.** On the demo seed, the exchange view shows the same numbers as the original app, except for the
  changes a spec explicitly lists.
- **DEMO-AC-2.** For buyer and seller, no API response and no export contains exchange-only metrics. This is
  checked by tests for every report.
- **DEMO-AC-3.** The seed has at least 5 companies on both sides, including one renamed company and one whose
  name differs only in spelling.
- **DEMO-AC-4.** The company report reconciles: Σ sold = Σ seller payout and Σ bought = Σ buyer spend over the
  same filters.
- **DEMO-AC-5.** All checks are green: lint, static analysis, layer rules, tests, and the frontend build.

**Later:** sign-in for three accounts (ACC-06), drill-down (UC-15), insights (UC-16).

## Non-functional requirements

- **NFR-01. Parity.** Golden snapshots of API responses on the seed. A change in numbers fails CI unless an
  approved spec includes the snapshot update.
- **NFR-02. Performance.** Any report over 14 months on the seed returns in under 2 s (p95, local Docker).
- **NFR-03. Startup.** One command brings up all three parts from a clean clone. The README steps take under
  15 minutes.
- **NFR-04. Traceability.** Every requirement ID is covered by at least one test or check that names it.
- **NFR-05. Parallel work.** Several worktrees run their own stacks side by side (separate project name and ports).
- **NFR-06. Accessibility.** WCAG AA contrast. Profit color is never the only signal.

## Out of scope

- External identity providers (SSO, OAuth). Sign-in uses local seeded accounts.
- Billing, invoicing and payouts.
- Real-time statistics: reports work on aggregated data with minute-level freshness.
- Any production deployment.

## Open questions

### For the business (exchange)

- [ ] What do the hard-coded company ids (`dspId in [7504, 8562, 8563, 1891]`, `sspId in [2598, 8299, 8300]`)
      mean, and do they stay special?
- [ ] Is hiding loss-making companies intentional? What is the default?
- [ ] Which net-profit formula is correct? It differs between tabs today.
- [ ] For a company on both sides, which manager, status and priority do we show and filter by?
- [ ] Can one company have several seller or several buyer accounts?
- [ ] What exactly may a buyer and a seller see: prices, volumes, regions, endpoints?
- [ ] The roadmap beyond the first demo.

### For the architecture

- [ ] Is a report definition PHP code or configuration?
- [ ] Does the frontend client get generated from `openapi.yaml`, or is it checked against it?
