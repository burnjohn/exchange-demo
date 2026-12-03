<?php

namespace Exchange\Infrastructure\Persistence\Models;

use Database\Factories\UserFactory;
use Exchange\Infrastructure\Persistence\Enums\UserRole;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Account manager or bizdev. The workshop has no authentication, users are reference data only.
 *
 * @property int $id
 * @property string $name
 * @property string $email
 * @property UserRole $role
 */
class User extends Model
{
    /** @use HasFactory<UserFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'role',
    ];

    /**
     * @var list<string>
     */
    protected $appends = ['roles'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
        ];
    }

    /**
     * The frontend expects the roles in the shape of the main application: [{name: 'manager-account'}].
     *
     * @return Attribute<array<int, array{name: string}>, never>
     */
    protected function roles(): Attribute
    {
        return Attribute::get(fn (): array => [['name' => $this->role->value]]);
    }

    /**
     * @return HasMany<SspCompany, $this>
     */
    public function accountListSsp(): HasMany
    {
        return $this->hasMany(SspCompany::class, 'account_manager_id');
    }

    /**
     * @return HasMany<DspCompany, $this>
     */
    public function accountListDsp(): HasMany
    {
        return $this->hasMany(DspCompany::class, 'account_manager_id');
    }

    /**
     * @return HasMany<SspCompany, $this>
     */
    public function bizdevListSsp(): HasMany
    {
        return $this->hasMany(SspCompany::class, 'manager_id');
    }

    /**
     * @return HasMany<DspCompany, $this>
     */
    public function bizdevListDsp(): HasMany
    {
        return $this->hasMany(DspCompany::class, 'manager_id');
    }
}
