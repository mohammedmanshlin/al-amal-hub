<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->string('receipt_number', 30)->unique();
            $table->foreignId('invoice_id')->constrained('invoices')->restrictOnDelete();
            $table->string('payment_type', 10);
            $table->decimal('amount', 12, 2);
            $table->string('payment_method', 20);
            $table->string('reference_no', 100)->nullable();
            $table->dateTime('paid_at');
            $table->text('notes')->nullable();
            $table->foreignId('received_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();

            $table->index('invoice_id');
        });

        DB::statement("ALTER TABLE payments ADD CONSTRAINT chk_payments_amount CHECK (amount > 0)");
        DB::statement("ALTER TABLE payments ADD CONSTRAINT chk_payments_type CHECK (payment_type IN ('PAYMENT', 'REFUND'))");
        DB::statement("ALTER TABLE payments ADD CONSTRAINT chk_payments_method CHECK (payment_method IN ('CASH', 'BANK_TRANSFER', 'OTHER'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};

