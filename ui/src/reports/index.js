import financialOverview from './financialOverview';
import profitBy from './profitBy';
import arpc from './arpc';
import byCompany from './byCompany';

/** Report pages in tab order. A page is a configuration over the shared report components. */
export const reports = [financialOverview, profitBy, arpc, byCompany];

export const reportByRoute = (routeName) => reports.find((report) => report.routeName === routeName);

/** Pages the actor may open: the report must be in the capabilities that `/api/v1/me` returned. */
export const visibleReports = (capabilities) => reports.filter((report) => capabilities.includes(report.requires ?? report.name));
