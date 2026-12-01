---
status: draft
date: 2026-12-01
---

# Personas

> Who uses the product, what each one needs and what each one must never see.
> Read this before writing a spec, a report definition or an access rule.
> Scenarios for each persona: [user-scenarios.md](user-scenarios.md).

The app shows the same data through three pairs of eyes. A **persona** is whose eyes. An **actor** is the
current user: a persona plus, for buyer and seller, the company they act for.

## Exchange

**Who:** employees of the exchange. These are finance and management, account managers (AM) who own a portfolio
of companies, and business developers (BizDev) who bring new companies.

**Goals:**

- Know how much the exchange earned, on which companies, in which regions, and how that changes over time.
- See which companies grow, which drop, and which were lost.
- Compare companies against the average (ARPC) and by priority.
- See a company that both buys and sells as one business.
- See profit by account manager, BizDev and integration type.

**Sees:** everything, including both sides of every company, exchange profit, margin, share and net profit.

**Typical questions:**

- "What was our net profit last quarter, and who brought it?"
- "Which of my companies dropped this month?"
- "How much do we earn from BrightBid in total, as a buyer and as a seller?"

## Buyer

**Who:** a company that buys ad traffic through the exchange (the demand side, DSP). It is represented by its
own staff in a self-service view.

**Goals:**

- See what it bought, for how much and with what volume.
- See the trend by period.
- Export its numbers for its own accounting.

**Sees:** only its own purchases: spend, volume, prices it paid, and its own trend.

**Never sees:** what sellers were paid, exchange profit, margin, share, or any other company.

## Seller

**Who:** a company that sells ad traffic to the exchange (the supply side, SSP), for example a publisher, a game
or a video platform.

**Goals:**

- See what it sold, for how much and with what volume.
- See the trend by period.
- Export its numbers.

**Sees:** only its own sales: revenue, volume, prices it got, and its own trend.

**Never sees:** what buyers paid, exchange profit, margin, share, or any other company.

## A company on both sides

One real company can be **both** a buyer and a seller. It is one company with two accounts (sides), not two
companies.

- It sees both of its own sides (what it sold and what it bought) and its own balance.
- It still never sees the exchange margin or other companies.
- The exchange sees it as one row in the *by company* report.

## How a persona is chosen

| Mode | How | When |
|---|---|---|
| **Persona switcher** (temporary) | A header control: Exchange / Buyer / Seller, plus a company for buyer and seller | Demo and development. One person checks all three views |
| **Sign-in** (permanent) | Three separate accounts: exchange, buyer, seller | Real use |

**The same rules apply in both modes.** The switcher tells the server which actor to act as, and the server
applies exactly the same access rules as for a signed-in user. The current persona and company are always shown
in the header.

## Visibility summary

| Data | Exchange | Buyer | Seller |
|---|---|---|---|
| Own purchases (buyer spend, volume) | all companies | own | — (own, if the company also buys) |
| Own sales (seller payout, volume) | all companies | — (own, if the company also sells) | own |
| Exchange gross and net profit | ✓ | ✗ | ✗ |
| Margin %, share % | ✓ | ✗ | ✗ |
| The other side's prices | ✓ | ✗ | ✗ |
| Other companies | ✓ | ✗ | ✗ |
| Managers, priority, status | ✓ | `[NEEDS CLARIFICATION]` | `[NEEDS CLARIFICATION]` |
| Regions, endpoints | ✓ | `[NEEDS CLARIFICATION]` | `[NEEDS CLARIFICATION]` |
