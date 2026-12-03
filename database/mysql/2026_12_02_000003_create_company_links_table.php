<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A confirmed link: this supply account and this demand account are one company. Stored explicitly with
     * who confirmed it and when; name matching only suggests links. An account is in at most one link.
     */
    public function up(): void
    {
        Schema::create('company_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('supply_account_id')->unique()->constrained('ssp_companies')->cascadeOnDelete();
            $table->foreignId('demand_account_id')->unique()->constrained('dsp_companies')->cascadeOnDelete();
            $table->string('linked_by');
            $table->dateTime('linked_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('company_links');
    }
};
