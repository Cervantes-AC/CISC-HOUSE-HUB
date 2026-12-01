<?php

namespace Tests\Feature\Api;

use Tests\TestCase;

/**
 * Foundation tests for the /api/v1 surface: versioned prefix, consistent
 * success envelope, and the standard error envelope shape.
 */
class HealthEndpointTest extends TestCase
{
    public function test_health_returns_two_hundred_with_data_envelope(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    'application',
                    'environment',
                    'php_version',
                    'database',
                    'time',
                    'timezone',
                ],
            ]);

        $this->assertSame('Asia/Manila', $response->json('data.timezone'));
    }

    public function test_health_reports_database_connection(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200);
        $this->assertEquals(
            'connected',
            $response->json('data.database'),
            'The API must report its PostgreSQL connection status.',
        );
    }

    public function test_public_health_path_returns_status_version_and_database(): void
    {
        config(['app.version' => 'abc1234']);

        $this->getJson('/api/health')
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'ok')
            ->assertJsonPath('data.version', 'abc1234')
            ->assertJsonPath('data.database', 'connected');
    }

    public function test_unknown_api_route_returns_json_error_envelope(): void
    {
        $response = $this->getJson('/api/v1/does-not-exist');

        $response->assertStatus(404)
            ->assertJsonStructure(['message']);

        $this->assertIsString($response->json('message'));
    }
}
