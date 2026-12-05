<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('spaces', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->string('name', 150);
            $table->foreignId('type_id')->constrained('space_types')->restrictOnDelete();
            $table->foreignId('service_id')->nullable()->constrained('services')->restrictOnDelete();
            $table->unsignedInteger('capacity')->default(1);
            $table->string('status', 20)->default('ACTIVE');
            $table->string('location', 255)->nullable();
            $table->text('description')->nullable();
            $table->dateTime('created_at')->useCurrent();
        });

        DB::statement("ALTER TABLE spaces ADD CONSTRAINT chk_spaces_status CHECK (status IN ('ACTIVE', 'MAINTENANCE', 'INACTIVE'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('spaces');
    }
};

