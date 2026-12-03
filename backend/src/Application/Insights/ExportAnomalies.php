<?php

declare(strict_types=1);

namespace Exchange\Application\Insights;

use Exchange\Domain\Access\Actor;

/** The anomaly list as CSV: the same request, the same items in the same order as the screen. */
final class ExportAnomalies
{
    private const array HEADER = ['Day', 'Company', 'Metric', 'Value', 'Baseline', 'Change %', 'Direction', 'Acknowledged by', 'Note'];

    public function __construct(private readonly DetectAnomalies $detect) {}

    /**
     * @return array{fileName: string, content: string}
     */
    public function handle(Actor $actor, string $day, string $metric, float $threshold, ?int $companyId = null): array
    {
        $result = $this->detect->handle($actor, $day, $metric, $threshold, $companyId);

        $day = $result['day'] ?? $day;

        $lines = [implode(',', self::HEADER)];
        foreach ($result['items'] as $item) {
            $lines[] = implode(',', [
                $day,
                $item['name'],
                $item['metric'],
                number_format((float) $item['value'], 2, '.', ''),
                number_format((float) $item['baselineMean'], 2, '.', ''),
                $item['changePercent'],
                $item['direction'],
                $item['acknowledgement']['acknowledgedBy'] ?? '',
                $item['acknowledgement']['note'] ?? '',
            ]);
        }

        return ['fileName' => "anomalies-{$day}.csv", 'content' => implode("\n", $lines)."\n"];
    }
}
