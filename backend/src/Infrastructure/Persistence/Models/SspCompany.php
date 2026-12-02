<?php

namespace Exchange\Infrastructure\Persistence\Models;

use Carbon\Carbon;
use Database\Factories\SspCompanyFactory;
use Exchange\Infrastructure\Persistence\Enums\CompanyPotential;
use Exchange\Infrastructure\Persistence\Enums\CompanyStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Supply side company (publisher). Has one or more endpoints in "ssp_settings".
 *
 * @property int $id
 * @property string $name
 * @property ?int $account_manager_id
 * @property ?int $manager_id
 * @property ?CompanyPotential $potential
 * @property CompanyStatus $status
 * @property ?string $country
 * @property ?Carbon $integration_date
 * @property ?Carbon $date_lost
 */
class SspCompany extends Model
{
    /** @use HasFactory<SspCompanyFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'account_manager_id',
        'manager_id',
        'potential',
        'status',
        'country',
        'integration_date',
        'date_lost',
    ];

    /**
     * @var list<string>
     */
    protected $appends = ['fullName'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'potential' => CompanyPotential::class,
            'status' => CompanyStatus::class,
            'integration_date' => 'datetime',
            'date_lost' => 'datetime',
        ];
    }

    /**
     * The frontend selects use "fullName" as the option label.
     */
    public function getFullNameAttribute(): string
    {
        return $this->name ?? '';
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function accountManager(): BelongsTo
    {
        return $this->belongsTo(User::class, 'account_manager_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function salesManager(): BelongsTo
    {
        return $this->belongsTo(User::class, 'manager_id');
    }

    /**
     * @return HasMany<SettingsSsp, $this>
     */
    public function endpoints(): HasMany
    {
        return $this->hasMany(SettingsSsp::class, 'company_name', 'name');
    }
}
