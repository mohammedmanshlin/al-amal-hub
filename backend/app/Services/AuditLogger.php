<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;

class AuditLogger
{
    public function record(string $action, string $entity, int|string $entityId, array $context = []): void
    {
        try {
            $logger = Log::build([
                'driver' => 'single',
                'path' => storage_path('logs/audit.log'),
            ]);

            $logger->info($action, [
                'entity' => $entity,
                'entity_id' => $entityId,
                'context' => $context,
                'ip' => request()?->ip(),
                'user_id' => request()?->header('X-User-Id'),
                'timestamp' => now()->toIso8601String(),
            ]);
        } catch (\Throwable) {
            // Never fail the primary business operation if file logging fails.
        }
    }
}
