<?php

namespace Tests\Feature\Api\Points;

use App\Enums\UserRole;
use App\Models\House;
use App\Models\PointAward;
use App\Models\PointRule;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * House standings (Module 5). Served from the house_rankings view, so
 * totals derive only from non-voided ledger rows and ties share a rank —
 * reproducible from stored records, never ad hoc (constraints.md AC-5).
 */
class RankingTest extends TestCase
{
    private User $admin;

    private House $java;

    private House $python;

    private House $perl;

    private PointRule $rule;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
        $this->python = House::factory()->create();
        $this->perl = House::factory()->create();
        $this->rule = PointRule::factory()->create(['created_by' => $this->admin->id]);
    }

    private function award(House $house, int $points, bool $voided = false): PointAward
    {
        $award = PointAward::factory()->create([
            'house_id' => $house->id,
            'rule_id' => $this->rule->id,
            'event_id' => null,
            'points' => $points,
            'awarded_by' => $this->admin->id,
        ]);

        if ($voided) {
            $award->forceFill([
                'voided_at' => now(),
                'voided_by' => $this->admin->id,
                'void_reason' => 'test void',
            ])->save();
        }

        return $award;
    }

    /** Map house_id => [rank, total] from the endpoint payload. */
    private function standings(): array
    {
        Sanctum::actingAs($this->admin);
        $rows = $this->getJson('/api/v1/rankings')->assertOk()->json('data');

        return collect($rows)->keyBy('house_id')
            ->map(fn ($r) => ['rank' => $r['rank'], 'total' => $r['total_points']])->all();
    }

    public function test_totals_derive_only_from_valid_awards(): void
    {
        $this->award($this->java, 50);
        $this->award($this->python, 20);
        $this->award($this->python, 30);
        $this->award($this->perl, 100, voided: true); // reversed: must not count

        $standings = $this->standings();

        $this->assertSame(50, $standings[$this->java->id]['total']);
        $this->assertSame(50, $standings[$this->python->id]['total']);
        $this->assertSame(0, $standings[$this->perl->id]['total']);
    }

    public function test_tied_houses_share_a_rank_and_next_rank_skips(): void
    {
        $this->award($this->java, 50);
        $this->award($this->python, 50);

        $standings = $this->standings();

        $this->assertSame(1, $standings[$this->java->id]['rank']);
        $this->assertSame(1, $standings[$this->python->id]['rank']);
        $this->assertSame(3, $standings[$this->perl->id]['rank']);
    }

    public function test_voiding_an_award_moves_the_house_down(): void
    {
        $big = $this->award($this->java, 100);
        $this->award($this->python, 30);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/point-awards/{$big->id}/void", ['void_reason' => 'Miscounted'])
            ->assertOk();

        $standings = $this->standings();

        $this->assertSame(0, $standings[$this->java->id]['total']);
        $this->assertSame(1, $standings[$this->python->id]['rank']);
    }

    public function test_all_roles_can_view_rankings(): void
    {
        $this->award($this->java, 10);

        foreach ([
            $this->admin,
            User::factory()->houseOfficer()->create(['officer_house_id' => $this->java->id]),
            User::factory()->faculty()->create(),
            User::factory()->create(['role' => UserRole::Student]),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->getJson('/api/v1/rankings')
                ->assertOk()
                ->assertJsonCount(3, 'data');
        }
    }

    public function test_unauthenticated_rankings_request_is_rejected(): void
    {
        $this->getJson('/api/v1/rankings')->assertUnauthorized();
    }

    public function test_house_points_endpoint_shows_history_and_standing(): void
    {
        $this->award($this->java, 40);
        $this->award($this->java, 10);

        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Student]));
        $response = $this->getJson("/api/v1/houses/{$this->java->id}/points")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('house.total_points', 50)
            ->assertJsonPath('meta.total', 2);

        $this->assertSame((int) $this->java->id, $response->json('house.house_id'));
    }
}
