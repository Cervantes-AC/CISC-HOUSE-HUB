<?php

namespace Tests\Feature\Api\Auth;

use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SessionTest extends TestCase
{
    public function test_me_returns_the_authenticated_user(): void
    {
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.email', $user->email);
    }

    public function test_me_requires_authentication(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_unauthenticated_requests_without_an_accept_header_get_json(): void
    {
        // Regression: a plain GET (no Accept: application/json) used to be
        // redirected to the undefined web `login` route, which the SPA saw as
        // a 500 HTML response instead of a 401.
        $this->get('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertHeader('content-type', 'application/json')
            ->assertJsonStructure(['message']);
    }

    public function test_logout_returns_no_content_for_authenticated_user(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->withHeaders(['Referer' => 'http://localhost/'])
            ->postJson('/api/v1/auth/logout')
            ->assertStatus(204);
    }

    public function test_logout_requires_authentication(): void
    {
        $this->postJson('/api/v1/auth/logout')->assertUnauthorized();
    }
}
