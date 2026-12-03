<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoice_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained('invoices')->restrictOnDelete();
            $table->string('description', 255);
            $table->decimal('quantity', 10, 2)->default(1);
            $table->decimal('unit_price', 12, 2);
            $table->decimal('line_total', 12, 2);
            $table->foreignId('subscription_id')->nullable()->constrained('subscriptions')->restrictOnDelete();
            $table->foreignId('booking_id')->nullable()->constrained('bookings')->restrictOnDelete();
            $table->foreignId('registration_id')->nullable()->constrained('program_registrations')->restrictOnDelete();
        });

        DB::statement("ALTER TABLE invoice_items ADD CONSTRAINT chk_invoice_items_source CHECK ((subscription_id IS NOT NULL) + (booking_id IS NOT NULL) + (registration_id IS NOT NULL) <= 1)");
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_items');
    }
};

