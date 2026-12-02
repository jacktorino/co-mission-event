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
        Schema::table('certificates', function (Blueprint $table) {
            $table->foreignId('design_id')
                ->nullable()
                ->constrained('certificate_designs')
                ->nullOnDelete();
            $table->foreignId('design_version_id')
                ->nullable()
                ->constrained('certificate_design_versions')
                ->restrictOnDelete();
            $table->string('verification_token', 64)->nullable()->unique();
            $table->string('status')->default('issued')->index();
            $table->foreignId('issued_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->index(['event_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('certificates', function (Blueprint $table) {
            $table->dropForeign(['design_id']);
            $table->dropForeign(['design_version_id']);
            $table->dropForeign(['issued_by']);
            $table->dropUnique(['verification_token']);
            $table->dropIndex(['status']);
            $table->dropIndex(['event_id', 'status']);
            $table->dropColumn([
                'design_id',
                'design_version_id',
                'verification_token',
                'status',
                'issued_by',
            ]);
        });
    }
};
