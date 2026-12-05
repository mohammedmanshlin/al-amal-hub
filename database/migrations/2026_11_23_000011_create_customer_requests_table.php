<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
            $table->string('request_type', 20);
            $table->foreignId('package_id')->nullable()->constrained('packages')->restrictOnDelete();
            $table->text('details')->nullable();
            $table->string('status', 20)->default('NEW');
            $table->foreignId('handled_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
        });

        DB::statement("ALTER TABLE customer_requests ADD CONSTRAINT chk_customer_requests_request_type CHECK (request_type IN ('SUBSCRIPTION', 'BOOKING', 'OTHER'))");
        DB::statement("ALTER TABLE customer_requests ADD CONSTRAINT chk_customer_requests_status CHECK (status IN ('NEW', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_requests');
    }
};

