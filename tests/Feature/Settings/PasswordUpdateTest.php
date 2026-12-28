<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordUpdateTest extends TestCase
{
    use RefreshDatabase;

    public function test_password_can_be_updated()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->withSession(['auth.password_confirmed_at' => time()])
            ->from('/settings/password')
            ->put('/settings/password', [
                'current_password' => 'password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertSessionMissing('auth.password_confirmed_at')
            ->assertRedirect('/settings/password');

        $this->assertTrue(Hash::check('new-password', $user->refresh()->password));
    }

    public function test_correct_password_must_be_provided_to_update_password()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->from('/settings/password')
            ->put('/settings/password', [
                'current_password' => 'wrong-password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ]);

        $response
            ->assertSessionHasErrors('current_password')
            ->assertRedirect('/settings/password');
    }

    public function test_updating_password_rotates_remember_token_and_deletes_other_sessions()
    {
        config(['session.driver' => 'database']);

        $user = User::factory()->create(['remember_token' => 'old-remember-token']);
        $otherUser = User::factory()->create();

        $pageResponse = $this->actingAs($user)
            ->get('/settings/password')
            ->assertOk();

        $currentSessionId = session()->getId();
        $sessionCookie = $pageResponse->getCookie(config('session.cookie'), false);

        $this->assertDatabaseHas('sessions', [
            'id' => $currentSessionId,
            'user_id' => $user->id,
        ]);

        DB::table('sessions')->insert([
            [
                'id' => 'other-device-session',
                'user_id' => $user->id,
                'payload' => '',
                'last_activity' => now()->timestamp,
            ],
            [
                'id' => 'other-user-session',
                'user_id' => $otherUser->id,
                'payload' => '',
                'last_activity' => now()->timestamp,
            ],
        ]);

        $response = $this
            ->actingAs($user)
            ->withUnencryptedCookie($sessionCookie->getName(), $sessionCookie->getValue())
            ->from('/settings/password')
            ->put('/settings/password', [
                'current_password' => 'password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/password');

        $user->refresh();
        $newSessionId = session()->getId();
        $this->assertNotSame('old-remember-token', $user->remember_token);
        $this->assertNotSame($currentSessionId, $newSessionId);
        $this->assertDatabaseMissing('sessions', ['id' => $currentSessionId]);
        $this->assertDatabaseMissing('sessions', ['id' => 'other-device-session']);
        $this->assertDatabaseHas('sessions', [
            'id' => $newSessionId,
            'user_id' => $user->id,
        ]);
        $this->assertDatabaseHas('sessions', [
            'id' => 'other-user-session',
            'user_id' => $otherUser->id,
        ]);
    }

    public function test_password_update_is_throttled_after_six_attempts()
    {
        $user = User::factory()->create();

        for ($i = 0; $i < 6; $i++) {
            $this
                ->actingAs($user)
                ->from('/settings/password')
                ->put('/settings/password', [
                    'current_password' => 'wrong-password',
                    'password' => 'new-password',
                    'password_confirmation' => 'new-password',
                ])
                ->assertSessionHasErrors('current_password');
        }

        $this
            ->actingAs($user)
            ->from('/settings/password')
            ->put('/settings/password', [
                'current_password' => 'wrong-password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertTooManyRequests();
    }
}
