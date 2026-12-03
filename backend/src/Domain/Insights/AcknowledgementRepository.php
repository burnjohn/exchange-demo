<?php

declare(strict_types=1);

namespace Exchange\Domain\Insights;

/** Port: where acknowledgements are kept (MySQL `anomaly_acknowledgements`). */
interface AcknowledgementRepository
{
    /**
     * The acknowledgements of one day and metric, by company id.
     *
     * @return array<int, Acknowledgement>
     */
    public function forDay(string $day, string $metric): array;

    public function save(Acknowledgement $acknowledgement): Acknowledgement;

    /**
     * Acknowledgements whose note contains the text, newest first.
     *
     * @return list<Acknowledgement>
     */
    public function search(?string $text): array;
}
