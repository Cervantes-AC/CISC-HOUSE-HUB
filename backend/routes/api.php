<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DesktopAuthController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\HouseAssignmentController;
use App\Http\Controllers\Api\V1\HouseController;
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

// Public authentication endpoints. Login is rate-limited (security §1).
Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])
        ->middleware('throttle:login');
    Route::post('logout', [AuthController::class, 'logout'])
        ->middleware('auth');
    Route::get('me', [AuthController::class, 'me'])
        ->middleware('auth');
});

Route::prefix('desktop/auth')->group(function () {
    Route::post('login', [DesktopAuthController::class, 'login'])
        ->middleware('throttle:login');

    Route::middleware(['auth:sanctum', 'desktop.token'])->group(function () {
        Route::get('me', [DesktopAuthController::class, 'me']);
        Route::post('logout', [DesktopAuthController::class, 'logout']);
    });
});

Route::middleware('auth')->group(function () {
    Route::get('users', [UserController::class, 'index']);

    // Module 1: students (reads policy-scoped, writes admin-only, soft delete).
    Route::resource('students', StudentController::class)
        ->only(['index', 'show', 'store', 'update', 'destroy']);

    // Module 2: houses (roster readable by all, writes admin-only).
    Route::resource('houses', HouseController::class)
        ->only(['index', 'show', 'store', 'update', 'destroy']);

    // Module 4: assignments/transfers are created via a transactional service;
    // history is read but never edited or deleted.
    Route::post('house-assignments', [HouseAssignmentController::class, 'store']);
    Route::get('house-assignments/{houseAssignment}', [HouseAssignmentController::class, 'show']);
    Route::get('students/{student}/house-assignments', [HouseAssignmentController::class, 'index']);
});
