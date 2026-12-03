<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('space_id')->constrained('spaces')->restrictOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->restrictOnDelete();
            $table->string('source', 20);
            $table->foreignId('subscription_id')->nullable()->constrained('subscriptions')->restrictOnDelete();
            $table->foreignId('program_session_id')->nullable()->unique()->constrained('program_sessions')->restrictOnDelete();
            $table->foreignId('package_id')->nullable()->constrained('packages')->restrictOnDelete();
            $table->string('booking_type', 20);
            $table->unsignedInteger('units')->default(1);
            $table->dateTime('start_at');
            $table->dateTime('end_at');
            $table->unsignedInteger('seats')->default(1);
            $table->string('status', 20)->default('PENDING');
            $table->decimal('price_snapshot', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->string('cancel_reason', 255)->nullable();
            $table->foreignId('confirmed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('confirmed_at')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();

            $table->index(['space_id', 'status', 'start_at', 'end_at']);
        });

        DB::statement("ALTER TABLE bookings ADD CONSTRAINT chk_bookings_dates CHECK (end_at > start_at)");
        DB::statement("ALTER TABLE bookings ADD CONSTRAINT chk_bookings_seats CHECK (seats >= 1)");
        DB::statement("ALTER TABLE bookings ADD CONSTRAINT chk_bookings_units CHECK (units >= 1)");
        DB::statement("ALTER TABLE bookings ADD CONSTRAINT chk_bookings_source CHECK (source IN ('MANUAL', 'SUBSCRIPTION', 'PROGRAM'))");
        DB::statement("ALTER TABLE bookings ADD CONSTRAINT chk_bookings_type CHECK (booking_type IN ('HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY'))");
        DB::statement("ALTER TABLE bookings ADD CONSTRAINT chk_bookings_status CHECK (status IN ('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};

