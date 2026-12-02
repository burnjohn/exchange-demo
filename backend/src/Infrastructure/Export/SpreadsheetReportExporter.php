<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Export;

use App\Exports\FinancialReportExport;
use Exchange\Application\Reporting\ExportFile;
use Exchange\Application\Reporting\ReportExporter;
use Exchange\Application\Reporting\ReportResult;
use Maatwebsite\Excel\Excel as ExcelWriter;
use Maatwebsite\Excel\Facades\Excel;
use Modules\Statistic\DTO\QueryFiltersDTO;

/**
 * Writes the rows of a report result, and only those. The pivoted financial report keeps its two-line
 * spreadsheet layout; every other report is a heading row of the response keys followed by the rows.
 */
final class SpreadsheetReportExporter implements ReportExporter
{
    private const array FORMATS = [
        'csv' => [ExcelWriter::CSV, 'csv', 'text/csv'],
        'xlsx' => [ExcelWriter::XLSX, 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ];

    public function export(ReportResult $result, string $format): ExportFile
    {
        [$writer, $extension, $contentType] = self::FORMATS[$format] ?? self::FORMATS['csv'];
        $rows = $result->page['data'] ?? [];

        $export = $this->usesFinancialLayout($result, $rows)
            ? new FinancialReportExport($rows, $this->legacyQuery($result), $result->report->showTotals)
            : new RowsExport($rows);

        $name = str_replace('-', '_', $result->report->name);

        return new ExportFile(Excel::raw($export, $writer), "{$name}.{$extension}", $contentType);
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     */
    private function usesFinancialLayout(ReportResult $result, array $rows): bool
    {
        if (! $result->report->pivoted || $rows === []) {
            return false;
        }

        return str_starts_with($result->request->dimensions[0] ?? '', 'date');
    }

    private function legacyQuery(ReportResult $result): QueryFiltersDTO
    {
        return (new QueryFiltersDTO)
            ->setDateFrom($result->request->dateFrom)
            ->setDateTo($result->request->dateTo)
            ->setColumns([...$result->request->dimensions, ...$result->request->metrics]);
    }
}
