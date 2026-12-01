---
status: draft
date: 2026-12-01
---

# User Scenarios

> The main things people do in the product, written as Given / When / Then.
> Personas: [personas.md](personas.md). Requirements: [abstract spec](../specs/abstract-project-spec.md).
> Specs and tests refer to scenarios by ID (`UC-03`).

Status in each scenario heading:

- **exists:** works in the current app;
- **demo:** part of the first demo;
- **later:** planned after the first demo.

## Exchange

### UC-01 · See earnings by company (exists)

- **Given** I am the exchange, and the period is the last 3 months by month.
- **When** I open the financial report *by buyer*.
- **Then** I see one row per buyer with buyer spend, seller payout, gross and net profit per month.
- **And** I see Total and Average columns, margin % and share %.
- **And** I see a trend chart of the top companies and a share chart.

### UC-02 · Change the cut and the granularity (exists)

- **Given** the financial report is open.
- **When** I switch the report type (*by buyer*, *by seller*, *by region*, *by company*) or the granularity (day,
  week, month).
- **Then** the table and the charts are rebuilt for that cut, with the same totals for the same filters.

### UC-03 · See a company on both sides as one row (demo)

- **Given** BrightBid sells traffic to the exchange and also buys traffic through it.
- **When** I open the report *by company*.
- **Then** BrightBid is one row with **sold**, **bought**, **balance** and **exchange profit from both sides**.
- **And** Σ sold equals the total seller payout, and Σ bought equals the total buyer spend, for the same filters.

### UC-04 · Link two accounts into one company (demo)

- **Given** a seller account "Bright Bid Inc." and a buyer account "BrightBid" are not linked.
- **When** I open company links.
- **Then** the app suggests linking them because the names are similar.
- **When** I confirm the suggestion.
- **Then** both accounts belong to one company, and the *by company* report shows one row from now on.
- **And** renaming either account later does not break the link.

### UC-05 · Profit by manager, BizDev or integration type (exists)

- **Given** I am the exchange.
- **When** I open *Profit by* and choose account manager, BizDev or integration type, and the side.
- **Then** I see profit per manager or type per period, with totals.

### UC-06 · ARPC by priority (exists)

- **Given** I am the exchange.
- **When** I open ARPC for the last months.
- **Then** I see the average revenue per company by priority (high / medium / low) and by manager.
- **And** values above the average are highlighted.

### UC-07 · Show or hide loss-making companies (demo)

- **Given** a company brought negative profit in the period.
- **When** I turn on "show loss-making".
- **Then** the company appears in the table, and the totals include its loss.
- **And** the default state of the toggle is decided by the business (PDR) and is visible in the filter panel.

### UC-15 · Drill down into a company (later)

- **Given** the report *by company* is open.
- **When** I open a company row.
- **Then** I see its endpoints and its main counterparts with the same metrics.

### UC-16 · Get insights (later)

- **Given** I am an account manager.
- **When** I open insights for my portfolio.
- **Then** I see companies with a drop or a spike against their own baseline, and new and lost companies.
- **And** each insight links to the report that explains it.

## Buyer

### UC-08 · See my purchases (demo)

- **Given** I act as the buyer "Apex Demand".
- **When** I open the financial report.
- **Then** I see only Apex Demand's purchases per period: spend, volume and the trend chart.
- **And** I see no exchange profit, no margin, no share, no seller payouts and no other companies, not in the
  table, the charts or the API response.

## Seller

### UC-09 · See my sales (demo)

- **Given** I act as the seller "StreamNest TV".
- **When** I open the financial report.
- **Then** I see only StreamNest TV's sales per period: revenue, volume and the trend chart.
- **And** I see no exchange profit, no margin, no share, no buyer prices and no other companies.

## A company on both sides

### UC-10 · See both my sides (demo)

- **Given** BrightBid is both a buyer and a seller, and I act for BrightBid.
- **When** I open the financial report.
- **Then** I see what BrightBid sold, what it bought, and its own balance.
- **And** I see no exchange margin and no other companies.

## Any persona

### UC-11 · Export what I see (exists, demo for buyer and seller)

- **Given** a report is open.
- **When** I export it to CSV or XLSX.
- **Then** the file has exactly the rows and columns on screen, under the same access rules.

### UC-12 · Share a report by link (demo)

- **Given** I have set filters, the period and the report type.
- **When** I copy the URL and someone opens it.
- **Then** they see the same report, limited to what their own persona may see.

### UC-13 · Switch persona (demo)

- **Given** I am in the demo environment.
- **When** I choose Buyer → "Apex Demand" in the header switcher.
- **Then** the whole app shows Apex Demand's view, and the header shows "Buyer · Apex Demand".
- **When** I switch back to Exchange.
- **Then** the full view with margin returns.
- **And** a request that asks for margin while acting as a buyer is rejected by the server, not just hidden in
  the UI.

### UC-14 · Sign in with my own account (later)

- **Given** three accounts exist: exchange, buyer "Apex Demand" and seller "StreamNest TV".
- **When** I sign in as one of them.
- **Then** I see exactly the view of that persona, as in UC-01, UC-08 or UC-09, and there is no persona
  switcher.

---

Company names in the examples (BrightBid, Apex Demand, StreamNest TV) are seed data and must exist in the demo seed.
