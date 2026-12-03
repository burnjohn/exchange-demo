<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

enum MetricUnit: string
{
    case Money = 'money';
    case Count = 'count';
    case Percent = 'percent';
    /** Money per thousand impressions. */
    case Cpm = 'cpm';
}
