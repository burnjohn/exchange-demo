<?php

namespace Exchange\Infrastructure\Persistence\Models;

use Database\Factories\SettingsDspFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * DSP endpoint. Its id is the "dspId" column in ClickHouse statistics.
 *
 * @property int $id
 * @property string $keyname
 * @property string $company_name
 * @property string $region
 * @property int $revenue_share
 * @property bool $use_vast
 * @property bool $use_prebid
 */
class SettingsDsp extends Model
{
    /** @use HasFactory<SettingsDspFactory> */
    use HasFactory;

    public const string INTEGRATION_RTB = 'rtb';

    public const string INTEGRATION_PREBID = 'prebid';

    public const string INTEGRATION_VAST = 'vast';

    protected $table = 'dsp_settings';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'keyname',
        'company_name',
        'region',
        'revenue_share',
        'use_vast',
        'use_prebid',
        'traffic_quality_settings',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'revenue_share' => 'integer',
            'use_vast' => 'boolean',
            'use_prebid' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<DspCompany, $this>
     */
    public function company(): BelongsTo
    {
        return $this->belongsTo(DspCompany::class, 'company_name', 'name');
    }
}
