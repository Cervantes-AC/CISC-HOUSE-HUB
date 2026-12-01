<?php

namespace Tests\Feature\Api\Reports;

use App\Models\Attendance;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Administrator analytics and the AI report summary (course requirements T1-T6). */
class AnalyticsAndAiSummaryTest extends TestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.ollama.enabled' => true, 'services.ollama.url' => 'http://ollama.test']);

        $this->admin = User::factory()->admin()->create();
        $java = House::factory()->create(['name' => 'Alpha']);
        House::factory()->create(['name' => 'Zeta']);
        $student = Student::factory()->create();
        HouseAssignment::create([
            'student_id' => $student->id, 'house_id' => $java->id, 'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(40), 'ended_at' => null,
        ]);
        $event = Event::factory()->create(['status' => 'completed', 'created_by' => $this->admin->id, 'starts_at' => now()->subDays(3), 'ends_at' => now()->subDays(3)->addHours(2)]);
        $event->houses()->sync([$java->id]);
        Attendance::create([
            'event_id' => $event->id, 'student_id' => $student->id, 'house_id' => $java->id, 'method' => 'manual',
            'recorded_by' => $this->admin->id, 'manual_reason' => 'fixture', 'checked_in_at' => now()->subDays(3),
        ]);
    }

    public function test_only_administrators_get_analytics_and_summaries(): void
    {
        $this->getJson('/api/v1/analytics')->assertUnauthorized();

        foreach ([User::factory()->houseOfficer()->create(), User::factory()->faculty()->create(), User::factory()->student()->create()] as $user) {
            Sanctum::actingAs($user);
            $this->getJson('/api/v1/analytics')->assertForbidden();
            $this->postJson('/api/v1/reports/summary', ['kind' => 'attendance'])->assertForbidden();
        }
    }

    public function test_analytics_compares_houses_and_counts_from_source_records(): void
    {
        Sanctum::actingAs($this->admin);

        $data = $this->getJson('/api/v1/analytics?days=30')->assertOk()->json('data');

        $this->assertSame(1, $data['totals']['check_ins']);
        $this->assertSame(1, $data['totals']['members']);
        $this->assertSame(['Alpha', 'Zeta'], array_column($data['houses'], 'name'));
        $this->assertSame(100.0, (float) $data['houses'][0]['participation_pct']);
        $this->assertSame(1, $data['top_events'][0]['check_ins']);
        $this->assertNotEmpty($data['weekly_check_ins']);
    }

    public function test_the_window_is_bounded(): void
    {
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/v1/analytics?days=3')->assertStatus(400);
        $this->getJson('/api/v1/analytics?days=9999')->assertStatus(400);
    }

    public function test_a_summary_is_written_by_the_model_and_logged(): void
    {
        Http::fake(['ollama.test/api/chat' => Http::response(['message' => ['content' => "- Alpha led.\nSuggestion: keep going."]])]);
        Sanctum::actingAs($this->admin);

        $r = $this->postJson('/api/v1/reports/summary', ['kind' => 'analytics', 'days' => 30])->assertOk()->json('data');

        $this->assertTrue($r['ai_available']);
        $this->assertTrue($r['machine_generated']);
        $this->assertStringContainsString('Alpha led', $r['summary']);
        $this->assertNotEmpty($r['insights']);
        $this->assertSame(1, $r['facts']['totals']['check_ins']);

        $row = DB::table('ai_generations')->first();
        $this->assertSame('ok', $row->status);
        $this->assertSame($this->admin->id, (int) $row->user_id);
        $this->assertSame(64, strlen($row->input_hash));
        Http::assertSent(fn ($request) => str_contains($request->body(), '"stream":false') && str_contains($request->body(), 'Alpha'));
    }

    public function test_when_the_model_fails_the_findings_still_come_from_the_data(): void
    {
        Http::fake(['ollama.test/*' => Http::response('down', 500)]);
        Sanctum::actingAs($this->admin);

        $r = $this->postJson('/api/v1/reports/summary', ['kind' => 'attendance'])->assertOk()->json('data');

        $this->assertFalse($r['ai_available']);
        $this->assertNull($r['summary']);
        $this->assertStringContainsString('not available', $r['notice']);
        $this->assertStringContainsString('1 check-ins', $r['insights'][0]);
        $this->assertSame('fallback', DB::table('ai_generations')->value('status'));
    }

    public function test_the_switch_turns_the_model_off_without_calling_it(): void
    {
        config(['services.ollama.enabled' => false]);
        Http::fake();
        Sanctum::actingAs($this->admin);

        $r = $this->postJson('/api/v1/reports/summary', ['kind' => 'membership'])->assertOk()->json('data');

        $this->assertFalse($r['ai_available']);
        Http::assertNothingSent();
    }

    public function test_the_kind_must_be_known(): void
    {
        Sanctum::actingAs($this->admin);

        $this->postJson('/api/v1/reports/summary', ['kind' => 'salaries'])->assertStatus(400);
        $this->postJson('/api/v1/reports/summary', [])->assertStatus(400);
    }
}
