<?php

namespace Tests\Feature;

use App\Enums\FinanceAccountKind;
use App\Enums\FinanceType;
use App\Models\FinanceAccount;
use App\Models\FinanceCategory;
use App\Models\FinanceRecurring;
use App\Models\FinanceTransaction;
use App\Models\User;
use App\Services\Finance\RecurringFinanceService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RecurringFinanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_create_update_toggle_and_delete_recurring_entries(): void
    {
        $user = User::factory()->create(['timezone' => 'UTC']);
        $account = FinanceAccount::query()->create([
            'user_id' => $user->id,
            'name' => 'GCash',
            'kind' => FinanceAccountKind::Ewallet,
            'color' => '#0ea5e9',
            'initial_balance_cents' => 0,
        ]);
        $expenseCategory = FinanceCategory::query()->create([
            'user_id' => $user->id,
            'name' => 'Subscriptions',
            'type' => FinanceType::Expense,
            'color' => '#ef4444',
        ]);
        $incomeCategory = FinanceCategory::query()->create([
            'user_id' => $user->id,
            'name' => 'Allowance',
            'type' => FinanceType::Income,
            'color' => '#10b981',
        ]);

        $nextWeek = now('UTC')->addWeek()->toDateString();

        $this->actingAs($user)
            ->post(route('finance.recurrings.store'), [
                'type' => 'expense',
                'amount' => '149.99',
                'description' => 'Spotify Duo',
                'cadence' => 'monthly',
                'next_run_on' => $nextWeek,
                'finance_account_id' => $account->id,
                'finance_category_id' => $expenseCategory->id,
                'notes' => 'Shared plan',
            ])
            ->assertRedirect();

        $recurring = FinanceRecurring::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame(14_999, $recurring->amount_cents);
        $this->assertSame('expense', $recurring->type);
        $this->assertSame('monthly', $recurring->cadence);
        $this->assertTrue($recurring->is_active);
        $this->assertSame(0, FinanceTransaction::query()->where('user_id', $user->id)->count());

        // Update to income with matching category
        $this->actingAs($user)
            ->patch(route('finance.recurrings.update', $recurring), [
                'type' => 'income',
                'amount' => '2500.50',
                'description' => 'Weekly allowance',
                'cadence' => 'weekly',
                'next_run_on' => $nextWeek,
                'finance_account_id' => $account->id,
                'finance_category_id' => $incomeCategory->id,
                'notes' => null,
            ])
            ->assertRedirect();

        $recurring->refresh();
        $this->assertSame(250_050, $recurring->amount_cents);
        $this->assertSame('income', $recurring->type);
        $this->assertSame('weekly', $recurring->cadence);
        $this->assertNull($recurring->notes);

        // Toggle pause & resume
        $this->actingAs($user)
            ->patch(route('finance.recurrings.toggle', $recurring))
            ->assertRedirect();
        $this->assertFalse($recurring->refresh()->is_active);

        $this->actingAs($user)
            ->patch(route('finance.recurrings.toggle', $recurring))
            ->assertRedirect();
        $this->assertTrue($recurring->refresh()->is_active);

        // Foreign user cannot update, toggle, or delete
        $otherUser = User::factory()->create();

        $this->actingAs($otherUser)
            ->patch(route('finance.recurrings.update', $recurring), [
                'type' => 'income',
                'amount' => '100',
                'description' => 'Hijack',
                'cadence' => 'weekly',
                'next_run_on' => $nextWeek,
            ])
            ->assertForbidden();

        $this->actingAs($otherUser)
            ->patch(route('finance.recurrings.toggle', $recurring))
            ->assertForbidden();

        $this->actingAs($otherUser)
            ->delete(route('finance.recurrings.destroy', $recurring))
            ->assertForbidden();

        // Owner can delete
        $this->actingAs($user)
            ->delete(route('finance.recurrings.destroy', $recurring))
            ->assertRedirect();

        $this->assertDatabaseMissing('finance_recurrings', ['id' => $recurring->id]);
    }

    public function test_due_recurring_auto_posts_once_and_advances_without_month_overflow(): void
    {
        $this->travelTo(CarbonImmutable::create(2025, 1, 31, 9, 0, 0, 'UTC'));

        $user = User::factory()->create(['timezone' => 'UTC']);
        $recurring = FinanceRecurring::query()->create([
            'user_id' => $user->id,
            'type' => 'expense',
            'amount_cents' => 120_000,
            'description' => 'Dorm rent',
            'cadence' => 'monthly',
            'next_run_on' => '2025-01-31',
            'is_active' => true,
            'notes' => 'Auto-billed',
        ]);

        $service = app(RecurringFinanceService::class);
        $this->assertSame(1, $service->syncDueForUser($user));

        $recurring->refresh();
        $this->assertSame('2025-01-31', $recurring->last_run_on->toDateString());
        $this->assertSame('2025-02-28', $recurring->next_run_on->toDateString());

        $tx = FinanceTransaction::query()->where('user_id', $user->id)->sole();
        $this->assertSame(120_000, $tx->amount_cents);
        $this->assertSame('Dorm rent', $tx->description);
        $this->assertSame('2025-01-31', $tx->occurred_on->toDateString());

        // Second sync is idempotent and does not double-post
        $this->assertSame(0, $service->syncDueForUser($user));
        $this->assertSame(1, FinanceTransaction::query()->where('user_id', $user->id)->count());

        // Travel to Feb 28 and confirm GET /finance also syncs due entries
        $this->travelTo(CarbonImmutable::create(2025, 2, 28, 9, 0, 0, 'UTC'));
        $this->actingAs($user)->get(route('finance.index'))->assertOk();

        $recurring->refresh();
        $this->assertSame('2025-02-28', $recurring->last_run_on->toDateString());
        $this->assertSame('2025-03-28', $recurring->next_run_on->toDateString());
        $this->assertSame(2, FinanceTransaction::query()->where('user_id', $user->id)->count());
    }

    public function test_paused_recurring_entry_does_not_post_when_due(): void
    {
        $user = User::factory()->create(['timezone' => 'UTC']);

        FinanceRecurring::query()->create([
            'user_id' => $user->id,
            'type' => 'expense',
            'amount_cents' => 50_000,
            'description' => 'Paused gym',
            'cadence' => 'monthly',
            'next_run_on' => now('UTC')->subDay()->toDateString(),
            'is_active' => false,
        ]);

        $service = app(RecurringFinanceService::class);
        $this->assertSame(0, $service->syncDueForUser($user));
        $this->assertSame(0, FinanceTransaction::query()->where('user_id', $user->id)->count());
    }
}
