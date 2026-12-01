<?php

namespace Tests\Feature\Api;

use Tests\TestCase;

/** The rest of the suite runs with debug on, which takes a different error path. */
class ProductionErrorResponsesTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['app.debug' => false]);
    }

    public function test_unauthenticated_requests_get_401_with_debug_off(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_invalid_input_gets_422_with_field_errors_with_debug_off(): void
    {
        $this->postJson('/api/v1/auth/token', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }
}
