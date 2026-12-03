// Redesign AC-44: the old report components, their widgets, stylesheets and the dependencies only they used are
// gone, and nothing imports them again.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');
const SRC = join(ROOT, 'src');

const OLD_FILES = [
    'components/ReportPage.vue', 'components/FilterPanel.vue', 'components/ReportTable.vue', 'components/TrendChart.vue',
    'components/ShareChart.vue', 'components/ReportStates.vue', 'components/ExportButton.vue', 'components/ChartPanel.vue',
    'components/GeneralArpc.vue', 'components/Multiselect.vue', 'components/TableFieldsSettings.vue', 'components/RouteTabs.vue',
    'components/MonthRangeInput.vue', 'components/CustomDropdownMenu.vue', 'components/Tooltip.vue', 'components/loader.vue',
    'components/icon.vue', 'components/DatePicker', 'stores/report.js', 'design/vendor', 'design/views', 'design/app.scss', 'ext.js',
];
const OLD_PACKAGES = ['bootstrap', 'bootstrap-vue', 'vue-google-charts', 'vue-multiselect', 'vue-perfect-scrollbar', 'popper.js', 'sass', 'lodash'];
const OLD_IMPORT = /from\s+['"](?:bootstrap|bootstrap-vue|vue-google-charts|vue-multiselect|vue-perfect-scrollbar|popper\.js|lodash)['"/]|\.scss['"]|components\/(?:ReportPage|FilterPanel|ReportTable|ReportStates|ExportButton|GeneralArpc|ChartPanel)\.vue|stores\/report['".]/;

function walk(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return walk(path);
        return /\.(js|mjs|vue)$/.test(entry.name) ? [path] : [];
    });
}

describe('no legacy report components (AC-44)', () => {
    it.each(OLD_FILES)('%s is deleted', (file) => {
        expect(existsSync(join(SRC, file))).toBe(false);
    });

    it('no dependency of the old components is left in package.json', () => {
        const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
        const all = { ...pkg.dependencies, ...pkg.devDependencies };
        expect(OLD_PACKAGES.filter((name) => name in all)).toEqual([]);
    });

    it('nothing under src imports them, a stylesheet in Sass, or Bootstrap-Vue tags', () => {
        const found = walk(SRC).filter((file) => {
            const source = readFileSync(file, 'utf8');
            return OLD_IMPORT.test(source) || /<b-[a-z]|v-b-tooltip|lang="scss"/.test(source);
        });
        expect(found).toEqual([]);
    });
});
