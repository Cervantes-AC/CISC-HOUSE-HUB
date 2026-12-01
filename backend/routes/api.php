<?php

use App\Http\Controllers\Api\V1\AnalyticsController;
use App\Http\Controllers\Api\V1\AnnouncementController;
use App\Http\Controllers\Api\V1\AttendanceController;
use App\Http\Controllers\Api\V1\AuditLogController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DesktopAuthController;
use App\Http\Controllers\Api\V1\EventController;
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
| under /api/v1/*. The web app uses session authentication; the mobile app
| (students and house officers, read-only) and the desktop app (admins) use
| Bearer tokens: see mobile.access and desktop.token / desktop.permission.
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
        ->middleware(['auth:sanctum', 'active', 'mobile.access']);
    Route::get('me', [AuthController::class, 'me'])
        ->middleware(['auth:sanctum', 'active', 'mobile.access']);
    Route::patch('profile', [AuthController::class, 'updateProfile'])
        ->middleware(['auth:sanctum', 'active', 'mobile.access']);
    Route::post('change-password', [AuthController::class, 'changePassword'])
        ->middleware(['auth:sanctum', 'active', 'mobile.access', 'throttle:password-change']);
});

// Desktop app sign-in (admins only). Tokens carry the 'desktop-admin' ability.
Route::prefix('desktop/auth')->group(function () {
    Route::post('login', [DesktopAuthController::class, 'login'])
        ->middleware('throttle:login');

    Route::middleware(['auth:sanctum', 'desktop.token'])->group(function () {
        Route::get('me', [DesktopAuthController::class, 'me']);
        Route::post('logout', [DesktopAuthController::class, 'logout']);
    });
});

Route::middleware(['auth:sanctum', 'active', 'mobile.access'])->group(function () {
    // Admin directory; activation/role changes are audited (Module 7). Sensitive
    // lifecycle mutations carry the user-admin rate limiter (D-20).
    Route::get('users', [UserController::class, 'index'])
        ->middleware('desktop.permission:users.view');
    Route::get('users/{user}', [UserController::class, 'show'])
        ->middleware('desktop.permission:users.view');
    Route::patch('users/{user}', [UserController::class, 'update'])
        ->middleware('desktop.permission:users.manage');
    Route::post('users', [UserController::class, 'store'])
        ->middleware(['desktop.permission:users.manage', 'throttle:user-admin']);
    Route::post('users/{user}/approve', [UserController::class, 'approve'])
        ->middleware(['desktop.permission:users.manage', 'throttle:user-admin']);
    Route::post('users/{user}/reject', [UserController::class, 'reject'])
        ->middleware(['desktop.permission:users.manage', 'throttle:user-admin']);
    // Reversible access withdrawal (D-05): suspend keeps identity, role and
    // history; reactivate is the only way back in, admin-only.
    Route::post('users/{user}/suspend', [UserController::class, 'suspend'])
        ->middleware(['desktop.permission:users.manage', 'throttle:user-admin']);
    Route::post('users/{user}/reactivate', [UserController::class, 'reactivate'])
        ->middleware(['desktop.permission:users.manage', 'throttle:user-admin']);
    Route::post('users/{user}/send-password-reset', [UserController::class, 'sendPasswordReset'])
        ->middleware(['desktop.permission:users.manage', 'throttle:user-admin']);
    Route::post('users/{user}/link-student-record', [UserController::class, 'linkStudentRecord'])
        ->middleware(['desktop.permission:users.manage', 'throttle:user-admin']);

    // Module 1: students (reads policy-scoped, writes admin-only, soft delete).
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

    // Module 2: houses (roster readable by all, writes admin-only).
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

    // Module 4: assignments/transfers are created via a transactional service;
    // history is read but never edited or deleted.
    Route::post('house-assignments', [HouseAssignmentController::class, 'store'])
        ->middleware('desktop.permission:assignments.create');
    Route::get('house-assignments/{houseAssignment}', [HouseAssignmentController::class, 'show'])
        ->middleware('desktop.permission:assignments.view');
    Route::get('students/{student}/house-assignments', [HouseAssignmentController::class, 'index'])
        ->middleware('desktop.permission:assignments.view');

    // Module 3: events (reads for all roles, drafts admin/creator-only;
    // lifecycle transitions and the rotating QR display are staff-only).
    Route::resource('events', EventController::class)
        ->only(['index', 'show'])
        ->middleware('desktop.permission:events.view');
    Route::resource('events', EventController::class)
        ->only(['store', 'update', 'destroy'])
        ->middleware('desktop.permission:events.manage');
    Route::patch('events/{event}/status', [EventController::class, 'status'])
        ->middleware('desktop.permission:events.manage');
    Route::get('events/{event}/qr-token', [EventController::class, 'qrToken'])
        ->middleware('desktop.permission:events.manage');

    // Module 4: attendance (role-scoped reads; manual records and QR
    // check-ins are transactional + audited; corrections keep their trail).
    Route::get('events/{event}/attendance', [AttendanceController::class, 'index'])
        ->middleware('desktop.permission:attendance.view');
    Route::get('events/{event}/attendance/summary', [AttendanceController::class, 'summary'])
        ->middleware('desktop.permission:attendance.view');
    Route::post('events/{event}/attendance', [AttendanceController::class, 'store'])
        ->middleware('desktop.permission:attendance.manage');
    Route::post('attendance/verify', [AttendanceController::class, 'verify'])
        ->middleware(['desktop.permission:attendance.manage', 'throttle:check-in']);
    // A student's own attendance across events (any signed-in student; others get 403).
    Route::get('attendance/mine', [AttendanceController::class, 'mine']);
    Route::delete('attendance/{attendance}', [AttendanceController::class, 'destroy'])
        ->middleware('desktop.permission:attendance.manage');

    // Module 5: points and rankings (backend.md §4.5). Rules are admin-maintained;
    // awards/voids are the only ledger writes — transactional + audited, never
    // edited or deleted (constraints.md §4.6). Rankings read the derived view.
    Route::get('point-rules', [PointRuleController::class, 'index'])
        ->middleware('desktop.permission:points.view');
    Route::post('point-rules', [PointRuleController::class, 'store'])
        ->middleware('desktop.permission:points.manage');
    Route::patch('point-rules/{pointRule}', [PointRuleController::class, 'update'])
        ->middleware('desktop.permission:points.manage');

    Route::get('point-awards', [PointAwardController::class, 'index'])
        ->middleware('desktop.permission:points.view');
    Route::post('point-awards', [PointAwardController::class, 'store'])
        ->middleware('desktop.permission:points.manage');
    Route::post('point-awards/{pointAward}/void', [PointAwardController::class, 'void'])
        ->middleware('desktop.permission:points.manage');
    Route::get('houses/{house}/points', [PointAwardController::class, 'housePoints'])
        ->middleware('desktop.permission:points.view');

    Route::get('rankings', [RankingController::class, 'index'])
        ->middleware('desktop.permission:points.view');

    // Module 9: announcements and notifications (backend.md §4.9). Feed is
    // audience-filtered; publish/archive are explicit audited transitions;
    // the inbox is hard-scoped to the caller ("only own notifications").
    Route::resource('announcements', AnnouncementController::class)
        ->only(['index', 'show'])
        ->middleware('desktop.permission:announcements.view');
    Route::resource('announcements', AnnouncementController::class)
        ->only(['store', 'update'])
        ->middleware('desktop.permission:announcements.manage');
    Route::post('announcements/{announcement}/publish', [AnnouncementController::class, 'publish'])
        ->middleware('desktop.permission:announcements.manage');
    Route::post('announcements/{announcement}/archive', [AnnouncementController::class, 'archive'])
        ->middleware('desktop.permission:announcements.manage');

    Route::get('notifications', [NotificationController::class, 'index']);
    Route::post('notifications/mark-all-read', [NotificationController::class, 'markAllRead']);
    Route::get('notifications/{notification}', [NotificationController::class, 'show']);
    Route::patch('notifications/{notification}', [NotificationController::class, 'markRead']);

    // Module 8: reports (backend.md §4.6 — bounded aggregates, officers
    // scoped to their own house) and the admin-only audit trail read.
    Route::get('reports/membership', [ReportController::class, 'membership'])
        ->middleware('desktop.permission:reports.view');
    Route::get('reports/attendance', [ReportController::class, 'attendance'])
        ->middleware('desktop.permission:reports.view');
    // Administrators only (checked in the controller): analytics and AI summaries.
    Route::get('analytics', [AnalyticsController::class, 'overview'])
        ->middleware('desktop.permission:reports.view');
    Route::post('reports/summary', [AnalyticsController::class, 'summary'])
        ->middleware(['desktop.permission:reports.view', 'throttle:ai-summary']);
    Route::get('audit-logs', [AuditLogController::class, 'index'])
        ->middleware('desktop.permission:audit_logs.view');
    Route::get('audit-logs/{auditLog}', [AuditLogController::class, 'show'])
        ->middleware('desktop.permission:audit_logs.view');
});
