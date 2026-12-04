<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class RoutesAreProtectedTest extends TestCase
{
    /**
     * R6: Every route except POST /api/v1/auth/login requires auth:sanctum AND a permission:<code> middleware.
     */
    public function test_every_api_route_is_protected_by_sanctum_and_permission(): void
    {
        $routes = Route::getRoutes()->getRoutes();
        $apiRoutesChecked = 0;

        foreach ($routes as $route) {
            $uri = $route->uri();

            // Only check api routes
            if (!str_starts_with($uri, 'api/')) {
                continue;
            }

            $methods = $route->methods();

            // Exemption: POST api/v1/auth/login
            if ($uri === 'api/v1/auth/login' && in_array('POST', $methods)) {
                continue;
            }

            $middleware = $route->gatherMiddleware();

            $hasSanctum = false;
            $hasPermission = false;

            foreach ($middleware as $m) {
                if ($m === 'auth:sanctum') {
                    $hasSanctum = true;
                }
                if (str_starts_with($m, 'permission:')) {
                    $hasPermission = true;
                }
            }

            $this->assertTrue(
                $hasSanctum,
                "API route [{$route->methods()[0]} {$uri}] is missing 'auth:sanctum' middleware."
            );

            $this->assertTrue(
                $hasPermission,
                "API route [{$route->methods()[0]} {$uri}] is missing 'permission:<code>' middleware."
            );

            $apiRoutesChecked++;
        }

        $this->assertGreaterThan(50, $apiRoutesChecked, "Expected at least 50 API routes to be checked.");
    }
}

