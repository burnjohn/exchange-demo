<?php

namespace Exchange\Infrastructure\Persistence\Models;

use Database\Factories\SettingsSspFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SSP endpoint. Its id is the "sspId" column in ClickHouse statistics.
 *
 * @property int $id
 * @property string $statname
 * @property string $company_name
 * @property string $region
 * @property bool $vast
 * @property bool $prebid
 * @property bool $pow
 * @property bool $nimbus
 * @property bool $getpublica
 */
class SettingsSsp extends Model
{
    /** @use HasFactory<SettingsSspFactory> */
    use HasFactory;

    public const string INTEGRATION_RTB = 'rtb';

    public const string INTEGRATION_PREBID = 'prebid';

    public const string INTEGRATION_VAST = 'vast';

    public const string INTEGRATION_GETPUBLICA = 'getPublica';

    public const string INTEGRATION_NIMBUS = 'nimbus';

    public const string INTEGRATION_POW = 'pow';

    protected $table = 'ssp_settings';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'statname',
        'company_name',
        'region',
        'vast',
        'prebid',
        'pow',
        'nimbus',
        'getpublica',
        'scanned_by_human',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'vast' => 'boolean',
            'prebid' => 'boolean',
            'pow' => 'boolean',
            'nimbus' => 'boolean',
            'getpublica' => 'boolean',
            'scanned_by_human' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<SspCompany, $this>
     */
    public function company(): BelongsTo
    {
        return $this->belongsTo(SspCompany::class, 'company_name', 'name');
    }
}
