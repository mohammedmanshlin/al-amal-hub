<?php

namespace App\Providers;

use App\Models\SystemSetting;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::define('viewApiDocs', fn () => true);

        Sanctum::authenticateAccessTokensUsing(function ($accessToken, bool $isValid) {
            if (! $isValid) {
                return false;
            }

            try {
                $timeoutMinutes = (int) (SystemSetting::where('setting_key', 'session_timeout_minutes')->value('setting_value') ?? 30);
            } catch (\Throwable) {
                $timeoutMinutes = 30;
            }

            if ($timeoutMinutes <= 0) {
                $timeoutMinutes = 30;
            }

            $lastActivity = $accessToken->last_used_at ?? $accessToken->created_at;

            if ($lastActivity && $lastActivity->copy()->addMinutes($timeoutMinutes)->isPast()) {
                return false;
            }

            return true;
        });
    }
}
