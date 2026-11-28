
<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EventController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    // Organizer Home – category selection screen
    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->name('dashboard');

    // Organizer's created events
    Route::get('/my-events', [DashboardController::class, 'myEvents'])
        ->name('my-events');

    // Draft and published event creation
    Route::post('/events', [EventController::class, 'store'])
        ->name('events.store');
});

require __DIR__.'/settings.php';
