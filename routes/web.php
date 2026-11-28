
<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\OrganizationAnalyticsController;
use App\Http\Controllers\OrganizationController;
use App\Http\Controllers\OrganizationDepartmentController;
use App\Http\Controllers\OrganizationSetupController;
use App\Http\Controllers\OrganizationStaffController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified', 'organization.setup'])->group(function () {
    // Organizer Home – category selection screen
    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->name('dashboard');

    // Organizer's created events
    Route::get('/my-events', [DashboardController::class, 'myEvents'])
        ->middleware('organization.permission:view_events')
        ->name('my-events');

    // Draft and published event creation
    Route::post('/events', [EventController::class, 'store'])
        ->middleware('organization.permission:manage_events')
        ->name('events.store');

    Route::prefix('organization')->name('organization.')->group(function () {
        Route::get('/', [OrganizationController::class, 'index'])
            ->name('index');
        Route::patch('/', [OrganizationController::class, 'update'])
            ->middleware('organization.permission:manage_profile')
            ->name('update');

        Route::get('/staff', [OrganizationStaffController::class, 'index'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.index');
        Route::post('/staff/invitations', [OrganizationStaffController::class, 'invite'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.invite');
        Route::patch('/staff/{member}', [OrganizationStaffController::class, 'updateMember'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.update');
        Route::delete('/staff/{member}', [OrganizationStaffController::class, 'removeMember'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.remove');
        Route::delete('/invitations/{invitation}', [OrganizationStaffController::class, 'revokeInvitation'])
            ->middleware('organization.permission:manage_staff')
            ->name('invitations.revoke');

        Route::get('/departments', [OrganizationDepartmentController::class, 'index'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.index');
        Route::post('/departments', [OrganizationDepartmentController::class, 'store'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.store');
        Route::patch('/departments/{department}', [OrganizationDepartmentController::class, 'update'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.update');
        Route::delete('/departments/{department}', [OrganizationDepartmentController::class, 'destroy'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.destroy');

        Route::get('/analytics', [OrganizationAnalyticsController::class, 'index'])
            ->middleware('organization.permission:view_analytics')
            ->name('analytics');
    });
});

Route::middleware(['auth', 'verified', 'organization.setup'])->group(function () {
    Route::get('/organization/setup', [OrganizationSetupController::class, 'show'])
        ->name('organization.setup.show');
    Route::post('/organization/setup', [OrganizationSetupController::class, 'store'])
        ->name('organization.setup.store');

    Route::get('/organization/invitations/{token}', [OrganizationStaffController::class, 'showInvitation'])
        ->name('organization.invitations.show');
    Route::post('/organization/invitations/{token}', [OrganizationStaffController::class, 'acceptInvitation'])
        ->name('organization.invitations.accept');
});

require __DIR__.'/settings.php';
