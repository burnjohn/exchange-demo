<?php

declare(strict_types=1);

namespace Exchange\Domain\Insights;

/** Port: tells the finance desk that an anomaly was acknowledged. Best effort: it never throws. */
interface AlertRelay
{
    public function acknowledged(Acknowledgement $acknowledgement): void;
}
