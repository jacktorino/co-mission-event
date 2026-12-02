<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('certificate_designs', function (Blueprint $table): void {
            $table->string('eligibility_mode')->default('checked_in')->after('enabled')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('certificate_designs', function (Blueprint $table): void {
            $table->dropIndex(['eligibility_mode']);
            $table->dropColumn('eligibility_mode');
        });
    }
};
