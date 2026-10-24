<?php

namespace App\Services;

use App\Models\Event;
use App\Models\PointAward;
use App\Models\PointRule;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Point ledger writes (Module 5). Every mutation runs inside one
 * DB::transaction together with its AuditLogger entry, so an award and
 * its audit record commit or roll back together (coding-standards §3.2.3,
 * §7; backend.md §5.3 "transactions for ... point corrections").
 *
 * The ledger itself is append-only (constraints.md §4.6): there is no
 * edit or delete path here — corrections are voids with complete void
 * data, which keeps rankings reproducible (AC-5).
 */
class PointService
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
    ) {}

    /** Record a new award. Signed points allow penalties (negative rows). */
    public function award(
        User $actor,
        int $houseId,
        int $points,
        string $remarks,
        ?Event $event,
        ?PointRule $rule,
        ?string $ip = null,
        ?string $platform = null,
    ): PointAward {
        return DB::transaction(function () use ($actor, $houseId, $points, $remarks, $event, $rule, $ip, $platform): PointAward {
            $award = PointAward::create([
                'house_id' => $houseId,
                'event_id' => $event?->id,
                'rule_id' => $rule?->id,
                'points' => $points,
                'remarks' => $remarks,
                'awarded_by' => $actor->id,
            ]);

            $this->audit->record(
                actor: $actor,
                action: 'point.award',
                entityType: 'point_award',
                entityId: (int) $award->id,
                new: [
                    'house_id' => $houseId,
                    'event_id' => $event?->id,
                    'rule_id' => $rule?->id,
                    'points' => $points,
                    'remarks' => $remarks,
                ],
                ip: $ip,
                platform: $platform,
            );

            // Keep the house audience informed (Module 9 fan-out inside
            // the same transaction — award and delivery never diverge).
            $this->notifications->notifyPointsAwarded(
                $houseId,
                $points > 0
                    ? "Your house earned {$points} point".(abs($points) === 1 ? '' : 's')
                    : abs($points).' point'.(abs($points) === 1 ? '' : 's').' were deducted from your house',
                $remarks,
            );

            return $award;
        });
    }

    /**
     * Void an existing ledger row. The row is locked FOR UPDATE inside the
     * transaction so two concurrent voids cannot both pass the "not already
     * voided" check; the second one gets a 409 instead.
     */
    public function void(
        PointAward $award,
        User $actor,
        string $reason,
        ?string $ip = null,
        ?string $platform = null,
    ): PointAward {
        return DB::transaction(function () use ($award, $actor, $reason, $ip, $platform): PointAward {
            /** @var PointAward $locked */
            $locked = PointAward::whereKey($award->id)->lockForUpdate()->firstOrFail();

            if ($locked->isVoided()) {
                throw new ConflictHttpException('This point award has already been voided.');
            }

            $now = now();
            $locked->forceFill([
                'voided_at' => $now,
                'voided_by' => $actor->id,
                'void_reason' => $reason,
            ])->save();

            $this->audit->record(
                actor: $actor,
                action: 'point.void',
                entityType: 'point_award',
                entityId: (int) $locked->id,
                old: ['voided_at' => null],
                new: [
                    'voided_at' => $now->toIso8601String(),
                    'voided_by' => $actor->id,
                    'void_reason' => $reason,
                ],
                ip: $ip,
                platform: $platform,
            );

            return $locked;
        });
    }

    /** Create a rule (admin path; authorization happens in the Form Request). */
    public function createRule(User $actor, array $data, ?string $ip = null, ?string $platform = null): PointRule
    {
        return DB::transaction(function () use ($actor, $data, $ip, $platform): PointRule {
            $rule = PointRule::create([
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'points' => (int) $data['points'],
                'is_active' => (bool) ($data['is_active'] ?? true),
                'created_by' => $actor->id,
            ]);

            $this->audit->record(
                actor: $actor,
                action: 'point_rule.create',
                entityType: 'point_rule',
                entityId: (int) $rule->id,
                new: $rule->only(['name', 'description', 'points', 'is_active']),
                ip: $ip,
                platform: $platform,
            );

            return $rule;
        });
    }

    /** Update a rule; only listed fields are ever touched. */
    public function updateRule(User $actor, PointRule $rule, array $data, ?string $ip = null, ?string $platform = null): PointRule
    {
        return DB::transaction(function () use ($actor, $rule, $data, $ip, $platform): PointRule {
            $old = $rule->only(['name', 'description', 'points', 'is_active']);

            $rule->fill($data)->save();

            $this->audit->record(
                actor: $actor,
                action: 'point_rule.update',
                entityType: 'point_rule',
                entityId: (int) $rule->id,
                old: $old,
                new: $rule->only(['name', 'description', 'points', 'is_active']),
                ip: $ip,
                platform: $platform,
            );

            return $rule->refresh();
        });
    }
}
