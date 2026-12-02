<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * An endpoint (ssp_settings / dsp_settings) points to its account by id, not by the account name.
     * Existing rows get the id from the old name match; then the name column goes, so a renamed label cannot
     * detach an endpoint from its account.
     */
    public function up(): void
    {
        foreach (['ssp_settings' => 'ssp_companies', 'dsp_settings' => 'dsp_companies'] as $settings => $accounts) {
            Schema::table($settings, function (Blueprint $table) {
                $table->unsignedBigInteger('account_id')->nullable()->after('id')->index();
            });

            DB::statement("UPDATE {$settings} s JOIN {$accounts} a ON a.name = s.company_name SET s.account_id = a.id");

            Schema::table($settings, function (Blueprint $table) {
                $table->dropIndex(['company_name']);
                $table->dropColumn('company_name');
            });
        }
    }

    public function down(): void
    {
        foreach (['ssp_settings' => 'ssp_companies', 'dsp_settings' => 'dsp_companies'] as $settings => $accounts) {
            Schema::table($settings, function (Blueprint $table) {
                $table->string('company_name')->default('')->index();
            });

            DB::statement("UPDATE {$settings} s JOIN {$accounts} a ON a.id = s.account_id SET s.company_name = a.name");

            Schema::table($settings, function (Blueprint $table) {
                $table->dropIndex(['account_id']);
                $table->dropColumn('account_id');
            });
        }
    }
};
