<?php

namespace App\Http\Controllers;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    /**
     * @var list<string>
     */
    private const VALID_STATUSES = ['all', 'active_7d', 'pending'];

    public function __invoke(Request $request): Response
    {
        $localNow = $request->user()->localNow();
        $todayYmd = $localNow->toDateString();
        $sevenDaysAgoYmd = $localNow->subDays(6)->toDateString();
        $fourteenDaysAgoYmd = $localNow->subDays(13)->toDateString();
        $todayStartUtc = $localNow->startOfDay()->utc();
        $sevenDaysStartUtc = $localNow->subDays(6)->startOfDay()->utc();
        $fourteenDaysStartUtc = $localNow->subDays(13)->startOfDay()->utc();

        $rawSearch = $request->input('search');
        $search = is_string($rawSearch) ? mb_substr(trim($rawSearch), 0, 100) : '';

        $rawStatus = $request->input('status');
        $status = is_string($rawStatus) && in_array($rawStatus, self::VALID_STATUSES, true)
            ? $rawStatus
            : 'all';

        $recentUsersQuery = User::query()
            ->select([
                'id',
                'name',
                'email',
                'created_at',
                'onboarded_at',
                'last_activity_date',
                'current_level',
                'current_streak',
            ]);

        if ($status === 'active_7d') {
            $recentUsersQuery
                ->whereNotNull('last_activity_date')
                ->whereDate('last_activity_date', '>=', $sevenDaysAgoYmd)
                ->orderByDesc('last_activity_date')
                ->orderByDesc('id');
        } elseif ($status === 'pending') {
            $recentUsersQuery
                ->whereNull('onboarded_at')
                ->orderByDesc('created_at')
                ->orderByDesc('id');
        } else {
            $recentUsersQuery
                ->orderByDesc('created_at')
                ->orderByDesc('id');
        }

        if ($search !== '') {
            $escaped = addcslashes(mb_strtolower($search), '%_\\');
            $pattern = "%{$escaped}%";

            $recentUsersQuery->where(function ($query) use ($pattern): void {
                $query->whereRaw("LOWER(name) LIKE ? ESCAPE '\\'", [$pattern])
                    ->orWhereRaw("LOWER(email) LIKE ? ESCAPE '\\'", [$pattern]);
            });
        }

        $recentUsers = $recentUsersQuery
            ->limit(25)
            ->get()
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'created_at' => $user->created_at?->toIso8601String(),
                'onboarded' => $user->onboarded_at !== null,
                'last_activity_date' => $user->last_activity_date?->toDateString(),
                'current_level' => (int) $user->current_level,
                'current_streak' => (int) $user->current_streak,
            ])
            ->values()
            ->all();

        return Inertia::render('admin/index', [
            'kpis' => fn (): array => $this->buildKpis(
                $todayYmd,
                $sevenDaysAgoYmd,
                $todayStartUtc,
                $sevenDaysStartUtc,
            ),
            'trend' => fn (): array => $this->buildTrend(
                $localNow,
                $fourteenDaysAgoYmd,
                $fourteenDaysStartUtc,
            ),
            'recentUsers' => $recentUsers,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
        ]);
    }

    /**
     * @return array{
     *     total_users: int,
     *     signups_today: int,
     *     signups_7d: int,
     *     active_today: int,
     *     active_7d: int,
     *     onboarded_count: int,
     *     pending_count: int,
     *     onboarded_rate_pct: int,
     * }
     */
    private function buildKpis(
        string $todayYmd,
        string $sevenDaysAgoYmd,
        CarbonImmutable $todayStartUtc,
        CarbonImmutable $sevenDaysStartUtc,
    ): array {
        $totalUsers = User::count();
        $signupsToday = User::where('created_at', '>=', $todayStartUtc)->count();
        $signups7d = User::where('created_at', '>=', $sevenDaysStartUtc)->count();
        $activeToday = User::whereDate('last_activity_date', $todayYmd)->count();
        $active7d = User::whereNotNull('last_activity_date')
            ->whereDate('last_activity_date', '>=', $sevenDaysAgoYmd)
            ->count();
        $onboardedCount = User::whereNotNull('onboarded_at')->count();

        return [
            'total_users' => $totalUsers,
            'signups_today' => $signupsToday,
            'signups_7d' => $signups7d,
            'active_today' => $activeToday,
            'active_7d' => $active7d,
            'onboarded_count' => $onboardedCount,
            'pending_count' => $totalUsers - $onboardedCount,
            'onboarded_rate_pct' => $totalUsers > 0 ? (int) round(($onboardedCount / $totalUsers) * 100) : 0,
        ];
    }

    /**
     * @return list<array{date: string, signups: int, last_active: int}>
     */
    private function buildTrend(
        CarbonImmutable $localNow,
        string $fourteenDaysAgoYmd,
        CarbonImmutable $fourteenDaysStartUtc,
    ): array {
        $timezone = $localNow->getTimezone();
        $buckets = [];

        for ($daysAgo = 13; $daysAgo >= 0; $daysAgo--) {
            $ymd = $localNow->subDays($daysAgo)->toDateString();
            $buckets[$ymd] = [
                'date' => $ymd,
                'signups' => 0,
                'last_active' => 0,
            ];
        }

        $signupTimestamps = User::where('created_at', '>=', $fourteenDaysStartUtc)
            ->pluck('created_at');

        foreach ($signupTimestamps as $createdAt) {
            if ($createdAt === null) {
                continue;
            }

            $ymd = $createdAt->setTimezone($timezone)->toDateString();

            if (isset($buckets[$ymd])) {
                $buckets[$ymd]['signups']++;
            }
        }

        $activityDates = User::whereNotNull('last_activity_date')
            ->whereDate('last_activity_date', '>=', $fourteenDaysAgoYmd)
            ->pluck('last_activity_date');

        foreach ($activityDates as $activityDate) {
            if ($activityDate === null) {
                continue;
            }

            $ymd = $activityDate->toDateString();

            if (isset($buckets[$ymd])) {
                $buckets[$ymd]['last_active']++;
            }
        }

        return array_values($buckets);
    }
}
