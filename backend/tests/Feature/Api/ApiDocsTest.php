<?php

namespace Tests\Feature\Api;

use Tests\TestCase;

/** B7: the OpenAPI document is served at /api/docs outside local development too. */
class ApiDocsTest extends TestCase
{
    public function test_docs_page_is_public_at_api_docs(): void
    {
        $this->get('/api/docs')->assertStatus(200);
    }

    public function test_openapi_document_lists_the_v1_endpoints(): void
    {
        $paths = $this->getJson('/api/docs.json')->assertStatus(200)->json('paths');

        $this->assertArrayHasKey('/v1/attendance/verify', $paths);
        $this->assertArrayNotHasKey('/docs', $paths);
    }
}
