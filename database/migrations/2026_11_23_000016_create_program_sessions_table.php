<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('program_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('program_id')->constrained('programs')->restrictOnDelete();
            $table->string('title', 200)->nullable();
            $table->dateTime('start_at');
            $table->dateTime('end_at');
            $table->foreignId('space_id')->nullable()->constrained('spaces')->restrictOnDelete();
            $table->string('status', 20)->default('ACTIVE');
            $table->string('cancel_reason', 255)->nullable();
        });

        DB::statement("ALTER TABLE program_sessions ADD CONSTRAINT chk_program_sessions_dates CHECK (end_at > start_at)");
        DB::statement("ALTER TABLE program_sessions ADD CONSTRAINT chk_program_sessions_status CHECK (status IN ('ACTIVE', 'CANCELLED'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('program_sessions');
    }
};

