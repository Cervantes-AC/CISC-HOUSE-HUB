<?php

use App\Http\Controllers\Api\V1\AnnouncementController;
use App\Http\Controllers\Api\V1\AttendanceController;
use App\Http\Controllers\Api\V1\AuditLogController;
use App\Http\Controllers\Api\V1\AuthController;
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
    Route::post('token', [AuthController::class, 'issueToken'])          
        ->middleware('throttle:login');
    Route::delete('token', [AuthController::class, 'revokeToken'])    
        ->middleware(['auth:sanctum', 'active', 'mobile.access']);
    Route::post('register', [AuthController::class, 'register'])
        ->middleware('throttle:register');
    Route::post('forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('throttle:password-reset');
    Route::post('reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('throttle:password-reset');
    Route::post('logout', [AuthController::class, 'logout'])
        ->middleware(['auth:sanctum', 'active','mobile.access']);                       
    Route::get('me', [AuthController::class, 'me'])
        ->middleware(['auth:sanctum', 'active','mobile.access']);                       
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
