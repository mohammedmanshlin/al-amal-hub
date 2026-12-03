<?php

namespace App\Console\Commands;

use App\Enums\SubscriptionStatus;
use App\Models\Subscription;
use App\Services\AuditLogger;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ExpireSubscriptions extends Command
{
    protected $signature = 'subscriptions:expire';

    protected $description = 'Expire active subscriptions whose end date is past';

    public function handle(): int
    {
        $today = now()->toDateString();

        $activeSubscriptions = Subscription::where('status', SubscriptionStatus::ACTIVE)
            ->where('end_date', '<', $today)
            ->get();

        $count = 0;

        foreach ($activeSubscriptions as $subscription) {
            DB::transaction(function () use ($subscription) {
                $subscription->status = SubscriptionStatus::EXPIRED;
                $subscription->save();

                AuditLogger::log(
                    action: 'SUBSCRIPTION_EXPIRED',
                    entityType: 'Subscription',
                    entityId: $subscription->id,
                    newValues: ['status' => 'EXPIRED'],
                    reason: 'انتهاء فترة الاشتراك تلقائياً'
                );
            });

            $count++;
        }

        $this->info("Successfully expired {$count} subscriptions.");

        return Command::SUCCESS;
    }
}

