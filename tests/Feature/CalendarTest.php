<?php

namespace Tests\Feature;

use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CalendarTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_calendar(): void
    {
        $this->get('/calendar')->assertRedirect('/login');
        $this->post('/calendar/move-overdue')->assertRedirect('/login');
    }

    public function test_authenticated_user_receives_only_own_items_for_requested_month_and_overdue_list(): void
    {
        $user = User::factory()->create(['timezone' => 'UTC']);
        $otherUser = User::factory()->create(['timezone' => 'UTC']);
        $subject = Subject::factory()->for($user)->create(['name' => 'Math']);

        // March 2026: monthStart 2026-03-01 (Sun) -> gridStart Mon 2026-02-23, monthEnd 2026-03-31 (Tue) -> gridEnd Sun 2026-04-05
        $inMonthTask = Task::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'title' => 'In Month Task',
            'due_date' => '2026-03-10',
            'status' => WorkStatus::Todo,
        ]);

        Task::factory()->for($user)->create([
            'title' => 'Outside Grid Task',
            'due_date' => '2026-04-20',
            'status' => WorkStatus::Todo,
        ]);

        Task::factory()->for($otherUser)->create([
            'title' => 'Other User Task',
            'due_date' => '2026-03-10',
            'status' => WorkStatus::Todo,
        ]);

        $inMonthAssignment = Assignment::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'title' => 'In Month Assignment',
            'due_at' => CarbonImmutable::parse('2026-03-15 23:30:00', 'UTC'),
            'status' => WorkStatus::Todo,
        ]);

        Assignment::factory()->for($user)->create([
            'title' => 'Outside Grid Assignment',
            'due_at' => CarbonImmutable::parse('2026-02-10 12:00:00', 'UTC'),
            'status' => WorkStatus::Completed,
        ]);

        Assignment::factory()->for($otherUser)->create([
            'title' => 'Other User Assignment',
            'due_at' => CarbonImmutable::parse('2026-03-12 10:00:00', 'UTC'),
            'status' => WorkStatus::Todo,
        ]);

        $inMonthSession = StudySession::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'title' => 'In Month Session',
            'scheduled_at' => CarbonImmutable::parse('2026-03-09 08:00:00', 'UTC'),
        ]);

        StudySession::factory()->for($user)->create([
            'title' => 'Outside Grid Session',
            'scheduled_at' => CarbonImmutable::parse('2026-04-12 09:00:00', 'UTC'),
        ]);

        StudySession::factory()->for($otherUser)->create([
            'title' => 'Other User Session',
            'scheduled_at' => CarbonImmutable::parse('2026-03-11 12:00:00', 'UTC'),
        ]);

        $this->actingAs($user)
            ->get('/calendar?month=2026-03&date=2026-03-11')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('calendar/index', false)
                ->where('month', '2026-03')
                ->where('monthStart', '2026-03-01')
                ->where('monthEnd', '2026-03-31')
                ->where('gridStart', '2026-02-23')
                ->where('gridEnd', '2026-04-05')
                ->where('prevMonth', '2026-02')
                ->where('nextMonth', '2026-04')
                ->where('selectedDate', '2026-03-11')
                ->has('tasks', 1)
                ->where('tasks.0.id', $inMonthTask->id)
                ->has('assignments', 1)
                ->where('assignments.0.id', $inMonthAssignment->id)
                ->has('studySessions', 1)
                ->where('studySessions.0.id', $inMonthSession->id)
                ->has('subjects', 1)
            );
    }

    public function test_user_can_move_all_own_overdue_items_to_today_without_touching_others(): void
    {
        $user = User::factory()->create(['timezone' => 'UTC']);
        $otherUser = User::factory()->create(['timezone' => 'UTC']);
        $today = $user->localNow()->toDateString();
        $yesterday = $user->localNow()->subDay()->toDateString();

        $overdueTask = Task::factory()->for($user)->create([
            'due_date' => $yesterday,
            'status' => WorkStatus::Todo,
        ]);

        $doneTask = Task::factory()->for($user)->create([
            'due_date' => $yesterday,
            'status' => WorkStatus::Completed,
        ]);

        $otherTask = Task::factory()->for($otherUser)->create([
            'due_date' => $yesterday,
            'status' => WorkStatus::Todo,
        ]);

        $overdueAssignment = Assignment::factory()->for($user)->create([
            'due_at' => $user->localNow()->subDays(2)->utc(),
            'status' => WorkStatus::Todo,
        ]);

        $this->actingAs($user)
            ->post(route('calendar.move-overdue'))
            ->assertRedirect()
            ->assertSessionHas('success', 'Moved 2 overdue items to today.');

        $this->assertSame($today, $overdueTask->fresh()->due_date->toDateString());
        $this->assertSame($yesterday, $doneTask->fresh()->due_date->toDateString());
        $this->assertSame($yesterday, $otherTask->fresh()->due_date->toDateString());
        $this->assertSame($today, $overdueAssignment->fresh()->due_at->setTimezone('UTC')->toDateString());
    }

    public function test_assignment_reschedule_preserves_time_and_enforces_ownership(): void
    {
        $owner = User::factory()->create(['timezone' => 'UTC']);
        $intruder = User::factory()->create(['timezone' => 'UTC']);

        $assignment = Assignment::factory()->for($owner)->create([
            'due_at' => CarbonImmutable::parse('2027-01-10 14:30:00', 'UTC'),
            'status' => WorkStatus::Todo,
        ]);

        $this->actingAs($intruder)
            ->patch(route('assignments.reschedule', $assignment), ['due_date' => '2027-01-15'])
            ->assertForbidden();

        $this->actingAs($owner)
            ->patch(route('assignments.reschedule', $assignment), ['due_date' => '2027-01-15'])
            ->assertRedirect()
            ->assertSessionHas('success', 'Assignment rescheduled.');

        $this->assertSame('2027-01-15 14:30:00', $assignment->fresh()->due_at->setTimezone('UTC')->format('Y-m-d H:i:s'));
    }
}
