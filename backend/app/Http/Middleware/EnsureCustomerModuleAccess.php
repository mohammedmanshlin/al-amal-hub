<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCustomerModuleAccess
{
    /**
     * Protect customer module API routes according to project configuration.
     * Supports optional API key / Bearer token enforcement for integration
     * with the shared Al-Amal Incubator authentication system.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $enforceAuth = filter_var(env('CUSTOMER_MODULE_ENFORCE_AUTH', false), FILTER_VALIDATE_BOOL);

        if ($enforceAuth) {
            $expectedKey = (string) env('CUSTOMER_MODULE_API_KEY', '');
            $providedKey = (string) ($request->header('X-API-Key') ?: $request->bearerToken());

            if ($expectedKey === '' || ! hash_equals($expectedKey, $providedKey)) {
                return response()->json([
                    'success' => false,
                    'message' => 'غير مصرح بالوصول إلى وحدة إدارة العملاء.',
                ], 401);
            }
        }

        return $next($request);
    }
}
