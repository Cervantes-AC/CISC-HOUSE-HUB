<?php

namespace App\Services;

use App\Models\AiGeneration;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * AI summaries for administrator reports (course requirements T1-T6).
 *
 * The client never sends data to the model. The server rebuilds the figures
 * from the database, sends only those figures to a model running in our own
 * Ollama container, and returns the text beside the figures it was based on.
 * If the model is off, slow or answers nothing, the response still carries
 * rule-based insights computed straight from the same figures, and says so.
 */
class ReportSummaryService
{
    public function __construct(
        private readonly ReportService $reports,
        private readonly AnalyticsService $analytics,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function facts(string $kind, Carbon $from, Carbon $to): array
    {
        if ($kind === 'analytics') {
            $o = $this->analytics->overview($from, $to);
            unset($o['range']);

            return $o;
        }

        if ($kind === 'attendance') {
            $a = $this->reports->attendance($from, $to, null, null, null);

            return [
                'summary' => $a['summary'],
                'per_house' => $a['per_house'],
                'events' => array_map(fn ($e) => [
                    'title' => $e['title'],
                    'records' => $e['records'],
                    'houses' => array_map(fn ($h) => [
                        'name' => $h['name'],
                        'present' => $h['present'],
                        'rate_pct' => $h['attendance_rate_pct'],
                    ], $e['houses']),
                ], array_slice($a['events'], 0, 10)),
            ];
        }

        $m = $this->reports->membership(null, null, null, 1);

        return ['houses' => $m['houses'], 'by_course_year' => $m['by_course_year']];
    }

    /**
     * Plain findings computed from the figures alone. Always available.
     *
     * @param  array<string, mixed>  $facts
     * @return list<string>
     */
    public function insights(string $kind, array $facts): array
    {
        $out = [];

        if ($kind === 'membership') {
            $houses = $facts['houses'];
            if ($houses === []) {
                return ['No active members are assigned to a house.'];
            }
            usort($houses, fn ($a, $b) => $b['members'] <=> $a['members']);
            $total = array_sum(array_column($houses, 'members'));
            $out[] = "There are {$total} active members across ".count($houses).' houses.';
            $out[] = "{$houses[0]['name']} is the largest with {$houses[0]['members']} members; ".end($houses)['name'].' is the smallest with '.end($houses)['members'].'.';
            if ($facts['by_course_year'] !== []) {
                $top = collect($facts['by_course_year'])->sortByDesc('members')->first();
                $out[] = "The biggest group is {$top['course']} year {$top['year_level']} with {$top['members']} members.";
            }

            return $out;
        }

        if ($kind === 'attendance') {
            $s = $facts['summary'];
            if ($s['records'] === 0) {
                return ['No check-ins were recorded in this period.'];
            }
            $out[] = "{$s['records']} check-ins were recorded across {$s['events']} events.";
            $houses = $facts['per_house'];
            usort($houses, fn ($a, $b) => $b['records'] <=> $a['records']);
            if ($houses !== []) {
                $out[] = "{$houses[0]['name']} had the most check-ins ({$houses[0]['records']}); ".end($houses)['name'].' had the fewest ('.end($houses)['records'].').';
            }
            $rates = [];
            foreach ($facts['events'] as $e) {
                foreach ($e['houses'] as $h) {
                    if ($h['rate_pct'] !== null) {
                        $rates[] = ['title' => $e['title'], 'house' => $h['name'], 'rate' => $h['rate_pct']];
                    }
                }
            }
            if ($rates !== []) {
                usort($rates, fn ($a, $b) => $a['rate'] <=> $b['rate']);
                $low = $rates[0];
                $out[] = "The lowest turnout was {$low['house']} at \"{$low['title']}\" ({$low['rate']}% of its members).";
            }

            return $out;
        }

        // analytics
        $t = $facts['totals'];
        $out[] = "{$t['check_ins']} check-ins and {$t['points']} points were recorded across {$t['events']} events.";
        $houses = $facts['houses'];
        $withRate = array_values(array_filter($houses, fn ($h) => $h['participation_pct'] !== null));
        if ($withRate !== []) {
            usort($withRate, fn ($a, $b) => $b['participation_pct'] <=> $a['participation_pct']);
            $out[] = "{$withRate[0]['name']} had the highest participation ({$withRate[0]['participation_pct']}% of members checked in at least once); ".end($withRate)['name'].' had the lowest ('.end($withRate)['participation_pct'].'%).';
        }
        if ($houses !== []) {
            usort($houses, fn ($a, $b) => $b['points'] <=> $a['points']);
            $out[] = "{$houses[0]['name']} leads the period on points with {$houses[0]['points']}.";
        }
        if ($t['check_in_attempts'] > 0) {
            $pct = round($t['rejected_attempts'] / $t['check_in_attempts'] * 100, 1);
            $why = $facts['rejections'][0]['reason'] ?? null;
            $out[] = "{$pct}% of self check-in attempts were rejected".($why ? "; the most common reason was {$why}." : '.');
        }

        return $out;
    }

    /**
     * @return array<string, mixed>
     */
    public function generate(User $actor, string $kind, Carbon $from, Carbon $to): array
    {
        $facts = $this->facts($kind, $from, $to);
        $insights = $this->insights($kind, $facts);
        $model = (string) config('services.ollama.model');
        $started = microtime(true);
        $summary = null;
        $error = null;

        if (config('services.ollama.enabled')) {
            try {
                $summary = $this->ask($kind, $facts);
            } catch (Throwable $e) {
                $error = mb_substr($e->getMessage(), 0, 300);
            }
        } else {
            $error = 'AI summaries are turned off on this server.';
        }

        AiGeneration::create([
            'user_id' => $actor->id,
            'kind' => $kind,
            'model' => $model,
            'status' => $summary !== null ? 'ok' : 'fallback',
            'input_hash' => hash('sha256', json_encode($facts)),
            'output' => $summary,
            'error' => $error,
            'duration_ms' => (int) round((microtime(true) - $started) * 1000),
            'created_at' => now(),
        ]);

        return [
            'kind' => $kind,
            'generated_at' => now()->toIso8601String(),
            'machine_generated' => true,
            'ai_available' => $summary !== null,
            'model' => $summary !== null ? $model : null,
            'summary' => $summary,
            'notice' => $summary === null
                ? 'The AI summary is not available right now. The findings below are calculated directly from the data.'
                : 'This summary was written by an AI model from the figures shown. Check it against the data before acting on it.',
            'insights' => $insights,
            'facts' => $facts,
        ];
    }

    /** @param array<string, mixed> $facts */
    private function ask(string $kind, array $facts): string
    {
        $system = 'You write short reports for the administrator of a college house system with three houses. '
            .'Use only the numbers in the data. Never invent a number, a name or a cause. '
            .'Write 3 to 5 bullet points that start with "- ", then one line starting "Suggestion:". '
            .'Be plain and specific. No greeting.';

        $response = Http::timeout((int) config('services.ollama.timeout'))
            ->acceptJson()
            ->post(rtrim((string) config('services.ollama.url'), '/').'/api/chat', [
                'model' => config('services.ollama.model'),
                'stream' => false,
                'options' => ['temperature' => 0.2],
                'messages' => [
                    ['role' => 'system', 'content' => $system],
                    ['role' => 'user', 'content' => "Report type: {$kind}\nData (JSON):\n".json_encode($facts)],
                ],
            ])
            ->throw();

        $text = trim((string) $response->json('message.content'));
        if ($text === '') {
            throw new \RuntimeException('The model returned no text.');
        }

        return mb_substr($text, 0, 2000);
    }
}
