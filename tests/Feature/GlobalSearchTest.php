<?php

namespace Tests\Feature;

use App\Enums\FinanceType;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\FinanceAccount;
use App\Models\FinanceTransaction;
use App\Models\Note;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GlobalSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_login(): void
    {
        $this->get('/search?q=calc')
            ->assertRedirect(route('login'));
    }

    public function test_authenticated_user_finds_own_records_and_never_another_users_records(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $subject = Subject::factory()->for($user)->create([
            'name' => 'Nebula Calculus',
            'color' => '#3b82f6',
            'is_archived' => false,
        ]);

        Task::factory()->for($user)->for($subject)->create([
            'title' => 'Nebula problem set',
            'status' => WorkStatus::Completed,
        ]);

        Assignment::factory()->for($user)->for($subject)->create([
            'title' => 'Nebula midterm',
            'status' => WorkStatus::Completed,
        ]);

        Note::factory()->for($user)->for($subject)->create([
            'title' => 'Lecture overview',
            'summary' => 'Nebula theorem notes',
            'content' => 'Details here.',
        ]);

        StudySession::factory()->for($user)->for($subject)->create([
            'title' => 'Nebula sprint',
            'duration_minutes' => 45,
        ]);

        $account = FinanceAccount::factory()->for($user)->create(['name' => 'Wallet']);
        $transaction = FinanceTransaction::factory()->for($user)->create([
            'finance_account_id' => $account->id,
            'type' => FinanceType::Expense,
            'description' => 'Nebula textbook',
            'occurred_on' => '2026-04-12',
        ]);

        // Another user's matching records must never be returned.
        $otherSubject = Subject::factory()->for($otherUser)->create(['name' => 'Nebula Secret Subject']);
        Task::factory()->for($otherUser)->for($otherSubject)->create(['title' => 'Nebula secret task']);
        Assignment::factory()->for($otherUser)->for($otherSubject)->create(['title' => 'Nebula secret assignment']);
        Note::factory()->for($otherUser)->for($otherSubject)->create(['title' => 'Nebula secret note']);
        StudySession::factory()->for($otherUser)->for($otherSubject)->create(['title' => 'Nebula secret session']);
        FinanceTransaction::factory()->for($otherUser)->create(['description' => 'Nebula secret tx']);

        $response = $this->actingAs($user)
            ->getJson('/search?q=nebula')
            ->assertOk();

        $groups = collect($response->json('groups'))->keyBy('key');

        $this->assertEqualsCanonicalizing(
            ['tasks', 'assignments', 'notes', 'subjects', 'study_sessions', 'transactions'],
            $groups->keys()->all(),
        );

        $this->assertCount(1, $groups['tasks']['items']);
        $this->assertSame('Nebula problem set', $groups['tasks']['items'][0]['title']);
        $this->assertSame('Nebula Calculus', $groups['tasks']['items'][0]['subtitle']);
        $this->assertSame('Completed', $groups['tasks']['items'][0]['badge']);

        $this->assertCount(1, $groups['assignments']['items']);
        $this->assertSame('Nebula midterm', $groups['assignments']['items'][0]['title']);
        $this->assertSame('Done', $groups['assignments']['items'][0]['badge']);

        $this->assertCount(1, $groups['notes']['items']);
        $this->assertSame('Lecture overview', $groups['notes']['items'][0]['title']);
        $this->assertSame('Nebula theorem notes', $groups['notes']['items'][0]['subtitle']);

        $this->assertCount(1, $groups['subjects']['items']);
        $this->assertSame('Nebula Calculus', $groups['subjects']['items'][0]['title']);
        $this->assertSame('#3b82f6', $groups['subjects']['items'][0]['color']);
        $this->assertSame(route('subjects.show', $subject->id), $groups['subjects']['items'][0]['url']);

        $this->assertCount(1, $groups['study_sessions']['items']);
        $this->assertSame('Nebula sprint', $groups['study_sessions']['items'][0]['title']);
        $this->assertSame('45m', $groups['study_sessions']['items'][0]['subtitle']);

        $this->assertCount(1, $groups['transactions']['items']);
        $this->assertSame('Nebula textbook', $groups['transactions']['items'][0]['title']);
        $this->assertSame('Wallet', $groups['transactions']['items'][0]['subtitle']);
        $this->assertSame('expense', $groups['transactions']['items'][0]['badge']);
        $this->assertSame(
            route('finance.index', ['search' => $transaction->description, 'month' => '2026-04']),
            $groups['transactions']['items'][0]['url'],
        );
    }

    public function test_empty_query_returns_no_groups_and_wildcards_are_escaped(): void
    {
        $user = User::factory()->create();

        Task::factory()->for($user)->create(['title' => 'Regular task']);
        Task::factory()->for($user)->create(['title' => '100% done']);

        $this->actingAs($user)
            ->getJson('/search?q='.urlencode('   '))
            ->assertOk()
            ->assertExactJson(['groups' => []]);

        $response = $this->actingAs($user)
            ->getJson('/search?q='.urlencode('%'))
            ->assertOk();

        $groups = collect($response->json('groups'))->keyBy('key');
        $this->assertCount(1, $groups['tasks']['items']);
        $this->assertSame('100% done', $groups['tasks']['items'][0]['title']);
    }
}
