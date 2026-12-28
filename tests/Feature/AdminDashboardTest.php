<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\Exercise;
use App\Models\FinanceTransaction;
use App\Models\Note;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_login(): void
    {
        $this->get('/admin')->assertRedirect(route('login'));
    }

    public function test_non_admin_receives_404_even_without_password_confirmation_and_no_is_admin_prop(): void
    {
        $user = User::factory()->create(['email' => 'member@example.com']);

        $this->actingAs($user)
            ->get('/admin')
            ->assertNotFound();

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard', false)
                ->missing('auth.is_admin')
            );
    }

    public function test_admin_without_fresh_password_confirmation_is_redirected_to_confirm_password(): void
    {
        $admin = User::factory()->create(['email' => 'admin@example.com']);
        $admin->is_admin = true;
        $admin->save();

        $this->actingAs($admin)
            ->get('/admin')
            ->assertRedirect(route('password.confirm'));
    }

    public function test_admin_with_stale_password_confirmation_is_redirected_while_non_admin_gets_404(): void
    {
        $admin = User::factory()->create(['email' => 'admin@example.com']);
        $admin->is_admin = true;
        $admin->save();

        $user = User::factory()->create(['email' => 'member@example.com']);
        $staleSession = ['auth.password_confirmed_at' => time() - 960];

        $this->actingAs($admin)
            ->withSession($staleSession)
            ->get('/admin')
            ->assertRedirect(route('password.confirm'));

        $this->actingAs($user)
            ->withSession($staleSession)
            ->get('/admin')
            ->assertNotFound();
    }

    public function test_unverified_admin_with_confirmed_password_can_access_admin_and_gets_accurate_stats(): void
    {
        $fixedNow = CarbonImmutable::parse('2026-06-15 10:00:00', 'UTC');
        $this->travelTo($fixedNow);

        $admin = User::factory()->unverified()->create([
            'name' => 'Site Admin',
            'email' => 'admin@example.com',
            'timezone' => 'UTC',
            'created_at' => $fixedNow->subHours(2),
            'onboarded_at' => $fixedNow->subHour(),
            'last_activity_date' => '2026-06-15',
            'current_level' => 5,
            'current_streak' => 3,
        ]);
        $admin->is_admin = true;
        $admin->save();

        $activeRecentUser = User::factory()->create([
            'name' => 'Alice Active',
            'email' => 'alice@example.com',
            'created_at' => $fixedNow->subDays(4),
            'onboarded_at' => $fixedNow->subDays(3),
            'last_activity_date' => '2026-06-10',
            'current_level' => 2,
            'current_streak' => 1,
        ]);

        $olderUser = User::factory()->create([
            'name' => 'Bob Older',
            'email' => 'bob@example.com',
            'created_at' => $fixedNow->subDays(10),
            'onboarded_at' => null,
            'last_activity_date' => '2026-06-08',
            'current_level' => 1,
            'current_streak' => 0,
        ]);

        $subjectAdmin = Subject::factory()->for($admin)->create();
        Subject::factory()->for($activeRecentUser)->create();

        Assignment::factory()->for($admin)->for($subjectAdmin)->create();
        $deletedAssignment = Assignment::factory()->for($olderUser)->create();
        $deletedAssignment->delete();

        Task::factory()->for($admin)->for($subjectAdmin)->count(2)->create();
        $deletedTask = Task::factory()->for($activeRecentUser)->create();
        $deletedTask->delete();

        StudySession::factory()->for($activeRecentUser)->create();
        $deletedSession = StudySession::factory()->for($admin)->create();
        $deletedSession->delete();

        Note::factory()->for($admin)->create();
        $deletedNote = Note::factory()->for($olderUser)->create();
        $deletedNote->delete();

        Exercise::factory()->for($activeRecentUser)->create();

        FinanceTransaction::factory()->for($admin)->create();
        $deletedTx = FinanceTransaction::factory()->for($activeRecentUser)->create();
        $deletedTx->delete();

        $this->actingAs($admin)
            ->withSession(['auth.password_confirmed_at' => $fixedNow->getTimestamp()])
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/index', false)
                ->where('auth.is_admin', true)
                ->where('kpis.total_users', 3)
                ->where('kpis.signups_today', 1)
                ->where('kpis.signups_7d', 2)
                ->where('kpis.active_today', 1)
                ->where('kpis.active_7d', 2)
                ->where('kpis.onboarded_count', 2)
                ->where('kpis.onboarded_rate_pct', 67)
                ->where('filters.search', '')
                ->has('moduleAdoption', 7)
                ->where('moduleAdoption.0', ['key' => 'subjects', 'label' => 'Subjects', 'distinct_users' => 2, 'total_count' => 2])
                ->where('moduleAdoption.1', ['key' => 'assignments', 'label' => 'Assignments', 'distinct_users' => 1, 'total_count' => 1])
                ->where('moduleAdoption.2', ['key' => 'tasks', 'label' => 'Tasks', 'distinct_users' => 1, 'total_count' => 2])
                ->where('moduleAdoption.3', ['key' => 'study_sessions', 'label' => 'Study sessions', 'distinct_users' => 1, 'total_count' => 1])
                ->where('moduleAdoption.4', ['key' => 'notes', 'label' => 'Notes', 'distinct_users' => 1, 'total_count' => 1])
                ->where('moduleAdoption.5', ['key' => 'exercises', 'label' => 'Practice cards', 'distinct_users' => 1, 'total_count' => 1])
                ->where('moduleAdoption.6', ['key' => 'finance_transactions', 'label' => 'Finance entries', 'distinct_users' => 1, 'total_count' => 1])
                ->has('recentUsers', 3)
                ->where('recentUsers.0.id', $admin->id)
                ->where('recentUsers.0.onboarded', true)
                ->where('recentUsers.0.last_activity_date', '2026-06-15')
                ->where('recentUsers.0.current_level', 5)
                ->where('recentUsers.0.current_streak', 3)
                ->missing('recentUsers.0.password')
                ->missing('recentUsers.0.remember_token')
            );
    }

    public function test_recent_users_search_filters_and_escapes_wildcards(): void
    {
        $admin = User::factory()->create([
            'name' => 'Site Admin',
            'email' => 'admin@example.com',
        ]);
        $admin->is_admin = true;
        $admin->save();

        $literalMatch = User::factory()->create([
            'name' => '100% Real',
            'email' => 'literal_user@example.com',
        ]);
        User::factory()->create([
            'name' => 'Regular Person',
            'email' => 'literalXuser@example.com',
        ]);

        $session = ['auth.password_confirmed_at' => time()];

        $this->actingAs($admin)
            ->withSession($session)
            ->get('/admin?search='.urlencode('%'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/index', false)
                ->where('filters.search', '%')
                ->has('recentUsers', 1)
                ->where('recentUsers.0.id', $literalMatch->id)
            );

        $this->actingAs($admin)
            ->withSession($session)
            ->get('/admin?search='.urlencode('literal_'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/index', false)
                ->where('filters.search', 'literal_')
                ->has('recentUsers', 1)
                ->where('recentUsers.0.id', $literalMatch->id)
            );

        $this->actingAs($admin)
            ->withSession($session)
            ->get('/admin?search='.urlencode('LITERAL_USER'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/index', false)
                ->where('filters.search', 'LITERAL_USER')
                ->has('recentUsers', 1)
                ->where('recentUsers.0.id', $literalMatch->id)
            );
    }

    public function test_is_admin_cannot_be_mass_assigned_via_model_or_profile_update(): void
    {
        $created = User::create([
            'name' => 'Attempt Admin',
            'email' => 'attempt@example.com',
            'password' => 'password',
            'is_admin' => true,
        ]);

        $this->assertFalse($created->fresh()->is_admin);

        $this->actingAs($created)
            ->patch('/settings/profile', [
                'name' => 'Updated Name',
                'email' => 'attempt@example.com',
                'is_admin' => true,
            ])
            ->assertRedirect(route('profile.edit'));

        $this->assertFalse($created->fresh()->is_admin);
        $this->assertSame('Updated Name', $created->fresh()->name);
    }

    public function test_pancake_admin_command_promotes_revokes_and_fails_on_missing_user(): void
    {
        $user = User::factory()->create(['email' => 'upper@example.com']);

        $this->artisan('pancake:admin', ['email' => '  UPPER@EXAMPLE.COM  '])
            ->assertExitCode(0);
        $this->assertTrue($user->fresh()->is_admin);

        $this->artisan('pancake:admin', ['email' => 'upper@example.com', '--revoke' => true])
            ->assertExitCode(0);
        $this->assertFalse($user->fresh()->is_admin);

        $this->artisan('pancake:admin', ['email' => 'nobody@example.com'])
            ->assertExitCode(1);
    }
}
