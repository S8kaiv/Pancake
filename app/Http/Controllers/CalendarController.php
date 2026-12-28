<?php

namespace App\Http\Controllers;

use App\Enums\WorkStatus;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CalendarController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $timezone = $user->localTimezone();
        $localNow = $user->localNow();
        $todayYmd = $localNow->toDateString();

        $requestedDate = $this->parseDateParam($request->query('date'), $timezone)
            ?? $this->parseDateParam($request->query('week'), $timezone);
        $requestedMonth = $this->parseMonthParam($request->query('month'), $timezone);

        $anchor = $requestedMonth ?? $requestedDate ?? $localNow;
        $monthStart = $anchor->startOfMonth()->startOfDay();
        $monthEnd = $anchor->endOfMonth()->endOfDay();

        $gridStart = $monthStart->startOfWeek(CarbonInterface::MONDAY)->startOfDay();
        $gridEnd = $monthEnd->endOfWeek(CarbonInterface::SUNDAY)->endOfDay();

        $gridStartYmd = $gridStart->toDateString();
        $gridEndYmd = $gridEnd->toDateString();
        $gridStartUtc = $gridStart->utc();
        $gridEndUtc = $gridEnd->utc();

        $selectedDateYmd = $monthStart->toDateString();
        if ($requestedDate !== null && $requestedDate->betweenIncluded($gridStart, $gridEnd)) {
            $selectedDateYmd = $requestedDate->toDateString();
        } elseif ($localNow->betweenIncluded($monthStart, $monthEnd)) {
            $selectedDateYmd = $todayYmd;
        }

        $tasks = $user->tasks()
            ->with('subject:id,name,color')
            ->whereBetween('due_date', [$gridStartYmd, $gridEndYmd])
            ->orderBy('due_date')
            ->orderBy('status')
            ->orderBy('id')
            ->get();

        $assignments = $user->assignments()
            ->with('subject:id,name,color')
            ->whereNotNull('due_at')
            ->whereBetween('due_at', [$gridStartUtc, $gridEndUtc])
            ->orderBy('due_at')
            ->orderBy('id')
            ->get();

        $studySessions = $user->studySessions()
            ->with('subject:id,name,color')
            ->whereBetween('scheduled_at', [$gridStartUtc, $gridEndUtc])
            ->orderBy('scheduled_at')
            ->orderBy('id')
            ->get();

        $overdueTasks = $user->tasks()
            ->with('subject:id,name,color')
            ->where('status', '!=', WorkStatus::Completed->value)
            ->whereNotNull('due_date')
            ->where('due_date', '<', $todayYmd)
            ->orderBy('due_date')
            ->orderBy('id')
            ->limit(50)
            ->get();

        $overdueAssignments = $user->assignments()
            ->with('subject:id,name,color')
            ->where('status', '!=', WorkStatus::Completed->value)
            ->whereNotNull('due_at')
            ->where('due_at', '<', $localNow->utc())
            ->orderBy('due_at')
            ->orderBy('id')
            ->limit(50)
            ->get();

        return Inertia::render('calendar/index', [
            'month' => $monthStart->format('Y-m'),
            'monthStart' => $monthStart->toDateString(),
            'monthEnd' => $monthEnd->toDateString(),
            'gridStart' => $gridStartYmd,
            'gridEnd' => $gridEndYmd,
            'prevMonth' => $monthStart->subMonth()->format('Y-m'),
            'nextMonth' => $monthStart->addMonth()->format('Y-m'),
            'today' => $todayYmd,
            'selectedDate' => $selectedDateYmd,
            'tasks' => $tasks,
            'assignments' => $assignments,
            'studySessions' => $studySessions,
            'overdueTasks' => $overdueTasks,
            'overdueAssignments' => $overdueAssignments,
            'subjects' => $user->subjects()->active()->orderBy('name')->get(['id', 'name', 'color']),
        ]);
    }

    public function moveOverdue(Request $request): RedirectResponse
    {
        $user = $request->user();
        $localNow = $user->localNow();
        $todayYmd = $localNow->toDateString();
        $endOfTodayUtc = $localNow->setTime(23, 59, 0)->utc();

        $moved = DB::transaction(function () use ($user, $todayYmd, $localNow, $endOfTodayUtc): int {
            $tasksMoved = $user->tasks()
                ->where('status', '!=', WorkStatus::Completed->value)
                ->whereNotNull('due_date')
                ->where('due_date', '<', $todayYmd)
                ->update(['due_date' => $todayYmd]);

            $assignmentsMoved = $user->assignments()
                ->where('status', '!=', WorkStatus::Completed->value)
                ->whereNotNull('due_at')
                ->where('due_at', '<', $localNow->utc())
                ->update(['due_at' => $endOfTodayUtc]);

            return $tasksMoved + $assignmentsMoved;
        });

        $message = $moved > 0
            ? sprintf('Moved %d overdue %s to today.', $moved, $moved === 1 ? 'item' : 'items')
            : 'No overdue items to move.';

        return back()->with('success', $message);
    }

    private function parseMonthParam(mixed $value, string $timezone): ?CarbonImmutable
    {
        if (! is_string($value) || preg_match('/^\d{4}-\d{2}$/', $value) !== 1) {
            return null;
        }

        $parsed = CarbonImmutable::createFromFormat('!Y-m', $value, $timezone);

        if ($parsed === false || $parsed->format('Y-m') !== $value) {
            return null;
        }

        return $parsed;
    }

    private function parseDateParam(mixed $value, string $timezone): ?CarbonImmutable
    {
        if (! is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            return null;
        }

        $parsed = CarbonImmutable::createFromFormat('!Y-m-d', $value, $timezone);

        if ($parsed === false || $parsed->format('Y-m-d') !== $value) {
            return null;
        }

        return $parsed;
    }
}
