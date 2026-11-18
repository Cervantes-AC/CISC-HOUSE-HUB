<?php

namespace App\Http\Requests\Api\V1;

use App\Models\Event;
use App\Models\PointAward;
use App\Models\PointRule;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Awarding points to a house (Module 5, backend.md §4.5): house, signed
 * amount, reason, and at least one source — an event and/or an approved
 * rule (mirrors the point_awards_needs_source CHECK). Admins award any
 * house; officers only their own (parameter policy, like Phase 4).
 */
class StorePointAwardRequest extends FormRequest
{
    private ?Event $resolvedEvent = null;

    private ?PointRule $resolvedRule = null;

    public function authorize(): bool
    {
        $houseId = $this->input('house_id') !== null ? (int) $this->input('house_id') : null;

        return (bool) $this->user()?->can('grant', [PointAward::class, $houseId]);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'house_id' => ['required', 'integer', Rule::exists('houses', 'id')],
            'event_id' => ['nullable', 'integer', Rule::exists('events', 'id')],
            'rule_id' => ['nullable', 'integer', Rule::exists('point_rules', 'id')],
            'points' => ['required', 'integer', 'not_in:0'],
            'remarks' => ['required', 'string', 'max:300'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $data = $this->validated();

            // At least one source — mirrors point_awards_needs_source.
            if (empty($data['event_id']) && empty($data['rule_id'])) {
                $validator->errors()->add('event_id', 'An award must reference an event and/or a point rule.');

                return;
            }

            if (! empty($data['rule_id'])) {
                $rule = PointRule::find($data['rule_id']);
                if ($rule === null || ! $rule->is_active) {
                    $validator->errors()->add('rule_id', 'Point rules must reference an active rule.');

                    return;
                }
                $this->resolvedRule = $rule;
            }

            if (! empty($data['event_id'])) {
                $event = Event::find($data['event_id']);
                if ($event === null) {
                    $validator->errors()->add('event_id', 'Referenced event no longer exists.');

                    return;
                }
                if (! $event->houses()->whereKey($data['house_id'])->exists()) {
                    $validator->errors()->add(
                        'house_id', 'The house does not participate in the referenced event.'
                    );

                    return;
                }
                $this->resolvedEvent = $event;
            }
        });
    }

    public function event(): ?Event
    {
        return $this->resolvedEvent;
    }

    public function rule(): ?PointRule
    {
        return $this->resolvedRule;
    }

    public function houseId(): int
    {
        return (int) $this->input('house_id');
    }

    public function pointsValue(): int
    {
        return (int) $this->input('points');
    }

    public function remarksText(): string
    {
        return (string) $this->input('remarks');
    }

    public function actor(): User
    {
        /** @var User */
        return $this->user();
    }
}
