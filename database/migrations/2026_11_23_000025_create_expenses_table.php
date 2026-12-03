<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained('expense_categories')->restrictOnDelete();
            $table->date('expense_date');
            $table->decimal('amount', 12, 2);
            $table->string('description', 255);
            $table->string('payment_method', 20)->nullable();
            $table->string('reference_no', 100)->nullable();
            $table->string('status', 20)->default('ACTIVE');
            $table->string('void_reason', 255)->nullable();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();
        });

        DB::statement("ALTER TABLE expenses ADD CONSTRAINT chk_expenses_status CHECK (status IN ('ACTIVE', 'VOID'))");
        DB::statement("ALTER TABLE expenses ADD CONSTRAINT chk_expenses_payment_method CHECK (payment_method IS NULL OR payment_method IN ('CASH', 'BANK_TRANSFER', 'OTHER'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('expenses');
    }
};

