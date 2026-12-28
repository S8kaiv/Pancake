<?php

namespace App\Http\Controllers;

use App\Services\ReminderService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function markRead(Request $request, string $notification): RedirectResponse
    {
        $record = $request->user()
            ->notifications()
            ->whereKey($notification)
            ->firstOrFail();

        $record->markAsRead();

        return back();
    }

    public function markAllRead(Request $request): RedirectResponse
    {
        $request->user()
            ->unreadNotifications()
            ->update(['read_at' => now()]);

        return back();
    }

    public function destroy(Request $request, string $notification, ReminderService $reminders): RedirectResponse
    {
        $user = $request->user();
        $record = $user->notifications()
            ->whereKey($notification)
            ->firstOrFail();

        $dedupeKey = is_array($record->data) ? ($record->data['dedupe_key'] ?? null) : null;
        if (is_string($dedupeKey) && $dedupeKey !== '') {
            $reminders->rememberDismissedKeys($user, [$dedupeKey]);
        }

        $record->delete();

        return back();
    }

    public function clear(Request $request, ReminderService $reminders): RedirectResponse
    {
        $user = $request->user();
        $keys = $user->notifications()
            ->pluck('data')
            ->map(fn ($data) => is_array($data) ? ($data['dedupe_key'] ?? null) : null)
            ->filter(fn ($key) => is_string($key) && $key !== '')
            ->values()
            ->all();

        if ($keys !== []) {
            $reminders->rememberDismissedKeys($user, $keys);
        }

        $user->notifications()->delete();

        return back();
    }

    public function updateTimezone(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'timezone' => ['required', 'string', 'max:64', 'timezone:all'],
        ]);

        $user = $request->user();
        if ($user->timezone !== $validated['timezone']) {
            $user->forceFill(['timezone' => $validated['timezone']])->save();
        }

        return back();
    }
}
