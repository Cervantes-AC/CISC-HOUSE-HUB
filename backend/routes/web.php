<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// The API answers unauthenticated requests with JSON (bootstrap/app.php), but
// Laravel's auth middleware still resolves the "login" route name while it
// builds a redirect target. Without this route that lookup throws
// RouteNotFoundException and the client sees a 500 instead of a 401.
Route::get('/login', function () {
    return redirect()->away(rtrim((string) config('app.frontend_url'), '/').'/login');
})->name('login');
