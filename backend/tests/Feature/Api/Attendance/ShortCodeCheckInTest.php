<?php

namespace Tests\Feature\Api\Attendance;

use App\Enums\AttemptResult;
use App\Enums\RejectReason;
use App\Enums\UserRole;
use App\Models\Attendance;
use App\Models\AttendanceAttempt;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use App\Services\QrTokenService;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The six-digit short code is the typed fallback for a student whose camera
 * is unusable. It must follow exactly the same rules as the QR token: rotating
 * windows, one window of skew, expired vs invalid, geofence, and single check-in.
 */
class ShortCodeCheckInTest extends TestCase
{
    private QrTokenService $qr;

    private House $java;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->qr = app(QrTokenService::class);
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
    }

    private function openEvent(): Event
    {
        $event = Event::factory()->ongoingWithGeofence()->create();
        $event->houses()->sync([$this->java->id]);

        return $event;
    }

    private function student(): User
    {
        $user = User::factory()->create(['role' => UserRole::Student]);
        $student = Student::factory()->create(['user_id' => $user->id]);
        HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $this->java->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(2),
            'ended_at' => null,
        ]);

        return $user;
    }

    private function currentWindow(Event $event): int
    {
        return $this->qr->windowFor(now()->getTimestamp(), $event->qr_rotation_secs);
    }

    private function payload(Event $event, string $token): array
    {
        return [
            'event_id' => $event->id,
            'token' => $token,
            'latitude' => 10.3157,
            'longitude' => 123.8854,
            'gps_accuracy' => 10,
        ];
    }

    public function test_qr_token_endpoint_includes_a_six_digit_short_code(): void
    {
        $event = $this->openEvent();

        Sanctum::actingAs($this->admin);
        $response = $this->getJson("/api/v1/events/{$event->id}/qr-token")->assertOk();

        $shortCode = $response->json('data.short_code');
        $this->assertMatchesRegularExpression('/^\d{6}$/', $shortCode);
        $this->assertSame($this->qr->shortCodeFor($event, $response->json('data.window')), $shortCode);
        $this->assertArrayNotHasKey('qr_secret', $response->json('data'));
    }

    public function test_student_checks_in_with_the_short_code(): void
    {
        $event = $this->openEvent();
        $user = $this->student();
        $code = $this->qr->shortCodeFor($event, $this->currentWindow($event));

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $code))
            ->assertCreated()
            ->assertJsonPath('data.method', 'qr_geofence');

        $this->assertSame(1, Attendance::where('event_id', $event->id)->count());
        $this->assertSame(
            AttemptResult::Accepted,
            AttendanceAttempt::firstWhere('event_id', $event->id)->result,
        );
    }

    public function test_previous_window_short_code_is_still_accepted(): void
    {
        $event = $this->openEvent();
        $user = $this->student();
        $code = $this->qr->shortCodeFor($event, $this->currentWindow($event) - 1);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $code))->assertCreated();
    }

    public function test_old_short_code_is_rejected_as_expired(): void
    {
        $event = $this->openEvent();
        $user = $this->student();
        $code = $this->qr->shortCodeFor($event, $this->currentWindow($event) - 4);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $code))->assertStatus(422);

        $this->assertSame(0, Attendance::count());
        $this->assertSame(
            RejectReason::ExpiredQr,
            AttendanceAttempt::firstWhere('event_id', $event->id)->reject_reason,
        );
    }

    public function test_wrong_short_code_is_rejected_as_invalid_and_traced(): void
    {
        $event = $this->openEvent();
        $user = $this->student();
        $current = $this->currentWindow($event);

        // A code that matches none of the windows the service looks at.
        $taken = array_map(fn (int $back) => $this->qr->shortCodeFor($event, $current - $back), range(0, 5));
        $wrong = collect(['123456', '654321', '000001'])->first(fn (string $c) => ! in_array($c, $taken, true));

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $wrong))->assertStatus(422);

        $this->assertSame(0, Attendance::count());
        $this->assertSame(
            RejectReason::InvalidQr,
            AttendanceAttempt::firstWhere('event_id', $event->id)->reject_reason,
        );
    }

    public function test_second_check_in_with_the_short_code_is_a_duplicate(): void
    {
        $event = $this->openEvent();
        $user = $this->student();
        $code = $this->qr->shortCodeFor($event, $this->currentWindow($event));

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $code))->assertCreated();
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $code))->assertStatus(409);

        $this->assertSame(1, Attendance::count());
    }

    public function test_values_shorter_than_six_characters_fail_validation(): void
    {
        $event = $this->openEvent();
        $user = $this->student();

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, '12345'))
            ->assertStatus(400)
            ->assertJsonValidationErrors(['token']);
    }
}
