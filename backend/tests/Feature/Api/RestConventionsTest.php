<?php

namespace Tests\Feature\Api;

use App\Models\House;
use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * REST conventions required by the ITSD 85 guidelines (sections 3.2 and 6).
 * The new fields sit beside the original ones, so existing clients keep working.
 */
class RestConventionsTest extends TestCase
{
    private function admin(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
    }

    public function test_lists_report_page_limit_total_and_total_pages(): void
    {
        $this->admin();
        Student::factory()->count(3)->create();

        $this->getJson('/api/v1/students?page=2&limit=2')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.page', 2)
            ->assertJsonPath('meta.limit', 2)
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.total_pages', 2)
            ->assertJsonPath('meta.per_page', 2);
    }

    public function test_lists_can_be_sorted_in_both_directions(): void
    {
        $this->admin();
        foreach (['Bravo', 'Alpha', 'Charlie'] as $name) {
            Student::factory()->create(['last_name' => $name]);
        }

        $this->assertSame(
            ['Alpha', 'Bravo', 'Charlie'],
            array_column($this->getJson('/api/v1/students?sort=last_name')->assertOk()->json('data'), 'last_name'),
        );
        $this->assertSame(
            ['Charlie', 'Bravo', 'Alpha'],
            array_column($this->getJson('/api/v1/students?sort=-last_name')->assertOk()->json('data'), 'last_name'),
        );
    }

    public function test_sorting_by_an_unlisted_column_is_refused(): void
    {
        $this->admin();

        $this->getJson('/api/v1/users?sort=password_hash')
            ->assertStatus(400)
            ->assertJsonValidationErrors('sort');
    }

    public function test_q_searches_like_search(): void
    {
        $this->admin();
        Student::factory()->create(['last_name' => 'Zyxwv']);
        Student::factory()->create(['last_name' => 'Other']);

        $this->getJson('/api/v1/students?q=zyx')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_validation_errors_also_use_the_required_error_shape(): void
    {
        $this->postJson('/api/v1/auth/token', [])
            ->assertStatus(400)
            ->assertJsonPath('error.code', 'VALIDATION_ERROR')
            ->assertJsonPath('error.details.0.field', 'email')
            ->assertJsonStructure(['message', 'errors', 'error' => ['code', 'message', 'details' => [['field', 'message']]]]);
    }

    public function test_other_errors_use_the_required_error_shape(): void
    {
        $this->getJson('/api/v1/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('error.code', 'UNAUTHENTICATED');

        $this->getJson('/api/v1/nothing-here')
            ->assertStatus(404)
            ->assertJsonPath('error.code', 'NOT_FOUND');
    }

    public function test_creating_a_resource_returns_its_location(): void
    {
        $this->admin();
        $response = $this->postJson('/api/v1/houses', ['name' => 'Ruby', 'color_hex' => '#aa0000'])
            ->assertCreated();

        $location = $response->headers->get('Location');
        $this->assertStringEndsWith('/api/v1/houses/'.$response->json('data.id'), (string) $location);
        $this->getJson($location)->assertOk();
        $this->assertNotNull(House::find($response->json('data.id')));
    }

    public function test_each_request_is_logged_without_secrets(): void
    {
        Log::spy();

        $this->postJson('/api/v1/auth/token?token=abc123', [
            'email' => 'nobody@example.com', 'password' => 'super-secret-value', 'device_name' => 'x',
        ]);

        Log::shouldHaveReceived('info')->withArgs(function (string $message, array $context): bool {
            $line = $message.json_encode($context);

            return $message === 'api.request'
                && $context['method'] === 'POST'
                && $context['path'] === 'api/v1/auth/token'
                && $context['status'] === 401
                && ! str_contains($line, 'super-secret-value')
                && ! str_contains($line, 'abc123')
                && ! str_contains($line, 'nobody@example.com');
        })->once();
    }
}
