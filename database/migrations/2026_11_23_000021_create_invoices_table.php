<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_number', 30)->unique();
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
            $table->date('issue_date');
            $table->date('due_date');
            $table->decimal('subtotal', 12, 2);
            $table->decimal('tax_rate', 5, 2)->default(0);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('total_amount', 12, 2);
            $table->decimal('paid_amount', 12, 2)->default(0);
            $table->string('status', 20)->default('ISSUED');
            $table->string('void_reason', 255)->nullable();
            $table->foreignId('voided_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('voided_at')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();

            $table->index(['customer_id', 'status', 'due_date']);
        });

        DB::statement("ALTER TABLE invoices ADD CONSTRAINT chk_invoices_paid_amount CHECK (paid_amount >= 0)");
        DB::statement("ALTER TABLE invoices ADD CONSTRAINT chk_invoices_status CHECK (status IN ('ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('invoices');
    }
};

