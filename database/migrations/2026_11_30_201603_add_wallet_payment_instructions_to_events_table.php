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
        Schema::table('events', function (Blueprint $table) {
            $table->text('gcash_payment_instructions')->nullable()->after('payment_instructions');
            $table->text('maya_payment_instructions')->nullable()->after('gcash_payment_instructions');
        });

        DB::table('events')
            ->whereNotNull('payment_instructions')
            ->update(['gcash_payment_instructions' => DB::raw('payment_instructions')]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn([
                'gcash_payment_instructions',
                'maya_payment_instructions',
            ]);
        });
    }
};
