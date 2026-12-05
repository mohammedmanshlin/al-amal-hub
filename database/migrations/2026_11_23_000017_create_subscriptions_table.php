<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
            $table->foreignId('package_id')->constrained('packages')->restrictOnDelete();
            $table->foreignId('contract_id')->nullable()->constrained('contracts')->restrictOnDelete();
            $table->foreignId('space_id')->nullable()->constrained('spaces')->restrictOnDelete();
            $table->unsignedInteger('seats')->default(1);
            $table->date('start_date');
            $table->date('end_date');
            $table->string('status', 20)->default('PENDING');
            $table->decimal('price_snapshot', 12, 2);
            $table->foreignId('renewed_from_id')->nullable()->constrained('subscriptions')->restrictOnDelete();
            $table->string('cancel_reason', 255)->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();

            $table->index(['customer_id', 'status', 'end_date']);
        });

        DB::statement("ALTER TABLE subscriptions ADD CONSTRAINT chk_subscriptions_dates CHECK (end_date >= start_date)");
        DB::statement("ALTER TABLE subscriptions ADD CONSTRAINT chk_subscriptions_seats CHECK (seats >= 1)");
        DB::statement("ALTER TABLE subscriptions ADD CONSTRAINT chk_subscriptions_status CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED', 'EXPIRED', 'CANCELLED'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('subscriptions');
    }
};

