// Data layer of the config-driven reports (redesign S6: Financial overview, Profit by, ARPC on the kit). The
// report config still decides everything about the request (buildRequest) and the table (present); this
// composable keeps the parameters (mirrored in the URL), runs the request through the one report client of the
// app (the injected transport and actor), loads the filter lists and the General ARPC row, and exports.
import { computed, ref, watch } from 'vue';
import { useReportClient } from '../api/reportClient.js';
import { hasParams, queryToState, stateToQuery } from '../reports/urlState.js';
import { arpcType, generalArpcRow, generalRequest } from '../reports/arpc.js';
import { useReferenceStore } from './reference.js';
import { saveBlob } from './exports.js';

/** The error the screen shows, from a TransportError ({ status, body }). */
export function reportError(error) {
    const status = error && Number.isInteger(error.status) ? error.status : null;
    const body = (error && error.body) || {};
    const reasons = Object.values(body.errors || {}).flat();
    let message = body.message || 'The report could not be loaded.';
    if (status === 401) message = 'No access: choose a persona in the header.';
    if (status === 403) message = 'This report is not available for the current persona.';
    if (status === 422) message = 'This report cannot be run with these parameters.';
    if (status === 0) message = 'Cannot reach the API.';
    return { status, message, reasons };
}

/**
 * @param {object} config   a report config of src/reports (financialOverview, profitBy, arpc)
 * @param {() => { persona: string, capabilities: string[] }} getContext
 * @param {{ query: object, onQuery: (query: object) => void }} url
 */
export function useConfigReport(config, getContext, { query = {}, onQuery = () => {} } = {}) {
    const client = useReportClient();
    const reference = useReferenceStore();

    const normalize = (state, previous) => (config.normalize ? config.normalize(state, previous) : state);
    const params = ref(normalize(queryToState(query, config.defaults()), null));
    const toggles = ref(config.toggles(getContext()));
    const rows = ref([]);
    const status = ref('idle'); // idle | loading | ok | error
    const error = ref(null);
    const general = ref(null);
    const generalStatus = ref('idle');
    const exporting = ref(false);
    const exportFailed = ref('');
    let ticket = 0;

    const ctx = computed(() => getContext());

    /** Filter lists the visible controls need (managers, companies, countries, …). */
    function neededLists() {
        return config.controls
            .filter((control) => !control.show || control.show(params.value, ctx.value))
            .flatMap((control) => (control.type === 'manager' ? ['managers'] : control.needs ? control.needs(params.value) : []));
    }
    const loadLists = () => reference.load(neededLists());
    watch(params, loadLists, { deep: true });

    function set(key, value) {
        const previous = { ...params.value };
        params.value = normalize({ ...params.value, [key]: value }, previous);
        // The shown result belongs to the old parameters.
        if (key === 'type' || key === 'side') {
            rows.value = [];
            status.value = 'idle';
        }
    }

    const request = () => config.buildRequest(params.value, ctx.value, toggles.value);

    async function run() {
        const mine = ++ticket;
        // The URL first: the address shows what the table is about to show.
        onQuery(stateToQuery(params.value, config.defaults()));
        status.value = 'loading';
        error.value = null;
        rows.value = [];
        try {
            const page = await client.run(config.name, request());
            if (mine !== ticket) return;
            rows.value = (page && page.data) || [];
            status.value = 'ok';
        } catch (failure) {
            if (mine !== ticket) return;
            error.value = reportError(failure);
            status.value = 'error';
        }
    }

    /** General ARPC: this year up to last month, all managers (the panel above Financial overview and ARPC). */
    async function loadGeneral(typeCode) {
        const body = generalRequest(typeCode);
        if (!body) {
            general.value = null;
            generalStatus.value = 'ok';
            return;
        }
        generalStatus.value = 'loading';
        try {
            const page = await client.run('arpc', body);
            general.value = generalArpcRow((page && page.data) || []);
            generalStatus.value = 'ok';
        } catch {
            general.value = null;
            generalStatus.value = 'error';
        }
    }

    async function download(format) {
        if (exporting.value) return;
        exporting.value = true;
        exportFailed.value = '';
        try {
            // The same request as the screen, so the file has the same rows and columns.
            const { blob, fileName } = await client.export(config.name, request(), format);
            saveBlob(blob, fileName);
        } catch (failure) {
            const { status: code, message } = reportError(failure);
            exportFailed.value = code === null || code >= 500 ? 'The export failed. Try again.' : message;
        } finally {
            exporting.value = false;
        }
    }

    const view = computed(() => {
        if (status.value !== 'ok') return null;
        const managers = reference.managers(arpcType(params.value.type).kind, 'both');
        return config.present(params.value, ctx.value, toggles.value, rows.value, { general: general.value, managers });
    });

    /** Opens the report: lists load; a URL with parameters is a shared link and shows its result right away. */
    function open() {
        loadLists();
        if (hasParams(query, config.defaults())) run();
    }

    return { params, toggles, rows, status, error, general, generalStatus, view, exporting, exportFailed, reference, ctx, set, run, open, loadGeneral, download };
}
