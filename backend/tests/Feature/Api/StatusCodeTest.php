<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Status codes from the ITSD 85 guidelines, section 6.2. */
class StatusCodeTest extends TestCase
{
    private function admin(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
    }

    public function test_invalid_input_is_400_with_field_errors(): void
    {
        $this->postJson('/api/v1/auth/token', [])
            ->assertStatus(400)
            ->assertJsonValidationErrors(['email', 'password'])
            ->assertJsonPath('error.code', 'VALIDATION_ERROR');
    }

    public function test_invalid_input_is_also_400_with_debug_off(): void
    {
        config(['app.debug' => false]);

        $this->postJson('/api/v1/auth/token', [])->assertStatus(400);
    }

    public function test_a_duplicate_email_is_409(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->postJson('/api/v1/auth/register', [
            'full_name' => 'Some One', 'email' => 'TAKEN@example.com',
            'password' => 'password123', 'password_confirmation' => 'password123',
        ])
            ->assertStatus(409)
            ->assertJsonValidationErrors('email')
            ->assertJsonPath('error.code', 'CONFLICT');
    }

    public function test_a_duplicate_unique_name_is_409(): void
    {
        $this->admin();
        $house = ['name' => 'Ruby', 'color_hex' => '#aa0000'];
        $this->postJson('/api/v1/houses', $house)->assertCreated();

        $this->postJson('/api/v1/houses', $house)->assertStatus(409)->assertJsonValidationErrors('name');
    }

    public function test_a_duplicate_beside_other_mistakes_is_still_invalid_input(): void
    {
        $this->admin();
        $this->postJson('/api/v1/houses', ['name' => 'Ruby', 'color_hex' => '#aa0000'])->assertCreated();

        $this->postJson('/api/v1/houses', ['name' => 'Ruby', 'color_hex' => 'red'])->assertStatus(400);
    }

    public function test_a_broken_business_rule_is_422(): void
    {
        $this->admin();

        // Every field is well formed; the rule "an award needs an event or a rule" is what fails.
        $house = $this->postJson('/api/v1/houses', ['name' => 'Ruby', 'color_hex' => '#aa0000'])->json('data.id');
        $this->postJson('/api/v1/point-awards', ['house_id' => $house, 'points' => 5, 'remarks' => 'r'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('event_id');
    }

    public function test_bad_query_parameters_are_400(): void
    {
        $this->admin();

        $this->getJson('/api/v1/students?sort=password_hash')->assertStatus(400)->assertJsonValidationErrors('sort');
        $this->getJson('/api/v1/students?search[]=a')->assertStatus(400)->assertJsonValidationErrors('search');
        $this->getJson('/api/v1/events/abc')->assertStatus(400);
    }
}
