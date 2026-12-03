<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * The column set mirrors the ClickHouse dictionary "sa_ssp_account".
     */
    public function up(): void
    {
        Schema::create('ssp_companies', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->foreignId('account_manager_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('manager_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('potential')->nullable();
            $table->string('status');
            $table->string('country', 3)->nullable();
            $table->dateTime('integration_date')->nullable();
            $table->dateTime('date_lost')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ssp_companies');
    }
};
