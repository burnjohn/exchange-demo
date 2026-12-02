/**
 * Legacy API paths by route name. Hand-written (there is no generated routes file any more); the prefix lives in
 * one place so the move to /api/v1 changes only this module.
 */
export const API_PREFIX = '/web-api';

const paths = {
    'countries': 'countries',
    'countries.groups': 'country-groups',
    'dsp.companies': 'dsp/companies',
    'dsp.integrationTypes': 'dsp/integration-types',
    'finance.allcompanies.listPotential': 'finance/allcompanies/list-potential',
    'finance.allcompanies.listStatuses': 'finance/allcompanies/list-statuses',
    'finance.financial-report': 'finance/financial-report',
    'finance.financial-report-by-profit': 'finance/financial-report-by-profit',
    'finance.financial-report-by-profit.download': 'finance/financial-report-by-profit/download',
    'finance.financial-report.download': 'finance/financial-report/download',
    'ssp.companies': 'ssp/companies',
    'ssp.integrationTypes': 'ssp/integration-types',
    'statistics.platform-statistic': 'statistics/platform-statistic',
    'users.list.users': 'users/list/users',
};

export default function() {
    var args = Array.prototype.slice.call(arguments);
    var name = args.shift();

    if (paths[name] === undefined) {
        return '';
    }

    return API_PREFIX + '/' + paths[name]
            .split('/')
            .map(str => (str[0] === '{') ? args.shift() : str)
            .join('/');
}
