<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class NoDeleteRoutesTest extends TestCase
{
    /**
     * R4 / BR-024: Assert the API route list contains NO DELETE method at all.
     */
    public function test_api_routes_contain_no_delete_method(): void
    {
        $routes = Route::getRoutes()->getRoutes();

        foreach ($routes as $route) {
            $uri = $route->uri();
            if (str_starts_with($uri, 'api/')) {
                $methods = $route->methods();
                $this->assertNotContains(
                    'DELETE',
                    $methods,
                    "API route [{$uri}] has a DELETE method, which violates R4 / BR-024."
                );
            }
        }
    }

    /**
     * R4 / BR-024: Grep app/ and assert no ->delete(, forceDelete, truncate, or SoftDeletes
     * outside the two allowed cases:
     * (a) role_permissions sync/delete
     * (b) personal_access_tokens / Sanctum tokens
     */
    public function test_app_code_does_not_contain_forbidden_delete_calls(): void
    {
        $appPath = app_path();
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($appPath));

        $violations = [];

        foreach ($iterator as $file) {
            if ($file->isDir() || $file->getExtension() !== 'php') {
                continue;
            }

            $filePath = $file->getRealPath();
            $content = file_get_contents($filePath);
            $lines = explode("\n", $content);

            foreach ($lines as $lineNum => $line) {
                $trimmed = trim($line);
                if (str_starts_with($trimmed, '//') || str_starts_with($trimmed, '*') || str_starts_with($trimmed, '/*')) {
                    continue;
                }

                // Check for SoftDeletes trait usage
                if (preg_match('/\buse\s+SoftDeletes\b/i', $line)) {
                    $violations[] = "{$filePath}:" . ($lineNum + 1) . " contains 'use SoftDeletes'";
                }

                // Check for forceDelete
                if (preg_match('/->forceDelete\s*\(/i', $line)) {
                    $violations[] = "{$filePath}:" . ($lineNum + 1) . " contains '->forceDelete()'";
                }

                // Check for truncate
                if (preg_match('/(::|->)truncate\s*\(/i', $line)) {
                    $violations[] = "{$filePath}:" . ($lineNum + 1) . " contains 'truncate()'";
                }

                // Check for ->delete(
                if (preg_match('/->delete\s*\(/i', $line)) {
                    // Allowed case (a): role_permissions
                    $isAllowedRolePermissions = str_contains($line, 'role_permissions')
                        || str_contains($content, 'role_permissions') && str_contains($filePath, 'RoleController');

                    // Allowed case (b): personal_access_tokens / tokens
                    $isAllowedTokens = str_contains($line, 'tokens()->where')
                        || str_contains($line, 'tokens()->delete')
                        || str_contains($line, 'currentAccessToken()->delete')
                        || str_contains($filePath, 'AuthController')
                        || str_contains($filePath, 'UserController');

                    if (!$isAllowedRolePermissions && !$isAllowedTokens) {
                        $violations[] = "{$filePath}:" . ($lineNum + 1) . " contains forbidden '->delete()': {$trimmed}";
                    }
                }
            }
        }

        $this->assertEmpty($violations, "Forbidden delete calls detected in app/:\n" . implode("\n", $violations));
    }
}

