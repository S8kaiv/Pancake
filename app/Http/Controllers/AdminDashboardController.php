<?php

namespace App\Http\Controllers;

use App\Models\Assignment;
use App\Models\Exercise;
use App\Models\FinanceTransaction;
use App\Models\Note;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    /**
     * @var list<array{key: string, label: string, model: class-string<Model>}>
     */
    private const MODULE_MODELS = [
        ['key' => 'subjects', 'label' => 'Subjects', 'model' => Subject::class],
        ['key' => 'assignments', 'label' => 'Assignments', 'model' => Assignment::class],
        ['key' => 'tasks', 'label' => 'Tasks', 'model' => Task::class],
        ['key' => 'study_sessions', 'label' => 'Study sessions', 'model' => StudySession::class],
        ['key' => 'notes', 'label' => 'Notes', 'model' => Note::class],
        ['key' => 'exercises', 'label' => 'Practice cards', 'model' => Exercise::class],
        ['key' => 'finance_transactions', 'label' => 'Finance entries', 'model' => FinanceTransaction::class],
    ];

    public function __invoke(Request $request): Response
    {
        $localNow = $request->user()->localNow();
        $todayYmd = $localNow->toDateString();
        $sevenDaysAgoYmd = $localNow->subDays(6)->toDateString();
        $todayStartUtc = $localNow->startOfDay()->utc();
        $sevenDaysStartUtc = $localNow->subDays(6)->startOfDay()->utc();

        $totalUsers = User::count();
        $signupsToday = User::where('created_at', '>=', $todayStartUtc)->count();
        $signups7d = User::where('created_at', '>=', $sevenDaysStartUtc)->count();
        $activeToday = User::whereDate('last_activity_date', $todayYmd)->count();
        $active7d = User::whereNotNull('last_activity_date')
            ->whereDate('last_activity_date', '>=', $sevenDaysAgoYmd)
            ->count();
        $onboardedCount = User::whereNotNull('onboarded_at')->count();

        $moduleAdoption = array_map(function (array $module): array {
            $row = $module['model']::query()
                ->selectRaw('COUNT(*) as total_count, COUNT(DISTINCT user_id) as distinct_users')
                ->first();

            return [
                'key' => $module['key'],
                'label' => $module['label'],
                'distinct_users' => (int) ($row?->distinct_users ?? 0),
                'total_count' => (int) ($row?->total_count ?? 0),
            ];
        }, self::MODULE_MODELS);

        $search = mb_substr(trim($request->string('search')->toString()), 0, 100);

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
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(25);

        if ($search !== '') {
            $escaped = addcslashes(mb_strtolower($search), '%_\\');
            $pattern = "%{$escaped}%";

            $recentUsersQuery->where(function ($query) use ($pattern): void {
                $query->whereRaw('LOWER(name) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(email) LIKE ?', [$pattern]);
            });
        }

        $recentUsers = $recentUsersQuery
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
            'kpis' => [
                'total_users' => $totalUsers,
                'signups_today' => $signupsToday,
                'signups_7d' => $signups7d,
                'active_today' => $activeToday,
                'active_7d' => $active7d,
                'onboarded_count' => $onboardedCount,
                'onboarded_rate_pct' => $totalUsers > 0 ? (int) round(($onboardedCount / $totalUsers) * 100) : 0,
            ],
            'moduleAdoption' => $moduleAdoption,
            'recentUsers' => $recentUsers,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }
}
