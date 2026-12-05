<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'message' => 'غير مصرح به',
                'code' => 'UNAUTHENTICATED',
            ], 401);
        }

        $permissions = explode('|', $permission);
        foreach ($permissions as $perm) {
            $perm = trim($perm);
            if ($perm === 'auth' || $user->hasPermission($perm)) {
                return $next($request);
            }
        }

        return response()->json([
            'message' => 'ليس لديك صلاحية لتنفيذ هذا الإجراء',
            'code' => 'FORBIDDEN',
        ], 403);
    }
}
