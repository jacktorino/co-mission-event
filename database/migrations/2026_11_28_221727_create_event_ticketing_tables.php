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
        Schema::table('events', function (Blueprint $table) {
            $table->text('payment_instructions')->nullable();
            $table->string('payment_qr_path')->nullable();
        });

        Schema::create('ticket_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('category', 24)->default('standard');
            $table->string('description')->nullable();
            $table->unsignedBigInteger('price_cents')->default(0);
            $table->unsignedInteger('quantity_limit')->nullable();
            $table->timestamp('sales_starts_at')->nullable();
            $table->timestamp('sales_ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['event_id', 'name']);
            $table->index(['event_id', 'is_active']);
        });

        Schema::create('ticket_promotions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('code', 32);
            $table->string('discount_type', 16);
            $table->unsignedInteger('discount_value');
            $table->unsignedInteger('usage_limit')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['event_id', 'code']);
        });

        Schema::create('ticket_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('registration_id')->constrained()->cascadeOnDelete();
            $table->foreignId('ticket_type_id')->nullable()->constrained()->nullOnDelete();
            $table->string('order_number', 32)->unique();
            $table->string('ticket_name');
            $table->string('ticket_category', 24);
            $table->unsignedBigInteger('price_cents');
            $table->unsignedBigInteger('discount_cents')->default(0);
            $table->unsignedBigInteger('total_cents');
            $table->char('currency', 3)->default('PHP');
            $table->string('promo_code', 32)->nullable();
            $table->string('status', 24)->index();
            $table->timestamps();
            $table->index(['event_id', 'status', 'created_at']);
        });

        Schema::create('ticket_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_order_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('method', 16);
            $table->string('reference_number', 100)->nullable();
            $table->string('proof_path');
            $table->string('status', 16)->default('pending')->index();
            $table->unsignedBigInteger('amount_cents');
            $table->foreignId('reviewed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('review_note')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('refund_reference', 100)->nullable();
            $table->timestamp('refunded_at')->nullable();
            $table->timestamps();
        });

        Schema::create('ticket_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('ticket_payment_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('kind', 24);
            $table->string('status', 24);
            $table->unsignedBigInteger('amount_cents');
            $table->string('reference', 100)->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
            $table->index(['ticket_order_id', 'id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ticket_transactions');
        Schema::dropIfExists('ticket_payments');
        Schema::dropIfExists('ticket_orders');
        Schema::dropIfExists('ticket_promotions');
        Schema::dropIfExists('ticket_types');

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['payment_instructions', 'payment_qr_path']);
        });
    }
};
