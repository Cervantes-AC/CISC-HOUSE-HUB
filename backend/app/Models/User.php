<?php

namespace App\Models;

use App\Enums\AccountStatus;
use App\Enums\DesktopPermission;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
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
        'account_status',
        'status_changed_by',
        'status_reason',
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'account_status' => AccountStatus::class,
            'password_hash' => 'hashed',
            'is_active' => 'boolean',
            'failed_logins' => 'integer',
            'last_login_at' => 'datetime',
            'archived_at' => 'datetime',
        ];
    }

    /**
     * Keep `is_active` (the authoritative login gate) and `account_status`
     * consistent so the DB CHECK (users_account_status_is_active_consistent)
     * can never be violated by a partial update, without either representation
     * being able to diverge from the other (audit §8.3 Stage 1).
     */
    protected static function booted(): void
    {
        static::saving(function (self $user): void {
            if (! $user->exists) {
                // Creation: default the status when the caller left it unset
                // (self-registration creates an inactive `student` → pending).
                if ($user->account_status === null) {
                    $user->account_status = $user->is_active
                        ? AccountStatus::Active
                        : ($user->role === UserRole::Student ? AccountStatus::Pending : AccountStatus::Deactivated);
                } else {
                    $user->is_active = $user->account_status->allowsLogin();
                }

                return;
            }

            if ($user->isDirty('is_active') && ! $user->isDirty('account_status')) {
                if ($user->is_active) {
                    $user->account_status = AccountStatus::Active;
                } elseif ($user->account_status === AccountStatus::Active || $user->account_status === null) {
                    // Only a real active→inactive move becomes "deactivated". A
                    // no-op write to false must not overwrite a more specific
                    // status (suspended, rejected), or the distinction — and the
                    // reason recorded with it — would be silently lost.
                    $user->account_status = AccountStatus::Deactivated;
                }
            } elseif ($user->isDirty('account_status') && ! $user->isDirty('is_active')) {
                $user->is_active = $user->account_status?->allowsLogin() ?? $user->is_active;
            }
        });
    }

    /**
     * Set a lifecycle status and record the driving actor/reason, keeping
     * `is_active` in sync (the saving hook persists the pairing). Callers
     * persist the model. `archived_at` is left untouched (future state, D-05).
     */
    public function markStatus(AccountStatus $status, ?int $actorId = null, ?string $reason = null): void
    {
        $this->account_status = $status;
        $this->is_active = $status->allowsLogin();
        $this->status_changed_by = $actorId;
        $this->status_reason = $reason;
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

    /** The administrator who last drove an account lifecycle transition. */
    public function statusChangedBy(): BelongsTo
    {
        return $this->belongsTo(self::class, 'status_changed_by');
    }

    /** Student profile linked to this account, if any. */
    public function student(): HasMany
    {
        return $this->hasMany(Student::class);
    }

    /** End every web session and app token for this account (D-06). */
    public function revokeAccess(): void
    {
        $this->tokens()->delete();
        DB::table('sessions')->where('user_id', $this->id)->delete();
    }

    /** End every other web session and app token, keeping the one making this request. */
    public function revokeOtherAccess(?int $keepTokenId, ?string $keepSessionId): void
    {
        $this->tokens()->when($keepTokenId, fn ($q) => $q->where('id', '!=', $keepTokenId))->delete();
        DB::table('sessions')->where('user_id', $this->id)
            ->when($keepSessionId, fn ($q) => $q->where('id', '!=', $keepSessionId))->delete();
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

    public function isStudent(): bool
    {
        return $this->role === UserRole::Student;
    }

    public function desktopPermissions(): array
    {
        if (! $this->is_active) {
            return [];
        }

        return DesktopPermission::forRole($this->role);
    }
}
