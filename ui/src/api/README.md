# Data layer

```
screen (src/reports)  ──uses──▶  store composable (src/stores)  ──▶  report client (src/api)  ──▶  Transport
      ▲ props                       view model (viewModels.js)            actor from src/access        ├─ mockTransport (src/mocks): stories, tests
components (src/components)                                                                         └─ httpTransport: POST /api/v1/reports/{name}
```

- `contract.js`: report, dimension and metric names, persona rules, the `Transport` and `Actor` types. L0
  contract: change it only with the plan.
- Screens and components never import `src/mocks/**` or a transport (checked by `tests/boundaries.test.js`).
- The actor (persona + company) and the clock are provided by the app shell, or by the Storybook decorator;
  screens have no persona props.
- Connecting the API = providing `httpTransport` instead of `mockTransport`. Nothing above this folder changes.
- `contract.js` also names `company-changes` (exchange only, its own request and response, not a paginator
  envelope), the `week` date group, the filter names and `allowedFor(persona, sides)` for a both-sided company.
- `contract.js` also names `traffic` (every persona, scoped by the actor; its own request and response like
  `company-changes`): the request fields allowed per persona (`trafficFieldsFor(persona, sides)`: a buyer or seller
  sends `period` and `measure` only, a both-sided company also `side`, the exchange also `companyId` + `side` and
  `managerId`), the funnel steps per side and the reference list `device-types`. The response has no `concentration`
  key for a buyer or seller.
