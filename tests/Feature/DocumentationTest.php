<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DocumentationTest extends TestCase
{
    use RefreshDatabase;

    public function test_scramble_docs_ui_returns_200(): void
    {
        $response = $this->get('/docs/api');
        $response->assertStatus(200);
    }

    public function test_scramble_openapi_json_returns_200_and_valid_openapi(): void
    {
        $response = $this->get('/docs/api.json');
        $response->assertStatus(200);
        $json = $response->json();

        $this->assertIsArray($json);
        $this->assertArrayHasKey('openapi', $json);
        $this->assertArrayHasKey('info', $json);
        $this->assertArrayHasKey('paths', $json);
        $this->assertNotEmpty($json['paths']);
    }
}

