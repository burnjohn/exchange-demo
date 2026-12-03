<?php

namespace Exchange\Infrastructure\Export;

use Carbon\Carbon;
use Exchange\Infrastructure\ClickHouse\Query\StatisticsQuery;
use Exchange\Infrastructure\ClickHouse\StatisticGroupedByDateTransformer;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Color;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class FinancialReportExport implements FromArray, ShouldAutoSize, WithColumnWidths, WithEvents, WithStyles
{
    /**
     * @var array<int, array<string|int, mixed>>
     */
    private array $data;

    private StatisticsQuery $dto;

    private string $columnDate;

    private bool $showTotal = true;

    /**
     * @var array<string, string>
     */
    private array $headers = [
        'region' => 'Region',
        'dspSpend' => 'DSP Spend',
        'sspSpend' => 'SSP Spend',
        'profit' => 'Gross Profit',
        'profit_percent' => '%',
        'netProfit' => 'Net Profit',
        'netProfit_percent' => '%',
        'dspCompanyName' => 'DSP',
        'sspCompanyName' => 'SSP',
        'dspCompanyStatus' => 'Status',
        'sspCompanyStatus' => 'Status',
        'dspCompanyCountry' => 'Country',
        'sspCompanyCountry' => 'Country',
        'dspIntegrationDateYMD' => 'Integration Date',
        'sspIntegrationDateYMD' => 'Integration Date',
        'dspCompanyDateLost' => 'Date Lost',
        'sspCompanyDateLost' => 'Date Lost',
        'potentialDsp' => 'Priority',
        'potentialSsp' => 'Priority',
        'dspAccountManager' => 'Account Manager',
        'sspAccountManager' => 'Account Manager',
        'dspSalesManager' => 'Bizdev',
        'sspSalesManager' => 'Bizdev',
        'marginAverage' => 'Margin %',
        'shareAverage' => 'Share %',
        'dspSpendTotal' => 'DSP Spend',
        'sspSpendTotal' => 'SSP Spend',
        'profitTotal' => 'Gross Profit',
        'netProfitTotal' => 'Net Profit',
        'dspSpendAverage' => 'DSP Spend',
        'sspSpendAverage' => 'SSP Spend',
        'profitAverage' => 'Gross Profit',
        'netProfitAverage' => 'Net Profit',
        'sspIntegration' => 'Integration Type',
        'dspIntegration' => 'Integration Type',
        'dspWorkingAccountManager' => 'Account Manager',
        'sspWorkingAccountManager' => 'Account Manager',
        'dspWorkingSalesManager' => 'Bizdev',
        'sspWorkingSalesManager' => 'Bizdev',
    ];

    /**
     * @var array<int, string>
     */
    private array $metrics = ['sspSpend', 'dspSpend', 'profit', 'profit_percent', 'netProfit', 'netProfit_percent'];

    /**
     * @var array<int, string>
     */
    private array $metricsTotal = ['sspSpendTotal', 'dspSpendTotal', 'profitTotal', 'netProfitTotal'];

    /**
     * @var array<int, string>
     */
    private array $metricsAverage = ['sspSpendAverage', 'dspSpendAverage', 'profitAverage', 'netProfitAverage', 'marginAverage', 'shareAverage'];

    /**
     * @var array<int, string>
     */
    private array $dimensions = [
        'sspIntegration',
        'dspIntegration',
        'dspWorkingAccountManager',
        'sspWorkingAccountManager',
        'dspWorkingSalesManager',
        'sspWorkingSalesManager',
        'region',
        'dspCompanyName',
        'sspCompanyName',
        'dspCompanyStatus',
        'sspCompanyStatus',
        'dspCompanyCountry',
        'sspCompanyCountry',
        'dspIntegrationDateYMD',
        'sspIntegrationDateYMD',
        'dspCompanyDateLost',
        'sspCompanyDateLost',
        'potentialDsp',
        'potentialSsp',
        'dspAccountManager',
        'sspAccountManager',
        'dspSalesManager',
        'sspSalesManager',
    ];

    /**
     * @var array<int, string>
     */
    private array $dates = [];

    /**
     * @param  array<int, array<string|int, mixed>>  $data
     */
    public function __construct(array $data, StatisticsQuery $dto, bool $showTotal = true)
    {
        $this->data = $data;
        $this->dto = $dto;
        $this->showTotal = $showTotal;

        $this->columnDate = array_filter($this->dto->getColumns(), fn ($i) => str_contains($i, 'date'))[0];
        $this->columnDate = explode(' as ', $this->columnDate)[0];
        $this->dates = StatisticGroupedByDateTransformer::getListDates($this->dto->getDateFrom(), $this->dto->getDateTo(), $this->columnDate);
    }

    /**
     * @return array<int, string>
     */
    private function getHeader1(): array
    {
        $row = $this->data[0];
        $header = [];

        foreach ($this->dimensions as $dimension) {
            if (array_key_exists($dimension, $row)) {
                $header[] = ' ';
            }
        }

        foreach ($this->dates as $date) {
            foreach ($this->metrics as $metric) {
                $key = $date.'__'.$metric;
                if (array_key_exists($key, $row)) {
                    $header[] = $this->formatDate($date);
                }
            }
        }

        // total
        foreach ($this->metricsTotal as $metric) {
            if (array_key_exists($metric, $row) && $this->showTotal) {
                $header[] = 'Total';
            }
        }

        // Average
        foreach ($this->metricsAverage as $metric) {
            if (array_key_exists($metric, $row) && $this->showTotal) {
                $header[] = 'Average';
            }
        }

        return $header;
    }

    /**
     * @return array<int, string>
     */
    private function getHeader2(): array
    {
        $row = $this->data[0];
        $header = [];

        foreach ($this->dimensions as $dimension) {
            if (array_key_exists($dimension, $row)) {
                $header[] = $this->headers[$dimension];
            }
        }

        foreach ($this->dates as $date) {
            foreach ($this->metrics as $metric) {
                $key = $date.'__'.$metric;
                if (array_key_exists($key, $row)) {
                    $header[] = $this->headers[$metric];
                }
            }
        }

        // total
        foreach ($this->metricsTotal as $metric) {
            if (array_key_exists($metric, $row) && $this->showTotal) {
                $header[] = $this->headers[$metric];
            }
        }

        // average
        foreach ($this->metricsAverage as $metric) {
            if (array_key_exists($metric, $row) && $this->showTotal) {
                $header[] = $this->headers[$metric];
            }
        }

        return $header;
    }

    /**
     * @param  array<string|int, mixed>  $row
     * @return array<int, mixed>
     */
    private function getRowData(array $row): array
    {
        $dataRow = [];

        foreach ($this->dimensions as $dimension) {
            if (array_key_exists($dimension, $row)) {
                $dataRow[] = $row[$dimension];
            }
        }

        foreach ($this->dates as $date) {
            foreach ($this->metrics as $metric) {
                $key = $date.'__'.$metric;
                if (array_key_exists($key, $row)) {
                    $dataRow[] = $row[$key];
                }
            }
        }

        // total
        foreach ($this->metricsTotal as $metric) {
            if (array_key_exists($metric, $row) && $this->showTotal) {
                $dataRow[] = $row[$metric];
            }
        }

        // average
        foreach ($this->metricsAverage as $metric) {
            if (array_key_exists($metric, $row) && $this->showTotal) {
                $dataRow[] = $row[$metric];
            }
        }

        return $dataRow;
    }

    public function formatDate(string $date): string
    {
        $fromDate = $this->dto->getDateFrom();
        $toDate = $this->dto->getDateTo();
        if ($this->columnDate === 'dateMonth') {
            [$year, $month] = explode('-', $date);
            $carbonDate = Carbon::createFromDate((int) $year, (int) $month, 1);
            $monthName = $carbonDate->format('F');

            return "$date / $monthName";
        }

        if ($this->columnDate === 'dateWeek') {
            [$year, $week] = explode('-', $date);
            $startOfWeek = Carbon::now()->setISODate((int) $year, (int) $week)->startOfWeek(Carbon::MONDAY);
            $endOfWeek = $startOfWeek->copy()->endOfWeek(Carbon::SUNDAY);

            if ($fromDate) {
                if ($startOfWeek->lessThan($fromDate)) {
                    $startOfWeek = $fromDate;
                }
            }

            if ($toDate) {
                if ($endOfWeek->greaterThan($toDate)) {
                    $endOfWeek = $toDate;
                }
            }

            return $startOfWeek->format('d/m/Y').' - '.$endOfWeek->format('d/m/Y');
        }

        return $date;
    }

    /**
     * @return array<int, mixed>
     */
    public function array(): array
    {
        $data = [];
        if (! count($this->data)) {
            return $data;
        }

        $data[] = $this->getHeader1();
        $data[] = $this->getHeader2();
        foreach ($this->data as $row) {
            $data[] = $this->getRowData($row);
        }

        return $data;
    }

    /**
     * @return array<int, mixed>
     */
    private function getMergePatternForFirstLine(): array
    {
        $pattern = [];
        $col1 = 0;
        $row = $this->data[0];
        foreach ($this->dimensions as $dimension) {
            if (array_key_exists($dimension, $row)) {
                $col1++;
            }
        }

        $pattern[] = $col1;

        foreach ($this->dates as $date) {
            $col = 0;
            foreach ($this->metrics as $metric) {
                $key = $date.'__'.$metric;
                if (array_key_exists($key, $row)) {
                    $col++;
                }
            }
            $pattern[] = $col;
        }

        // total
        $col = 0;
        foreach ($this->metricsTotal as $metric) {
            if (array_key_exists($metric, $row)) {
                $col++;
            }
        }
        $pattern[] = $col;

        // average
        $col = 0;
        foreach ($this->metricsAverage as $metric) {
            if (array_key_exists($metric, $row)) {
                $col++;
            }
        }
        $pattern[] = $col;

        return $pattern;
    }

    public function cellRangeByNumber(int $col, int $rowStart, int $rowEnd): string
    {
        $colLetter = Coordinate::stringFromColumnIndex($col);

        return "{$colLetter}{$rowStart}:{$colLetter}{$rowEnd}";
    }

    /**
     * @return array<class-string, callable>
     */
    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event) {
                $sheet = $event->sheet->getDelegate();
                $pattern = $this->getMergePatternForFirstLine();

                // headers
                $startColumnIndex = 1; // A=1
                foreach ($pattern as $mergeCount) {
                    $startColumnLetter = Coordinate::stringFromColumnIndex($startColumnIndex);
                    $endColumnLetter = Coordinate::stringFromColumnIndex($startColumnIndex + $mergeCount - 1);
                    $sheet->mergeCells("{$startColumnLetter}1:{$endColumnLetter}1");

                    // выравнивание по центру
                    $sheet->getStyle("{$startColumnLetter}1")
                        ->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

                    $startColumnIndex += $mergeCount;
                }

                $mergeCount = $pattern[0];
                $startColumnLetter = Coordinate::stringFromColumnIndex(1);
                $endColumnLetter = Coordinate::stringFromColumnIndex($mergeCount);
                $lastRow = count($this->data) + 2;
                $sheet->mergeCells("{$startColumnLetter}{$lastRow}:{$endColumnLetter}{$lastRow}");

                // fill color cell "profit"
                $headerRow = $sheet->rangeToArray('A2:ZZ2', null, true, false)[0];
                $lastProfitColumn = null;
                foreach ($headerRow as $columnIndex => $value) {
                    if ($value === 'Profit') {
                        $lastProfitColumn = $columnIndex;
                        $sheet->getStyle(Coordinate::stringFromColumnIndex($columnIndex + 1).'2')
                            ->getFill()
                            ->setFillType(Fill::FILL_SOLID)
                            ->getStartColor()
                            ->setRGB('1BBC9B');
                    }
                }

                // last cell "profit" fill other color
                if ($lastProfitColumn !== null) {
                    $sheet->getStyle(Coordinate::stringFromColumnIndex($lastProfitColumn + 1).'2')
                        ->getFill()->setFillType(Fill::FILL_SOLID)
                        ->getStartColor()->setRGB('3598DC');
                }
            },
        ];
    }

    /**
     * @return array<int, array<string, array<string, bool>>>
     */
    public function styles(Worksheet $sheet): array
    {
        return [
            1 => ['font' => ['bold' => true]],
            2 => ['font' => ['bold' => true]],
            count($this->data) + 2 => ['font' => ['bold' => true]],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function columnWidths(): array
    {
        return [

        ];
    }
}
