import httpClient from '@/js/services/http-client';
import getURLFromRoute from '@/js/route';
import { ReportType } from '@/js/lib/finance/arpc';

export default class StatisticService {
    constructor() {
        this._axios = httpClient;
    }

    /** @param { import('axios').AxiosInstance } value */
    set axios(value) {
        this._axios = value;
    }


    async getStatisticData(dto) {
        const url = getURLFromRoute('statistics.platform-statistic');
        const response = await this._axios.post(url, dto.toArray());
        return response;
    }

    async getFinancialReportData(dto) {
        const url = getURLFromRoute('finance.financial-report');
        const response = await this._axios.post(url, dto.toArray());
        return response;
    }

    async getFinancialReportByProfitData(dto) {
        const url = getURLFromRoute('finance.financial-report-by-profit');
        const response = await this._axios.post(url, dto.toArray());
        return response;
    }
}
