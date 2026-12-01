<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * SSP endpoints. The column set mirrors the ClickHouse dictionary "sa_ssp";
     * the id is the "sspId" column of ClickHouse statistics.
     */
    public function up(): void
    {
        Schema::create('ssp_settings', function (Blueprint $table) {
            $table->id();
            $table->string('statname');
            $table->string('company_name')->index();
            $table->string('region');
            $table->boolean('vast')->default(false);
            $table->boolean('prebid')->default(false);
            $table->boolean('pow')->default(false);
            $table->boolean('nimbus')->default(false);
            $table->boolean('getpublica')->default(false);
            $table->boolean('scanned_by_human')->default(false);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ssp_settings');
    }
};
