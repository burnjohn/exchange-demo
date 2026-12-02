<?php

namespace Tests\Unit\Domain\Company;

use Exchange\Domain\Company\NameSimilarity;
use PHPUnit\Framework\TestCase;

class NameSimilarityTest extends TestCase
{
    public function test_names_that_differ_only_in_case_spacing_or_punctuation_score_one(): void
    {
        $this->assertSame(1.0, NameSimilarity::score('Pixelwave Publishing', 'Pixel Wave  Publishing'));
        $this->assertSame(1.0, NameSimilarity::score('Acme, Inc.', 'ACME INC'));
    }

    public function test_different_names_score_low_and_empty_names_score_zero(): void
    {
        $this->assertLessThan(0.5, NameSimilarity::score('BlueOrbit Media', 'Apex Demand'));
        $this->assertSame(0.0, NameSimilarity::score('', 'Apex'));
        $this->assertSame(0.0, NameSimilarity::score('!!!', '...'));
    }

    public function test_a_one_letter_typo_scores_high(): void
    {
        $this->assertGreaterThanOrEqual(0.9, NameSimilarity::score('Kinetic Video Ads', 'Kinetik Video Ads'));
    }
}
