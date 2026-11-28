<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->boolean('registration_requires_approval')->default(false);
            $table->json('registration_questions')->nullable();
        });

        Schema::table('registrations', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->change();
            $table->string('name')->nullable();
            $table->string('email')->nullable();
            $table->json('answers')->nullable();
            $table->string('management_token_hash', 64)->nullable()->unique();
            $table->timestamp('registered_at')->nullable()->index();
            $table->json('history')->nullable();
            $table->index(['event_id', 'email']);
            $table->index(['event_id', 'status', 'registered_at']);
        });

        DB::table('registrations')
            ->orderBy('id')
            ->chunkById(100, function (Collection $registrations): void {
                foreach ($registrations as $registration) {
                    $user = DB::table('users')
                        ->where('id', $registration->user_id)
                        ->first(['name', 'email']);

                    if ($user === null) {
                        continue;
                    }

                    DB::table('registrations')
                        ->where('id', $registration->id)
                        ->update([
                            'name' => $user->name,
                            'email' => Str::lower($user->email),
                            'registered_at' => $registration->created_at,
                            'history' => json_encode([[
                                'status' => $registration->status,
                                'changed_at' => $registration->created_at,
                                'note' => 'Registration recorded.',
                            ]], JSON_THROW_ON_ERROR),
                        ]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('registrations', function (Blueprint $table) {
            $table->dropUnique(['management_token_hash']);
            $table->dropIndex(['event_id', 'email']);
            $table->dropIndex(['event_id', 'status', 'registered_at']);
            $table->dropIndex(['registered_at']);
            $table->dropColumn([
                'name',
                'email',
                'answers',
                'management_token_hash',
                'registered_at',
                'history',
            ]);
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn([
                'registration_requires_approval',
                'registration_questions',
            ]);
        });
    }
};
