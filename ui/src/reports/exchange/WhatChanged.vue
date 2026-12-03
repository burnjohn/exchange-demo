<template>
    <div class="screen">
        <AppHeader v-bind="header" routed @navigate="emit('navigate', $event)" />

        <section v-if="!forbidden" aria-label="Filters" class="filters">
            <SelectField label="Period" :tip="periodTip" :options="filters.options.periods" :value="filters.period" @change="setFilters({ period: $event })" />
            <SelectField label="Compare with" tip="What each company is compared with: the period of the same length just before, or the same dates one year earlier. Seasonal companies compare better with last year." :options="model.compareOptions" :value="filters.compare" @change="setFilters({ compare: $event })" />
            <SelectField label="Account manager" tip="Only the changes of this account manager's companies." :options="managers" :value="filters.managerId" @change="setFilters({ managerId: $event })" />
        </section>

        <div class="page">
            <ReportState
                :status="model.status"
                context="exchange"
                :cabinet-href="cabinetHref"
                @retry="reload"
                @go-to-cabinet="goCabinet"
            >
                <template v-if="model.kinds.length">
                    <div class="head">
                        <div>
                            <h1 class="head__title wide">What changed vs {{ model.previousLabel }}</h1>
                            <p class="head__lead">{{ year ? LEAD_YEAR : LEAD }}</p>
                        </div>
                        <SegmentedControl label="Kind of change" :options="model.kinds" :value="filters.kind" @change="setFilters({ kind: $event })" />
                    </div>

                    <p v-if="!model.hasPrevious" class="notice" role="status" data-test="no-previous">
                        No data for {{ model.previousLabel }} to compare with. Only new and loss-making companies are listed.
                    </p>

                    <p v-if="model.partialNotice" class="notice" role="status" data-test="partial-baseline">{{ model.partialNotice }}</p>

                    <div v-if="model.cards.length" class="cards">
                        <ChangeCard
                            v-for="card in model.cards"
                            :key="card.companyId"
                            v-bind="card"
                            :previous-label="model.previousLabel"
                            :period-label="model.periodLabel"
                            :href="linkOf(card)"
                            @open="emit('navigate', $event)"
                        />
                    </div>
                    <p v-else class="empty" role="status" data-test="nothing">{{ emptyText }}</p>

                    <p class="foot">{{ year ? FOOT_YEAR : FOOT }}</p>
                </template>
            </ReportState>
        </div>
    </div>
</template>

<script setup>
// What changed (exchange only; what-changed spec AC-8, AC-9, AC-11, AC-12; year-ago spec AC-1, AC-8): the companies that moved
// against their own previous period or the same period last year ("Compare with"), a switch by kind with the count of each, the manager filter and a link per card into the
// Totals screen with that company selected. Data only from useCompanyChanges. The kind, period and manager are
// the URL's: what the person changes goes out as `sync-query` for the app shell to write. (Not `query`: that is also the name of a prop, and Storybook then treats the story arg as an event handler.)
import { computed } from 'vue';
import { todayOf, useActor, useClock } from '../../access/actor.js';
import AppHeader from '../../components/AppHeader/AppHeader.vue';
import ChangeCard from '../../components/ChangeCard/ChangeCard.vue';
import ReportState from '../../components/ReportState/ReportState.vue';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.vue';
import SelectField from '../../components/SelectField/SelectField.vue';
import { CHANGES_COMPARE_YEAR } from '../../api/contract.js';
import { useCompanyChanges } from '../../stores/useCompanyChanges.js';
import { cabinetHrefOf, exchangeHeader } from '../screenHeader.js';
import { CHANGES_COPY } from './exchangeCopy.js';
import { changesStateToQuery, exchangeLink, validPeriod } from './urlState.js';

const props = defineProps({
    /** Kind shown first: 'all' or loss, stopped, dropped, new, grew. */
    kind: { type: String, default: 'all' },
    /** First filters: { period, managerId, compare }. */
    query: { type: Object, default: () => ({}) },
});
const emit = defineEmits(['navigate', 'sync-query']);

const { LEAD, LEAD_YEAR, FOOT, FOOT_YEAR, nothing } = CHANGES_COPY;
const actor = useActor();
const today = todayOf(useClock());
const { model, filters, reload } = useCompanyChanges({
    ...props.query,
    period: validPeriod(props.query.period, today),
    kind: props.kind,
});
const cabinetHref = cabinetHrefOf(actor);
const header = computed(() => exchangeHeader(actor, 'changes'));
const forbidden = computed(() => model.value.status.state === 'forbidden');
const managers = computed(() => [{ value: null, label: 'All managers' }, ...filters.options.managers.map((m) => ({ value: m.id, label: m.name }))]);
const defaultPeriod = computed(() => filters.options.periods[0].value);

const year = computed(() => model.value.compare === CHANGES_COMPARE_YEAR);
const periodTip = computed(() => (filters.compare === CHANGES_COMPARE_YEAR
    ? 'Each company is compared with itself in the same dates one year earlier.'
    : 'Each company is compared with itself in the period of the same length just before.'));
const emptyText = computed(() => nothing(model.value, filters.kind));

function setFilters(change) {
    Object.assign(filters, change);
    emit('sync-query', changesStateToQuery({
        kind: filters.kind,
        period: filters.period === defaultPeriod.value ? undefined : filters.period,
        managerId: filters.managerId,
        compare: filters.compare,
    }));
}

/** "Open in the report": the Totals screen, this company selected, the same period and manager. */
const linkOf = (card) => exchangeLink({
    company: card.companyId,
    period: filters.period === defaultPeriod.value ? undefined : filters.period,
    managerId: filters.managerId,
});

function goCabinet(event) {
    if (event) event.preventDefault();
    emit('navigate', cabinetHref);
}
</script>

<style scoped>
.screen {
    min-height: 100vh;
    background: var(--color-ground);
    color: var(--color-ink);
    font-family: var(--font-family);
}

.filters {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-7) var(--space-8);
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: var(--space-9) var(--layout-gutter);
}

.page {
    max-width: var(--layout-max-exchange);
    margin: 0 auto;
    padding: 0 var(--layout-gutter) 56px;
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
}

.head {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-7) var(--space-9);
    align-items: flex-end;
    justify-content: space-between;
}

.head__title {
    margin: 0;
    font-size: var(--size-5xl);
    font-weight: var(--weight-heavy);
    letter-spacing: -0.01em;
}

.head__lead {
    margin: var(--space-3) 0 0;
    font-size: var(--size-base);
    color: var(--color-secondary);
    max-width: 80ch;
}

.cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr));
    gap: var(--space-8);
}

.notice,
.empty {
    margin: 0;
    padding: var(--space-9);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-card);
    font-size: var(--size-base);
}

.foot {
    margin: 0;
    font-size: var(--size-md);
    color: var(--color-secondary);
    max-width: 100ch;
    line-height: 1.5;
}
</style>
