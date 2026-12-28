<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Controller;
use App\Models\FinanceRecurring;
use App\Models\FinanceTransaction;
use App\Services\Finance\RecurringFinanceService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class FinanceRecurringController extends Controller
{
    public function store(Request $request, RecurringFinanceService $service): RedirectResponse
    {
        $data = $this->validatePayload($request);
        $user = $request->user();

        FinanceRecurring::query()->create([
            'user_id' => $user->id,
            'finance_account_id' => $data['finance_account_id'] ?? null,
            'finance_category_id' => $data['finance_category_id'] ?? null,
            'type' => $data['type'],
            'amount_cents' => FinanceTransaction::toCents($data['amount']),
            'description' => trim($data['description']),
            'cadence' => $data['cadence'],
            'next_run_on' => CarbonImmutable::parse($data['next_run_on'])->toDateString(),
            'is_active' => true,
            'notes' => $this->normalizeNotes($data['notes'] ?? null),
        ]);

        $posted = $service->syncDueForUser($user);

        return back()->with(
            'success',
            $posted > 0 ? 'Recurring entry added and logged.' : 'Recurring entry added.',
        );
    }

    public function update(Request $request, FinanceRecurring $recurring): RedirectResponse
    {
        Gate::authorize('update', $recurring);
        $data = $this->validatePayload($request);

        $recurring->update([
            'finance_account_id' => $data['finance_account_id'] ?? null,
            'finance_category_id' => $data['finance_category_id'] ?? null,
            'type' => $data['type'],
            'amount_cents' => FinanceTransaction::toCents($data['amount']),
            'description' => trim($data['description']),
            'cadence' => $data['cadence'],
            'next_run_on' => CarbonImmutable::parse($data['next_run_on'])->toDateString(),
            'notes' => $this->normalizeNotes($data['notes'] ?? null),
        ]);

        return back()->with('success', 'Recurring entry updated.');
    }

    public function toggle(FinanceRecurring $recurring): RedirectResponse
    {
        Gate::authorize('update', $recurring);

        $recurring->update([
            'is_active' => ! $recurring->is_active,
        ]);

        return back()->with(
            'success',
            $recurring->is_active ? 'Recurring entry resumed.' : 'Recurring entry paused.',
        );
    }

    public function destroy(FinanceRecurring $recurring): RedirectResponse
    {
        Gate::authorize('delete', $recurring);
        $recurring->delete();

        return back()->with('success', 'Recurring entry deleted.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validatePayload(Request $request): array
    {
        $userId = $request->user()->id;
        $type = $request->input('type');

        return $request->validate([
            'type' => ['required', Rule::in(['income', 'expense'])],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:'.config('hub.finance.max_amount')],
            'description' => ['required', 'string', 'max:160'],
            'cadence' => ['required', Rule::in(['weekly', 'monthly', 'yearly'])],
            'next_run_on' => ['required', 'date'],
            'finance_account_id' => [
                'nullable',
                'integer',
                Rule::exists('finance_accounts', 'id')->where('user_id', $userId),
            ],
            'finance_category_id' => [
                'nullable',
                'integer',
                Rule::exists('finance_categories', 'id')->where(function ($query) use ($userId, $type): void {
                    $query->where('user_id', $userId);
                    if (in_array($type, ['income', 'expense'], true)) {
                        $query->where('type', $type);
                    }
                }),
            ],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);
    }

    private function normalizeNotes(?string $notes): ?string
    {
        if ($notes === null) {
            return null;
        }

        $trimmed = trim($notes);

        return $trimmed === '' ? null : $trimmed;
    }
}
