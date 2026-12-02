<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('certificates', function (Blueprint $table): void {
            $table->dropForeign(['registration_id']);
        });

        Schema::table('certificates', function (Blueprint $table): void {
            $table->dropUnique(['registration_id']);
        });

        Schema::table('certificates', function (Blueprint $table): void {
            $table->foreignId('active_registration_id')->nullable()->after('registration_id')->constrained('registrations')->nullOnDelete();
            $table->foreignId('reissued_from_id')->nullable()->after('design_version_id')->constrained('certificates')->nullOnDelete();
            $table->timestamp('revoked_at')->nullable()->after('issued_at');
            $table->foreignId('revoked_by')->nullable()->after('revoked_at')->constrained('users')->nullOnDelete();
            $table->string('revocation_reason', 500)->nullable()->after('revoked_by');
            $table->unique('active_registration_id');
        });

        DB::table('certificates')->where('status', 'issued')->whereNull('active_registration_id')
            ->update(['active_registration_id' => DB::raw('registration_id')]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('certificates', function (Blueprint $table): void {
            $table->dropUnique(['active_registration_id']);
            $table->dropForeign(['active_registration_id']);
            $table->dropForeign(['reissued_from_id']);
            $table->dropForeign(['revoked_by']);
            $table->unique('registration_id');
            $table->dropColumn(['active_registration_id', 'reissued_from_id', 'revoked_at', 'revoked_by', 'revocation_reason']);
        });
    }
};
