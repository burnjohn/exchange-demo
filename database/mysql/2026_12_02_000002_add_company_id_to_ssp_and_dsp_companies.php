<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The supply account (ssp_companies) and the demand account (dsp_companies) point to their company by id.
     * Nullable: a legacy account without a company keeps working, the seed and LinkCompanyAccounts fill it.
     */
    public function up(): void
    {
        foreach (['ssp_companies', 'dsp_companies'] as $accounts) {
            Schema::table($accounts, function (Blueprint $table) {
                $table->foreignId('company_id')->nullable()->after('id')->constrained('companies')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        foreach (['ssp_companies', 'dsp_companies'] as $accounts) {
            Schema::table($accounts, function (Blueprint $table) {
                $table->dropConstrainedForeignId('company_id');
            });
        }
    }
};
