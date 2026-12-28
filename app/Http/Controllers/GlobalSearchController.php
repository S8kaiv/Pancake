<?php

namespace App\Http\Controllers;

use App\Enums\WorkStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GlobalSearchController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $q = mb_substr(trim($request->string('q')->toString()), 0, 100);

        if (mb_strlen($q) < 1) {
            return response()->json(['groups' => []]);
        }

        $user = $request->user();
        $escaped = addcslashes(mb_strtolower($q), '%_\\');
        $pattern = "%{$escaped}%";
        $groups = [];

        $tasks = $user->tasks()
            ->with('subject:id,name,color')
            ->where(function ($sub) use ($pattern) {
                $sub->whereRaw('LOWER(title) LIKE ?', [$pattern])
                    ->orWhereRaw("LOWER(COALESCE(description, '')) LIKE ?", [$pattern]);
            })
            ->latest('updated_at')
            ->latest('id')
            ->limit(5)
            ->get(['id', 'subject_id', 'title', 'due_date', 'status']);

        if ($tasks->isNotEmpty()) {
            $groups[] = [
                'key' => 'tasks',
                'label' => 'Tasks',
                'items' => $tasks->map(fn ($task) => [
                    'id' => $task->id,
                    'type' => 'task',
                    'title' => $task->title,
                    'subtitle' => $task->subject?->name ?? $task->due_date?->format('Y-m-d'),
                    'url' => route('tasks.index', ['search' => $task->title]),
                    'color' => $task->subject?->color,
                    'badge' => $task->status === WorkStatus::Completed ? 'Completed' : null,
                ])->all(),
            ];
        }

        $assignments = $user->assignments()
            ->with('subject:id,name,color')
            ->whereRaw('LOWER(title) LIKE ?', [$pattern])
            ->latest('updated_at')
            ->latest('id')
            ->limit(5)
            ->get(['id', 'subject_id', 'title', 'status']);

        if ($assignments->isNotEmpty()) {
            $groups[] = [
                'key' => 'assignments',
                'label' => 'Assignments',
                'items' => $assignments->map(fn ($assignment) => [
                    'id' => $assignment->id,
                    'type' => 'assignment',
                    'title' => $assignment->title,
                    'subtitle' => $assignment->subject?->name,
                    'url' => route('assignments.index', ['search' => $assignment->title]),
                    'color' => $assignment->subject?->color,
                    'badge' => $assignment->status === WorkStatus::Completed ? 'Done' : null,
                ])->all(),
            ];
        }

        $notes = $user->notes()
            ->with('subject:id,name,color')
            ->where(function ($sub) use ($pattern) {
                $sub->whereRaw('LOWER(title) LIKE ?', [$pattern])
                    ->orWhereRaw("LOWER(COALESCE(summary, '')) LIKE ?", [$pattern])
                    ->orWhereRaw('LOWER(content) LIKE ?', [$pattern]);
            })
            ->orderByDesc('is_pinned')
            ->latest('updated_at')
            ->latest('id')
            ->limit(5)
            ->get(['id', 'subject_id', 'title', 'summary']);

        if ($notes->isNotEmpty()) {
            $groups[] = [
                'key' => 'notes',
                'label' => 'Notes',
                'items' => $notes->map(fn ($note) => [
                    'id' => $note->id,
                    'type' => 'note',
                    'title' => $note->title,
                    'subtitle' => $note->summary ?: $note->subject?->name,
                    'url' => route('notes.index', ['search' => $note->title]),
                    'color' => $note->subject?->color,
                ])->all(),
            ];
        }

        $subjects = $user->subjects()
            ->whereRaw('LOWER(name) LIKE ?', [$pattern])
            ->orderBy('is_archived')
            ->orderBy('name')
            ->limit(5)
            ->get(['id', 'name', 'color', 'is_archived']);

        if ($subjects->isNotEmpty()) {
            $groups[] = [
                'key' => 'subjects',
                'label' => 'Subjects',
                'items' => $subjects->map(fn ($subject) => [
                    'id' => $subject->id,
                    'type' => 'subject',
                    'title' => $subject->name,
                    'subtitle' => null,
                    'url' => route('subjects.show', $subject->id),
                    'color' => $subject->color,
                    'badge' => $subject->is_archived ? 'Archived' : null,
                ])->all(),
            ];
        }

        $studySessions = $user->studySessions()
            ->with('subject:id,name,color')
            ->whereRaw('LOWER(title) LIKE ?', [$pattern])
            ->latest('scheduled_at')
            ->latest('id')
            ->limit(5)
            ->get(['id', 'subject_id', 'title', 'duration_minutes']);

        if ($studySessions->isNotEmpty()) {
            $groups[] = [
                'key' => 'study_sessions',
                'label' => 'Study sessions',
                'items' => $studySessions->map(fn ($session) => [
                    'id' => $session->id,
                    'type' => 'study_session',
                    'title' => $session->title,
                    'subtitle' => "{$session->duration_minutes}m",
                    'url' => route('study-sessions.index', ['search' => $session->title]),
                    'color' => $session->subject?->color,
                ])->all(),
            ];
        }

        $transactions = $user->financeTransactions()
            ->with('account:id,name')
            ->where(function ($sub) use ($pattern) {
                $sub->whereRaw('LOWER(description) LIKE ?', [$pattern])
                    ->orWhereRaw("LOWER(COALESCE(notes, '')) LIKE ?", [$pattern]);
            })
            ->latest('occurred_on')
            ->latest('id')
            ->limit(5)
            ->get(['id', 'finance_account_id', 'description', 'occurred_on', 'type']);

        if ($transactions->isNotEmpty()) {
            $groups[] = [
                'key' => 'transactions',
                'label' => 'Money',
                'items' => $transactions->map(fn ($tx) => [
                    'id' => $tx->id,
                    'type' => 'transaction',
                    'title' => $tx->description,
                    'subtitle' => $tx->account?->name,
                    'url' => route('finance.index', [
                        'search' => $tx->description,
                        'month' => $tx->occurred_on->format('Y-m'),
                    ]),
                    'badge' => $tx->type->value,
                ])->all(),
            ];
        }

        return response()->json(['groups' => $groups]);
    }
}
