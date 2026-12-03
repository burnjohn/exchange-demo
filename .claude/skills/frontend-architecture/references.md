# References (frontend-architecture)

Verified 2026-12-01.

Repo (target, drafts):
- ui/docs/architecture/overview.md; docs/architecture/target-architecture.md ("Checks that keep the architecture honest")
- docs/specs/abstract-project-spec.md (CON-01, CON-04, CON-05, RPT-01..06, ACC-01..06, UI-01..04)
- docs/product/personas.md, docs/product/user-scenarios.md

External:
- ESLint `no-restricted-imports` (patterns with `group` and `message`): https://eslint.org/docs/latest/rules/no-restricted-imports
- eslint-plugin-vue user guide (Vue 2 configs, `.vue` parsing): https://eslint.vuejs.org/user-guide/
- eslint-plugin-boundaries: https://github.com/javierbrea/eslint-plugin-boundaries
- dependency-cruiser: https://github.com/sverweij/dependency-cruiser
- openapi-typescript (types from OpenAPI): https://openapi-ts.dev/
- Vue Test Utils 1 (Vue 2) installation: https://v1.test-utils.vuejs.org/installation/
- `@vue/test-utils` on npm, `legacy` dist-tag = 1.3.6 (checked with `npm view`): https://www.npmjs.com/package/@vue/test-utils
- Vitest guide and config (`environment: 'jsdom'`): https://vitest.dev/guide/ and https://vitest.dev/config/
- `@vitejs/plugin-vue2` (peer: vue ^2.7.0-0, vite 3-7): https://github.com/vitejs/vite-plugin-vue2
- Community report on Vue 2.7 + Vitest + VTU 1 (single source, unverified): https://lovemewithoutall.github.io/it/vue27-vitest-eng/
- Pinia v2 docs, "Unit test components (Vue 2)": https://v2--pinia-official.netlify.app/cookbook/testing/
- `@pinia/testing` 0.1.7 (peer pinia >=2.2.6; newest 2.x of the package targets Pinia 3): https://www.npmjs.com/package/@pinia/testing
- Pinia testing (current): https://pinia.vuejs.org/cookbook/testing.html
- vue-router 3 docs: https://v3.router.vuejs.org/
- Vue 2.7 release notes: https://blog.vuejs.org/posts/vue-2-7-naruto
