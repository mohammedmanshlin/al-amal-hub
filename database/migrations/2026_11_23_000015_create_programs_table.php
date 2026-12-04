<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('programs', function (Blueprint $table) {
            $table->id();
            $table->string('title', 200);
            $table->string('program_type', 20);
            $table->text('description')->nullable();
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedInteger('capacity')->nullable();
            $table->decimal('fee', 12, 2)->default(0);
            $table->string('instructor_name', 150)->nullable();
            $table->string('status', 20)->default('DRAFT');
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
        });

        DB::statement("ALTER TABLE programs ADD CONSTRAINT chk_programs_dates CHECK (end_date >= start_date)");
        DB::statement("ALTER TABLE programs ADD CONSTRAINT chk_programs_program_type CHECK (program_type IN ('COURSE', 'WORKSHOP', 'EVENT', 'PROGRAM'))");
        DB::statement("ALTER TABLE programs ADD CONSTRAINT chk_programs_status CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('programs');
    }
};

