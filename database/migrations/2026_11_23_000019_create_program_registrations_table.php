<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('program_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('program_id')->constrained('programs')->restrictOnDelete();
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
            $table->string('status', 20)->default('PENDING');
            $table->decimal('fee_amount', 12, 2)->default(0);
            $table->dateTime('registered_at');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();

            $table->unique(['program_id', 'customer_id']);
            $table->index(['program_id', 'status']);
        });

        DB::statement("ALTER TABLE program_registrations ADD CONSTRAINT chk_program_registrations_status CHECK (status IN ('PENDING', 'CONFIRMED', 'WAITLISTED', 'CANCELLED'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('program_registrations');
    }
};

