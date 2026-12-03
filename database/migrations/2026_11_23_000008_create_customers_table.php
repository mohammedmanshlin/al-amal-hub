<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('customer_code', 30)->unique();
            $table->string('customer_type', 20);
            $table->string('full_name', 150)->nullable();
            $table->string('company_name', 150)->nullable();
            $table->string('id_number', 50)->nullable();
            $table->string('contact_person', 150)->nullable();
            $table->string('phone', 30);
            $table->string('email', 190)->nullable();
            $table->string('address', 255)->nullable();
            $table->text('notes')->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();

            $table->index('phone');
        });

        DB::statement("ALTER TABLE customers ADD CONSTRAINT chk_customers_customer_type CHECK (customer_type IN ('INDIVIDUAL', 'COMPANY'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};

