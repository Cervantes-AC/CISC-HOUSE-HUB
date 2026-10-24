<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\House;
use App\Models\PointAward;
use App\Models\PointRule;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PointAward>
 */
class PointAwardFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'house_id' => House::query()->value('id'),
            'event_id' => Event::query()->value('id'),
            'rule_id' => null,
            'points' => fake()->randomElement([10, 20, 25, 50]),
            'remarks' => rtrim(fake()->sentence(4), '.'),
            'awarded_by' => User::query()->where('role', 'admin')->value('id'),
            // Void columns stay NULL: point_awards_needs_source +
            // point_awards_void_complete only accept all-or-nothing void data.
        ];
    }

    /** Reference a rule instead of (or in addition to) an event. */
    public function forRule(?PointRule $rule = null): static
    {
        return $this->state(function () use ($rule) {
            $rule ??= PointRule::query()->first() ?? PointRule::factory()->create();

            return [
                'event_id' => null,
                'rule_id' => $rule->id,
            ];
        });
    }

    /** A voided (reversed) row with complete void data. */
    public function voidedBy(User $actor): static
    {
        return $this->state(fn () => [
            'voided_at' => now(),
            'voided_by' => $actor->id,
            'void_reason' => 'Entered in error',
        ]);
    }
}
