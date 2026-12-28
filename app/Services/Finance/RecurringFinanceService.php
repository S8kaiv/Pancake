<?php

namespace App\Services\Finance;

use App\Models\FinanceRecurring;
use App\Models\FinanceTransaction;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class RecurringFinanceService
{
    private const MAX_CATCH_UP_CYCLES = 12;

    public function syncDueForUser(User $user): int
    {
        $timezone = $user->localTimezone();
        $today = $user->localNow()->startOfDay();

        return DB::transaction(function () use ($user, $today, $timezone): int {
            $dueRecurrings = FinanceRecurring::query()
                ->where('user_id', $user->id)
                ->where('is_active', true)
                ->whereDate('next_run_on', '<=', $today->toDateString())
                ->lockForUpdate()
                ->get();

            $posted = 0;

            foreach ($dueRecurrings as $recurring) {
                $nextRun = CarbonImmutable::parse($recurring->next_run_on->toDateString(), $timezone)->startOfDay();
                $lastRun = null;
                $cycles = 0;

                while ($nextRun->lte($today) && $cycles < self::MAX_CATCH_UP_CYCLES) {
                    FinanceTransaction::query()->create([
                        'user_id' => $recurring->user_id,
                        'finance_account_id' => $recurring->finance_account_id,
                        'finance_category_id' => $recurring->finance_category_id,
                        'type' => $recurring->type,
                        'amount_cents' => $recurring->amount_cents,
                        'description' => $recurring->description,
                        'occurred_on' => $nextRun->toDateString(),
                        'notes' => $recurring->notes,
                    ]);

                    $lastRun = $nextRun;
                    $nextRun = FinanceRecurring::advanceDate($nextRun, $recurring->cadence);
                    $cycles++;
                    $posted++;
                }

                if ($lastRun !== null) {
                    $recurring->last_run_on = $lastRun->toDateString();
                    $recurring->next_run_on = $nextRun->toDateString();
                    $recurring->save();
                }
            }

            return $posted;
        });
    }
}
