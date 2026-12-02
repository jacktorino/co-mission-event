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
        Schema::table('certificate_designs', function (Blueprint $table) {
            $table->string('design_name')->default('Certificate of Attendance');
            $table->string('orientation')->default('landscape');
            $table->json('design_configuration')->nullable();
            $table->string('status')->default('draft')->index();
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('certificate_designs', function (Blueprint $table) {
            $table->dropForeign(['created_by']);
            $table->dropIndex(['status']);
            $table->dropColumn([
                'design_name',
                'orientation',
                'design_configuration',
                'status',
                'created_by',
            ]);
        });
    }
};
