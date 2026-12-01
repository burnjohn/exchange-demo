# Frontend Architecture Examples

Illustrative; keep real names from the OpenAPI spec. See [SKILL.md](SKILL.md).

## 1. Adding a report = config + thin page

```js
// src/reports/company-profit/config.js
export default {
  id: 'company-profit',                 // the named report in openapi.yaml
  title: 'Exchange profit by company',
  columns: [
    { key: 'company', label: 'Company', type: 'text' },
    { key: 'sold',    label: 'Sold',    type: 'money' },
    { key: 'bought',  label: 'Bought',  type: 'money' },
    { key: 'profit',  label: 'Profit',  type: 'money', signed: true },   // hidden if not in capabilities
  ],
  filters: ['period', 'granularity', 'country', 'status', 'hideLossMaking'],
  charts: ['trend', 'share'],
};
```
```vue
<!-- src/reports/company-profit/Page.vue -->
<template><ReportPage :config="config" :store="store" /></template>
<script setup>
import ReportPage from '@/components/report/ReportPage.vue';
import { useCompanyProfitStore } from '@/stores/companyProfit';
import config from './config';
const store = useCompanyProfitStore();
</script>
```

## 2. From raw-field DTO to a named report

```js
// BEFORE (legacy: lib/dto/StatisticFiltersDTO + StatisticService)
dto.columns = [dateColumn, 'dspCompanyName', 'sspSpend', 'dspSpend', 'profit'];
dto.addFilter('profit', '>', 0);
post('finance.financial-report', dto.toArray());

// AFTER (api/reports.js)
export const runReport = (reportId, params) =>
  http.post(`/api/v1/reports/${reportId}/run`, params).then(r => r.data);
// params = { from, to, granularity, side, hideLossMaking, companyIds, sort }
```
The server decides which columns exist, how totals are weighted and what "Other" is.

## 3. URL codec (one place)

```js
// src/lib/urlCodec.js
export const toQuery = (f) => ({
  from: f.from, to: f.to, g: f.granularity, side: f.side,
  c: f.companyIds.join(',') || undefined,
  hide: f.hideLossMaking ? '1' : undefined,
});
export const fromQuery = (q) => ({
  from: q.from, to: q.to, granularity: q.g ?? 'month', side: q.side ?? 'seller',
  companyIds: q.c ? q.c.split(',').map(Number) : [],
  hideLossMaking: q.hide === '1',
});
// unit test: fromQuery(toQuery(x)) deep-equals x for representative x
```

## 4. Capabilities hide, never protect

```js
// src/access/store.js
export const useAccessStore = defineStore('access', {
  state: () => ({ actor: null, reports: [], columns: {}, demoSwitcher: false, status: 'idle' }),
  getters: {
    canRun: (s) => (id) => s.reports.includes(id),
    hasColumn: (s) => (id, key) => (s.columns[id] ?? []).includes(key),
  },
  actions: { async load() { Object.assign(this, await api.getMe(), { status: 'ready' }); } },
});
```
```vue
<!-- ReportTable: fields are filtered by capability -> convenience only -->
fields = config.columns.filter(c => access.hasColumn(config.id, c.key))
```
If margin were present in a buyer response despite this, the bug is in the backend AccessPolicy.

## 5. Persona switcher as shell

```vue
<!-- src/app/PersonaSwitcher.vue (only rendered when access.demoSwitcher) -->
<script setup>
async function choose({ persona, companyId }) {
  await api.setActor({ persona, companyId });   // contract-defined (header or endpoint)
  await access.load();                           // new capabilities
  await router.go(0) /* or store.load() of the current report */;
}
</script>
```
Replacing it with sign-in: delete this component, add `SignInPage` in `app/`; stores and
reports are untouched.

## 6. Test setup (spike, VTU 1 + Vitest + Pinia 2)

```js
// tests/setup.js
import Vue from 'vue';
Vue.config.productionTip = false;
```
```js
// src/stores/companyProfit.spec.js
import { setActivePinia, createPinia } from 'pinia';
import { vi } from 'vitest';
import * as api from '@/api/reports';
import { useCompanyProfitStore } from './companyProfit';

vi.mock('@/api/reports');
beforeEach(() => setActivePinia(createPinia()));

it('ignores a stale response', async () => {
  let resolveFirst;
  api.runReport
    .mockImplementationOnce(() => new Promise(r => { resolveFirst = r; }))
    .mockResolvedValueOnce({ rows: [{ id: 2 }], totals: {} });
  const s = useCompanyProfitStore();
  const first = s.load();
  await s.load();
  resolveFirst({ rows: [{ id: 1 }], totals: {} });
  await first;
  expect(s.rows).toEqual([{ id: 2 }]);
});
```
```js
// component with VTU 1
import { createLocalVue, mount } from '@vue/test-utils';
import { PiniaVuePlugin } from 'pinia';
import { createTestingPinia } from '@pinia/testing';
const localVue = createLocalVue(); localVue.use(PiniaVuePlugin);
const wrapper = mount(Page, { localVue, pinia: createTestingPinia({ stubActions: false }) });
```

## 7. CI grep sensor

```sh
# fails if forbidden shapes appear under frontend/src
! grep -rnE "addFilter\(|hasPermission\(|\\\$eventBus|from 'axios'" frontend/src --include='*.vue' --include='*.js' \
  | grep -v "frontend/src/api/"
```
