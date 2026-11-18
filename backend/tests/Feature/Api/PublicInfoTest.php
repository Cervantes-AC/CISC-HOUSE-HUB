<?php

namespace Tests\Feature\Api;

use App\Models\House;
use Tests\TestCase;

/**
 * Guest landing-page data. Approved public scope is houses and standings only
 * — nothing student-derived, no member counts, no announcements or events.
 */
class PublicInfoTest extends TestCase
{
    public function test_guest_can_read_public_houses(): void
    {
        House::factory()->count(3)->create();

        $response = $this->getJson('/api/v1/public/houses')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonStructure(['data' => [['id', 'name', 'color_hex', 'motto', 'description']]]);

        $house = $response->json('data.0');
        $this->assertArrayNotHasKey('members_count', $house);
        $this->assertArrayNotHasKey('created_at', $house);
    }

    public function test_guest_can_read_public_rankings(): void
    {
        House::factory()->count(3)->create();

        $this->getJson('/api/v1/public/rankings')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonStructure(['data' => [['rank', 'house_id', 'name', 'total_points']]]);
    }

    public function test_public_endpoints_do_not_leak_authenticated_resources(): void
    {
        // The member-facing directory still requires a session, so the public
        // surface stays limited to the two approved reads.
        $this->getJson('/api/v1/houses')->assertUnauthorized();
        $this->getJson('/api/v1/students')->assertUnauthorized();
        $this->getJson('/api/v1/rankings')->assertUnauthorized();
    }
}
