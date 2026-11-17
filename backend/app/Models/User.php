<?php

namespace App\Models;

use App\Enums\DesktopPermission;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'email',
        'password_hash',
        'full_name',
        'role',
        'officer_house_id',
        'is_active',
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'password_hash' => 'hashed',
            'is_active' => 'boolean',
            'failed_logins' => 'integer',
            'last_login_at' => 'datetime',
        ];
    }

    /**
     * The password column used for authentication (schema uses password_hash).
     */
    public function getAuthPasswordName(): string
    {
        return 'password_hash';
    }

    /** The house this user manages when their role is house_officer. */
    public function officerHouse(): BelongsTo
    {
        return $this->belongsTo(House::class, 'officer_house_id');
    }

    /** Student profile linked to this account, if any. */
    public function student(): HasMany
    {
        return $this->hasMany(Student::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    public function isHouseOfficer(): bool
    {
        return $this->role === UserRole::HouseOfficer;
    }

    public function isFaculty(): bool
    {
        return $this->role === UserRole::Faculty;
    }

    /**
     * @return list<string>
     */
    public function desktopPermissions(): array
    {
        if (! $this->is_active) {
            return [];
        }

        return DesktopPermission::forRole($this->role);
    }
}
