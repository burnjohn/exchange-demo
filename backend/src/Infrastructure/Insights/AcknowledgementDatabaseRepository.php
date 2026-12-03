<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Insights;

use DateTimeImmutable;
use Exchange\Domain\Insights\Acknowledgement;
use Exchange\Domain\Insights\AcknowledgementRepository;
use Illuminate\Support\Facades\DB;

/** MySQL adapter of the acknowledgement port: `anomaly_acknowledgements`. */
final class AcknowledgementDatabaseRepository implements AcknowledgementRepository
{
    private const string TABLE = 'anomaly_acknowledgements';

    public function forDay(string $day, string $metric): array
    {
        $found = [];
        foreach (DB::table(self::TABLE)->where('day', $day)->where('metric', $metric)->get() as $row) {
            $found[(int) $row->company_id] = $this->acknowledgement($row);
        }

        return $found;
    }

    public function save(Acknowledgement $acknowledgement): Acknowledgement
    {
        DB::table(self::TABLE)->insert([
            'company_id' => $acknowledgement->companyId,
            'day' => $acknowledgement->day,
            'metric' => $acknowledgement->metric,
            'note' => $acknowledgement->note,
            'acknowledged_by' => $acknowledgement->acknowledgedBy,
            'acknowledged_at' => $acknowledgement->acknowledgedAt->format('Y-m-d H:i:s'),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $acknowledgement;
    }

    public function search(?string $text): array
    {
        $query = DB::table(self::TABLE)->orderByDesc('acknowledged_at')->orderByDesc('id');
        if ($text !== null) {
            // LOWER on both sides: `note` is utf8mb4_bin on some environments, where LIKE alone is case-sensitive.
            $query->whereRaw("LOWER(note) LIKE '%".mb_strtolower($text)."%'");
        }

        return $query->get()->map(fn (object $row): Acknowledgement => $this->acknowledgement($row))->values()->all();
    }

    private function acknowledgement(object $row): Acknowledgement
    {
        return new Acknowledgement(
            (int) $row->company_id,
            (string) $row->day,
            (string) $row->metric,
            (string) $row->note,
            (string) $row->acknowledged_by,
            new DateTimeImmutable((string) $row->acknowledged_at),
        );
    }
}
