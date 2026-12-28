<?php

namespace App\Policies;

use App\Models\FinanceRecurring;
use App\Models\User;

class FinanceRecurringPolicy
{
    public function update(User $user, FinanceRecurring $recurring): bool
    {
        return $recurring->user_id === $user->id;
    }

    public function delete(User $user, FinanceRecurring $recurring): bool
    {
        return $recurring->user_id === $user->id;
    }
}
