<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

/** Similarity of two company names after normalization: 1.0 means they differ only in case, spacing or punctuation. */
final class NameSimilarity
{
    public static function normalize(string $name): string
    {
        return preg_replace('/[^\p{L}\p{N}]+/u', '', mb_strtolower($name)) ?? '';
    }

    /** 0.0 .. 1.0, rounded to 2 decimals. Empty names are never similar to anything. */
    public static function score(string $a, string $b): float
    {
        $a = self::normalize($a);
        $b = self::normalize($b);
        $longest = max(strlen($a), strlen($b));
        if ($a === '' || $b === '') {
            return 0.0;
        }

        return round(1 - levenshtein($a, $b) / $longest, 2);
    }
}
