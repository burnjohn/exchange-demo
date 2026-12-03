<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Anomaly insights: a person acknowledged the anomaly of a company on a day for a metric, with a note.
     * One per company, day and metric.
     */
    public function up(): void
    {
        Schema::create('anomaly_acknowledgements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->date('day');
            $table->string('metric', 32);
            $table->string('note', 500);
            $table->string('acknowledged_by');
            $table->dateTime('acknowledged_at');
            $table->timestamps();
            $table->unique(['company_id', 'day', 'metric']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('anomaly_acknowledgements');
    }
};
