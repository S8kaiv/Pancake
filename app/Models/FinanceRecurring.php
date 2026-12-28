<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use InvalidArgumentException;

class FinanceRecurring extends Model
{
    protected $fillable = [
        'user_id',
        'finance_account_id',
        'finance_category_id',
        'type',
        'amount_cents',
        'description',
        'cadence',
        'next_run_on',
        'last_run_on',
        'is_active',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'amount_cents' => 'integer',
            'next_run_on' => 'date:Y-m-d',
            'last_run_on' => 'date:Y-m-d',
            'is_active' => 'boolean',
        ];
    }

    public static function advanceDate(CarbonImmutable $date, string $cadence): CarbonImmutable
    {
        return match ($cadence) {
            'weekly' => $date->addWeek(),
            'monthly' => $date->addMonthNoOverflow(),
            'yearly' => $date->addYearNoOverflow(),
            default => throw new InvalidArgumentException("Unsupported recurring cadence: {$cadence}"),
        };
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(FinanceAccount::class, 'finance_account_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(FinanceCategory::class, 'finance_category_id');
    }
}
