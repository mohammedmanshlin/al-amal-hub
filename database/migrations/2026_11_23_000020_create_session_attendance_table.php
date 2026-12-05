<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('session_attendance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('program_sessions')->restrictOnDelete();
            $table->foreignId('registration_id')->constrained('program_registrations')->restrictOnDelete();
            $table->boolean('attended')->default(false);
            $table->foreignId('marked_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('marked_at');

            $table->unique(['session_id', 'registration_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('session_attendance');
    }
};

