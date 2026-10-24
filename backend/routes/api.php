<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes (v1)
|--------------------------------------------------------------------------
| Loaded with the "api/v1" prefix (see bootstrap/app.php), so paths resolve
| under /api/v1/*. The "auth" middleware uses the Sanctum guard, which falls
| back to the session for stateful (SPA) requests.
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

Route::get('users', [UserController::class, 'index'])->middleware('auth');
