import { defineStore } from 'pinia';
import { runReport } from '@/api';
import { queryToState, stateToQuery, hasParams } from '@/reports/urlState';

/**
 * The report that is open: its parameters (mirrored in the URL), its rows and its loading state. One store for all
 * report pages; the page's config says what the parameters mean and which request they make.
 */
export const useReportStore = defineStore('report', {
    state: () => ({
        name: null,
        params: {},
        rows: [],
        status: 'idle', // idle | loading | ok | error
        error: null,
        ticket: 0,
    }),
    actions: {
        /**
         * Restore the parameters from a URL query.
         * @returns {boolean} true when the URL carried parameters, i.e. the result should be shown right away
         */
        open(config, query) {
            this.name = config.name;
            this.params = config.normalize ? config.normalize(queryToState(query, config.defaults()), null) : queryToState(query, config.defaults());
            this.rows = [];
            this.status = 'idle';
            this.error = null;
            this.ticket += 1;
            return hasParams(query, config.defaults());
        },
        /** Change one parameter; the config may clear the ones that depend on it. */
        set(config, key, value) {
            const previous = { ...this.params };
            this.params = config.normalize ? config.normalize({ ...this.params, [key]: value }, previous) : { ...this.params, [key]: value };
            // The shown result belongs to the old parameters.
            if (key === 'type' || key === 'side') {
                this.rows = [];
                this.status = 'idle';
            }
        },
        query(config) {
            return stateToQuery(this.params, config.defaults());
        },
        async run(config, ctx, toggles) {
            const ticket = ++this.ticket;
            this.status = 'loading';
            this.error = null;
            this.rows = [];
            try {
                const page = await runReport(config.name, config.buildRequest(this.params, ctx, toggles));
                if (ticket !== this.ticket) return;
                this.rows = page.data ?? [];
                this.status = 'ok';
            } catch (error) {
                if (ticket !== this.ticket) return;
                this.error = error?.apiError ?? { status: null, message: 'Request failed', errors: {} };
                this.status = 'error';
            }
        },
    },
});
