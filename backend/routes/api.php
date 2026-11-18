<?php

use App\Http\Controllers\Api\V1\AnnouncementController;
use App\Http\Controllers\Api\V1\AttendanceController;
use App\Http\Controllers\Api\V1\AuditLogController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DesktopAuthController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\HouseAssignmentController;
use App\Http\Controllers\Api\V1\HouseController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\PointAwardController;
use App\Http\Controllers\Api\V1\PointRuleController;
use App\Http\Controllers\Api\V1\PublicController;
use App\Http\Controllers\Api\V1\RankingController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\StudentController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes (v1)
|--------------------------------------------------------------------------
| Loaded with the "api/v1" prefix (see bootstrap/app.php), so paths resolve
| under /api/v1/*. Existing web routes retain session authentication; desktop
| token endpoints use explicit auth:sanctum and desktop-token middleware.
*/

Route::get('health', HealthController::class);

// Public landing-page data: approved scope is house identity and standings
// only (confirmed privacy decision). Nothing here is student-derived.
Route::prefix('public')->group(function () {
    Route::get('houses', [PublicController::class, 'houses']);
    Route::get('rankings', [PublicController::class, 'rankings']);
});

// Public authentication endpoints. Login, registration and password resets are
// rate-limited (security §1, constraints.md §5).
Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])
        ->middleware('throttle:login');
    Route::post('register', [AuthController::class, 'register'])
        ->middleware('throttle:register');
    Route::post('forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('throttle:password-reset');
    Route::post('reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('throttle:password-reset');
    Route::post('logout', [AuthController::class, 'logout'])
        ->middleware(['auth', 'active']);
    Route::get('me', [AuthController::class, 'me'])
        ->middleware(['auth', 'active']);
});

Route::prefix('desktop/auth')->group(function () {
    Route::post('login', [DesktopAuthController::class, 'login'])
        ->middleware('throttle:login');

    Route::middleware(['auth:sanctum', 'desktop.token'])->group(function () {
        Route::get('me', [DesktopAuthController::class, 'me']);
        Route::post('logout', [DesktopAuthController::class, 'logout']);
    });
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('users', [UserController::class, 'index'])
        ->middleware('desktop.permission:users.view');

    Route::get('students', [StudentController::class, 'index'])
        ->name('students.index')
        ->middleware('desktop.permission:students.view');
    Route::post('students', [StudentController::class, 'store'])
        ->name('students.store')
        ->middleware('desktop.permission:students.create');
    Route::get('students/{student}', [StudentController::class, 'show'])
        ->name('students.show')
        ->middleware('desktop.permission:students.view');
    Route::match(['PUT', 'PATCH'], 'students/{student}', [StudentController::class, 'update'])
        ->name('students.update')
        ->middleware('desktop.permission:students.update');
    Route::delete('students/{student}', [StudentController::class, 'destroy'])
        ->name('students.destroy')
        ->middleware('desktop.permission:students.delete');

    Route::get('houses', [HouseController::class, 'index'])
        ->name('houses.index')
        ->middleware('desktop.permission:houses.view');
    Route::post('houses', [HouseController::class, 'store'])
        ->name('houses.store')
        ->middleware('desktop.permission:houses.create');
    Route::get('houses/{house}', [HouseController::class, 'show'])
        ->name('houses.show')
        ->middleware('desktop.permission:houses.view');
    Route::match(['PUT', 'PATCH'], 'houses/{house}', [HouseController::class, 'update'])
        ->name('houses.update')
        ->middleware('desktop.permission:houses.update');
    Route::delete('houses/{house}', [HouseController::class, 'destroy'])
        ->name('houses.destroy')
        ->middleware('desktop.permission:houses.delete');

    Route::post('house-assignments', [HouseAssignmentController::class, 'store'])
        ->middleware('desktop.permission:assignments.create');
    Route::get('house-assignments/{houseAssignment}', [HouseAssignmentController::class, 'show'])
        ->middleware('desktop.permission:assignments.view');
    Route::get('students/{student}/house-assignments', [HouseAssignmentController::class, 'index'])
        ->middleware('desktop.permission:assignments.view');
});
