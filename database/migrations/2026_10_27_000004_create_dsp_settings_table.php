<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * DSP endpoints. The column set mirrors the ClickHouse dictionary "sa_dsp";
     * the id is the "dspId" column of ClickHouse statistics.
     */
    public function up(): void
    {
        Schema::create('dsp_settings', function (Blueprint $table) {
            $table->id();
            $table->string('keyname');
            $table->string('company_name')->index();
            $table->string('region');
            $table->unsignedTinyInteger('revenue_share')->default(0);
            $table->boolean('use_vast')->default(false);
            $table->boolean('use_prebid')->default(false);
            $table->text('traffic_quality_settings')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('dsp_settings');
    }
};
