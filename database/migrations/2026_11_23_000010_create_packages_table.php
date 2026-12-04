<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('packages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->string('name', 150);
            $table->string('duration_unit', 20);
            $table->unsignedInteger('duration_count')->default(1);
            $table->decimal('price', 12, 2);
            $table->text('terms')->nullable();
            $table->boolean('is_active')->default(true);
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
        });

        DB::statement("ALTER TABLE packages ADD CONSTRAINT chk_packages_duration_unit CHECK (duration_unit IN ('HOUR', 'DAY', 'WEEK', 'MONTH', 'ONE_TIME'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('packages');
    }
};

