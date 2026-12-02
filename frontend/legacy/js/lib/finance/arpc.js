/** @enum { string } */
export const Potential = {
    HIGH: 'high',
    MEDIUM: 'medium',
    LOW: 'low'
}
/** @type { Option[] } */
export const potentialColumns = [
    { key: Potential.HIGH, label:'High', sortable: true },
    { key: Potential.MEDIUM, label:'Medium', sortable: true },
    { key: Potential.LOW, label:'Low', sortable: true }
];

/** @type { Option[] } */
export const generalColumns = [
    { key: 'year', label:'Year', sortable: true },
    { key: 'month', label:'Month', sortable: true },
    ...potentialColumns
];

/** @enum { string } */
export const ReportType = {
    ACCOUNT_MANAGER: 'account_manager',
    SALES_MANAGER: 'sales_manager'
}
/** @type { (Option & { key: ReportType })[] } */
export const reportTypes = [
    { key: ReportType.ACCOUNT_MANAGER, label: 'by Account Manager' },
    { key: ReportType.SALES_MANAGER, label: 'by BizDev' }
];
