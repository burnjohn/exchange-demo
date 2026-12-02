<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Source of the ClickHouse dictionary "sa_swym_deals" which is used by the "netProfit" metric.
     */
    public function up(): void
    {
        Schema::create('swym_ai_deals', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->unsignedInteger('margin')->default(0);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('swym_ai_deals');
    }
};
