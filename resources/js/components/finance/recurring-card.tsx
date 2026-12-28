import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { type FinanceAccount, type FinanceCategory, type FinanceRecurring, type FinanceRecurringCadence } from '@/types';
import { router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

const TEXTAREA_CLASS =
    'border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex min-h-[72px] w-full rounded-md border px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

const CADENCE_LABELS: Record<FinanceRecurringCadence, string> = {
    weekly: 'Weekly',
    monthly: 'Monthly',
    yearly: 'Yearly',
};

function todayLocalYmd(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function centsToInput(cents: number): string {
    return (cents / 100).toFixed(2).replace(/\.00$/, '');
}

function formatShortDate(ymd: string): string {
    const date = new Date(`${ymd}T00:00:00`);
    if (Number.isNaN(date.getTime())) return ymd;
    const includeYear = date.getFullYear() !== new Date().getFullYear();
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        ...(includeYear ? { year: 'numeric' } : {}),
    }).format(date);
}

interface RecurringCardProps {
    recurrings: FinanceRecurring[];
    accounts: FinanceAccount[];
    categories: FinanceCategory[];
    currencyCode: string;
    maxAmount: number;
    formatMoney: (cents: number) => string;
}

export function RecurringCard({ recurrings, accounts, categories, currencyCode, maxAmount, formatMoney }: RecurringCardProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<FinanceRecurring | null>(null);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const form = useForm({
        type: 'expense' as 'income' | 'expense',
        amount: '',
        description: '',
        cadence: 'monthly' as FinanceRecurringCadence,
        next_run_on: todayLocalYmd(),
        finance_account_id: accounts[0] ? String(accounts[0].id) : '',
        finance_category_id: '',
        notes: '',
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            type: 'expense',
            amount: '',
            description: '',
            cadence: 'monthly',
            next_run_on: todayLocalYmd(),
            finance_account_id: accounts[0] ? String(accounts[0].id) : '',
            finance_category_id: '',
            notes: '',
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEdit = (item: FinanceRecurring) => {
        setEditing(item);
        form.setData({
            type: item.type,
            amount: centsToInput(item.amount_cents),
            description: item.description,
            cadence: item.cadence,
            next_run_on: item.next_run_on,
            finance_account_id: item.finance_account_id ? String(item.finance_account_id) : '',
            finance_category_id: item.finance_category_id ? String(item.finance_category_id) : '',
            notes: item.notes ?? '',
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const handleSubmit: FormEventHandler = (e) => {
        e.preventDefault();
        form.transform((data) => ({
            type: data.type,
            amount: data.amount,
            description: data.description.trim(),
            cadence: data.cadence,
            next_run_on: data.next_run_on,
            finance_account_id: data.finance_account_id === '' ? null : Number(data.finance_account_id),
            finance_category_id: data.finance_category_id === '' ? null : Number(data.finance_category_id),
            notes: data.notes.trim() === '' ? null : data.notes.trim(),
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setDialogOpen(false);
                setEditing(null);
                form.reset('amount', 'description', 'notes');
            },
        };

        if (editing) {
            form.patch(route('finance.recurrings.update', editing.id), options);
        } else {
            form.post(route('finance.recurrings.store'), options);
        }
    };

    const handleToggle = (item: FinanceRecurring) => {
        setTogglingId(item.id);
        router.patch(
            route('finance.recurrings.toggle', item.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setTogglingId(null),
            },
        );
    };

    const handleDelete = (item: FinanceRecurring) => {
        if (!window.confirm(`Delete recurring "${item.description}"? Past logged entries stay in your history.`)) return;
        router.delete(route('finance.recurrings.destroy', item.id), {
            preserveScroll: true,
            onSuccess: () => {
                if (editing?.id === item.id) {
                    setDialogOpen(false);
                    setEditing(null);
                }
            },
        });
    };

    const matchingCategories = categories.filter((c) => c.type === form.data.type);

    return (
        <Card>
            <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 pb-4">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <p className="eyebrow-mono text-muted-foreground">Recurring</p>
                        {recurrings.length > 0 && (
                            <span className="surface-tile tabular-num inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold">
                                {recurrings.length.toLocaleString()}
                            </span>
                        )}
                    </div>
                    <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Bills &amp; allowances</CardTitle>
                </div>
                <Button type="button" size="sm" variant="secondary" className="h-8 shrink-0 px-3 text-xs" onClick={openCreate}>
                    <Plus className="mr-1 size-3.5" />
                    Add
                </Button>
            </CardHeader>

            <CardContent className="pt-0">
                {recurrings.length === 0 ? (
                    <p className="text-muted-foreground text-sm">Automate rent, subscriptions, or weekly allowances so they log themselves.</p>
                ) : (
                    <div className="divide-y divide-border/45">
                        {recurrings.map((item) => {
                            const isIncome = item.type === 'income';
                            const formattedAmount = `${isIncome ? '+' : '−'}${formatMoney(item.amount_cents)}`;
                            const accountName = item.account?.name ?? accounts.find((a) => a.id === item.finance_account_id)?.name ?? null;
                            const categoryName = item.category?.name ?? categories.find((c) => c.id === item.finance_category_id)?.name ?? null;

                            return (
                                <div
                                    key={item.id}
                                    className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                                >
                                    <div className={cn('flex min-w-0 flex-1 items-center gap-3', !item.is_active && 'opacity-60')}>
                                        <span
                                            className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                                            style={
                                                isIncome
                                                    ? { backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }
                                                    : {
                                                          backgroundColor: 'var(--md-surface-container-high)',
                                                          color: 'var(--md-on-surface-variant)',
                                                      }
                                            }
                                            aria-hidden="true"
                                        >
                                            <Repeat className="size-4" />
                                        </span>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                                <span className="max-w-full truncate text-sm font-medium" title={item.description}>
                                                    {item.description}
                                                </span>
                                                <span className="surface-tile shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium">
                                                    {CADENCE_LABELS[item.cadence]}
                                                </span>
                                                {!item.is_active && (
                                                    <span className="text-muted-foreground bg-muted shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium">
                                                        Paused
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                                                <span className="tabular-num shrink-0">Next {formatShortDate(item.next_run_on)}</span>
                                                {accountName && (
                                                    <>
                                                        <span aria-hidden="true">·</span>
                                                        <span className="max-w-[140px] truncate" title={accountName}>
                                                            {accountName}
                                                        </span>
                                                    </>
                                                )}
                                                {categoryName && (
                                                    <>
                                                        <span aria-hidden="true">·</span>
                                                        <span className="max-w-[140px] truncate" title={categoryName}>
                                                            {categoryName}
                                                        </span>
                                                    </>
                                                )}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 pl-12 sm:shrink-0 sm:flex-nowrap sm:justify-end sm:pl-0">
                                        <span
                                            className={cn(
                                                'tabular-num shrink-0 whitespace-nowrap text-sm font-semibold',
                                                isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground',
                                                !item.is_active && 'opacity-65',
                                            )}
                                        >
                                            {formattedAmount}
                                        </span>

                                        <div className="flex shrink-0 items-center gap-1">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={item.is_active}
                                                aria-label={`${item.is_active ? 'Pause' : 'Resume'} ${item.description}`}
                                                disabled={togglingId === item.id}
                                                onClick={() => handleToggle(item)}
                                                className={cn(
                                                    'pressable focus-visible:ring-ring focus-visible:ring-offset-card relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-[background-color] duration-150 ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:opacity-60',
                                                    item.is_active ? 'bg-primary' : 'surface-track',
                                                )}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'block size-5 rounded-full shadow-xs transition-transform duration-150 ease-[var(--ease-out)]',
                                                        item.is_active ? 'bg-primary-foreground translate-x-5' : 'bg-foreground/75 translate-x-0',
                                                    )}
                                                />
                                            </button>

                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="pressable text-muted-foreground hover:text-foreground size-8 rounded-full"
                                                onClick={() => openEdit(item)}
                                                aria-label={`Edit ${item.description}`}
                                            >
                                                <Pencil className="size-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="pressable text-muted-foreground hover:text-destructive size-8 rounded-full"
                                                onClick={() => handleDelete(item)}
                                                aria-label={`Delete ${item.description}`}
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </CardContent>

            <Dialog
                open={dialogOpen}
                onOpenChange={(open) => {
                    setDialogOpen(open);
                    if (!open) setEditing(null);
                }}
            >
                <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Edit recurring entry' : 'Add recurring entry'}</DialogTitle>
                        <DialogDescription>Schedule bills, subscriptions, or allowances to log automatically.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                            {(
                                [
                                    ['expense', 'Spending'],
                                    ['income', 'Money In'],
                                ] as const
                            ).map(([typeValue, label]) => (
                                <Button
                                    key={typeValue}
                                    type="button"
                                    size="sm"
                                    variant={form.data.type === typeValue ? 'default' : 'outline'}
                                    onClick={() => {
                                        if (form.data.type === typeValue) return;
                                        form.setData({
                                            ...form.data,
                                            type: typeValue,
                                            finance_category_id: '',
                                        });
                                    }}
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="min-w-0 space-y-1.5">
                                <Label htmlFor="rec-amount">Amount ({currencyCode})</Label>
                                <Input
                                    id="rec-amount"
                                    type="number"
                                    inputMode="decimal"
                                    step="0.01"
                                    min="0.01"
                                    max={maxAmount}
                                    value={form.data.amount}
                                    onChange={(e) => form.setData('amount', e.target.value)}
                                    placeholder="0.00"
                                    required
                                />
                                <InputError message={form.errors.amount} />
                            </div>
                            <div className="min-w-0 space-y-1.5">
                                <Label htmlFor="rec-cadence">Cadence</Label>
                                <Select value={form.data.cadence} onValueChange={(v) => form.setData('cadence', v as FinanceRecurringCadence)}>
                                    <SelectTrigger id="rec-cadence">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="weekly">Weekly</SelectItem>
                                        <SelectItem value="monthly">Monthly</SelectItem>
                                        <SelectItem value="yearly">Yearly</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.cadence} />
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="min-w-0 space-y-1.5">
                                <Label htmlFor="rec-next-run">Next run date</Label>
                                <Input
                                    id="rec-next-run"
                                    type="date"
                                    value={form.data.next_run_on}
                                    onChange={(e) => form.setData('next_run_on', e.target.value)}
                                    required
                                />
                                <InputError message={form.errors.next_run_on} />
                            </div>
                            <div className="min-w-0 space-y-1.5">
                                <Label htmlFor="rec-account">Wallet / Bank</Label>
                                <Select
                                    value={form.data.finance_account_id || 'none'}
                                    onValueChange={(v) => form.setData('finance_account_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="rec-account">
                                        <SelectValue placeholder="No wallet" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">No wallet</SelectItem>
                                        {accounts.map((account) => (
                                            <SelectItem key={account.id} value={String(account.id)}>
                                                {account.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.finance_account_id} />
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="min-w-0 space-y-1.5">
                                <Label htmlFor="rec-category">Category</Label>
                                <Select
                                    value={form.data.finance_category_id || 'none'}
                                    onValueChange={(v) => form.setData('finance_category_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="rec-category">
                                        <SelectValue placeholder="Uncategorized" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Uncategorized</SelectItem>
                                        {matchingCategories.map((category) => (
                                            <SelectItem key={category.id} value={String(category.id)}>
                                                {category.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.finance_category_id} />
                            </div>
                            <div className="min-w-0 space-y-1.5">
                                <Label htmlFor="rec-description">Description</Label>
                                <Input
                                    id="rec-description"
                                    value={form.data.description}
                                    onChange={(e) => form.setData('description', e.target.value)}
                                    placeholder={form.data.type === 'income' ? 'e.g. Weekly allowance' : 'e.g. Spotify Duo'}
                                    maxLength={160}
                                    required
                                />
                                <InputError message={form.errors.description} />
                            </div>
                        </div>

                        <div className="min-w-0 space-y-1.5">
                            <Label htmlFor="rec-notes">Notes (optional)</Label>
                            <textarea
                                id="rec-notes"
                                value={form.data.notes}
                                onChange={(e) => form.setData('notes', e.target.value)}
                                className={TEXTAREA_CLASS}
                                placeholder="Any helpful details or account reference"
                                maxLength={1000}
                            />
                            <InputError message={form.errors.notes} />
                        </div>

                        <DialogFooter className="gap-2 sm:justify-between">
                            {editing ? (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive sm:mr-auto"
                                    onClick={() => handleDelete(editing)}
                                >
                                    <Trash2 className="mr-1.5 size-4" />
                                    Delete
                                </Button>
                            ) : (
                                <span className="hidden sm:block" />
                            )}
                            <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={form.processing}>
                                    {editing ? 'Save changes' : 'Add recurring'}
                                </Button>
                            </div>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
