// Which persona lands where and which route it may stay on (redesign AC-26, AC-32). Pure, so the router test
// needs no components.
import { reports } from '@/reports';

/** Paths of the redesigned screens. */
export const PATHS = Object.freeze({
    EXCHANGE: '/finance/financialreport/by-company',
    CHANGES: '/finance/financialreport/what-changed',
    TRAFFIC: '/finance/financialreport/traffic',
    BOTH: '/cabinet',
    BUYER: '/cabinet/purchases',
    SELLER: '/cabinet/sales',
});

const HOME = Object.freeze({ exchange: PATHS.EXCHANGE, buyer: PATHS.BUYER, seller: PATHS.SELLER, both: PATHS.BOTH });
const CABINET_PATHS = Object.freeze({ exchange: [], buyer: [PATHS.BUYER], seller: [PATHS.SELLER], both: [PATHS.BOTH, PATHS.BUYER, PATHS.SELLER] });
const OLD_REPORT_PATHS = reports.map((config) => config.path);

/** Where a persona lands: its home screen. @param {{ persona: string } | null} actor */
export const homePath = (actor) => HOME[actor ? actor.persona : 'exchange'];

/**
 * The path to replace `path` with for this actor, or null when it stays. Exchange screens stay (the screen shows
 * its forbidden state); a cabinet of another persona, and the old report pages for a cabinet persona, go home.
 * @param {string} path
 * @param {{ persona: string } | null} actor  null: nobody is signed in, nothing to decide
 */
export function redirectFor(path, actor) {
    if (!actor) return null;
    const home = homePath(actor);
    const cabinet = Object.values(PATHS).filter((p) => p.startsWith('/cabinet'));
    if (cabinet.includes(path)) return CABINET_PATHS[actor.persona].includes(path) ? null : home;
    if (path === PATHS.EXCHANGE || path === PATHS.CHANGES || path === PATHS.TRAFFIC) return null;
    if (OLD_REPORT_PATHS.includes(path)) return actor.persona === 'exchange' ? null : home;
    return path === home ? null : home; // '/' and unknown paths
}

