<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Wrong-typed input must be refused as invalid (422), never crash the request (500). */
class MalformedInputTest extends TestCase
{
    /** @return array<string, array{string}> */
    public static function publicEmailEndpoints(): array
    {
        return [
            'web sign-in' => ['/api/v1/auth/login'],
            'mobile sign-in' => ['/api/v1/auth/token'],
            'desktop sign-in' => ['/api/v1/desktop/auth/login'],
            'registration' => ['/api/v1/auth/register'],
            'forgot password' => ['/api/v1/auth/forgot-password'],
            'reset password' => ['/api/v1/auth/reset-password'],
        ];
    }

    #[DataProvider('publicEmailEndpoints')]
    public function test_a_list_sent_as_email_is_a_validation_error(string $url): void
    {
        $this->postJson($url, ['email' => ['a@example.com']])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
    }

    public function test_creating_a_user_with_a_list_as_email_is_a_validation_error(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/v1/users', ['email' => ['a@example.com']])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');
    }

    public function test_editing_a_published_announcement_with_a_list_as_expiry_is_a_validation_error(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $id = $this->postJson('/api/v1/announcements', ['title' => 'T', 'body' => 'B'])
            ->assertCreated()->json('data.id');
        $this->postJson("/api/v1/announcements/{$id}/publish")->assertOk();

        $this->patchJson("/api/v1/announcements/{$id}", ['expires_at' => ['tomorrow']])
            ->assertStatus(422)
            ->assertJsonValidationErrors('expires_at');
    }

    /** @return array<string, array{string, string}> */
    public static function badReportDates(): array
    {
        return [
            'bad start' => ['from=bad', 'from'],
            'bad end' => ['to=bad', 'to'],
        ];
    }

    #[DataProvider('badReportDates')]
    public function test_a_bad_report_date_is_a_validation_error(string $query, string $field): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->getJson("/api/v1/reports/attendance?{$query}")
            ->assertStatus(422)
            ->assertJsonValidationErrors($field);
    }
}
