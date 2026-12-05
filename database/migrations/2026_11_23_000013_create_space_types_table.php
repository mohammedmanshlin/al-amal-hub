<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('space_types', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique();
            $table->string('booking_mode', 20);
            $table->boolean('is_active')->default(true);
        });

        DB::statement("ALTER TABLE space_types ADD CONSTRAINT chk_space_types_booking_mode CHECK (booking_mode IN ('EXCLUSIVE', 'PER_SEAT'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('space_types');
    }
};

