<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('number_sequences', function (Blueprint $table) {
            $table->string('seq_key', 50)->primary();
            $table->unsignedBigInteger('current_value')->default(0);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('number_sequences');
    }
};

