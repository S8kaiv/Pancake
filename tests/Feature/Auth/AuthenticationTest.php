<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered()
    {
        $response = $this->get('/login');

        $response->assertStatus(200);
    }

    public function test_users_can_authenticate_using_the_login_screen()
    {
        $user = User::factory()->create();

        $response = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_users_can_not_authenticate_with_invalid_password()
    {
        $user = User::factory()->create();

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post('/logout');

        $this->assertGuest();
        $response->assertRedirect('/');
    }

    public function test_login_locks_out_per_email_and_ip_after_five_failed_attempts_for_one_minute()
    {
        Event::fake([Lockout::class]);
        $user = User::factory()->create();

        for ($i = 1; $i <= 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
                ->post('/login', [
                    'email' => $user->email,
                    'password' => 'wrong-password',
                ]);
        }

        Event::assertNotDispatched(Lockout::class);

        $response = $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
            ->post('/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ]);

        Event::assertDispatchedTimes(Lockout::class, 1);
        $response->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->travel(61)->seconds();

        // Build fresh hits on both keys (ip=4, email=9) so valid login proves it clears both.
        for ($i = 1; $i <= 4; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
                ->post('/login', [
                    'email' => $user->email,
                    'password' => 'wrong-password',
                ]);
        }

        $response = $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
            ->post('/login', [
                'email' => $user->email,
                'password' => 'password',
            ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));

        $this->post('/logout');

        // Confirm both counters reset: 5 same-IP + 5 rotating-IP failures stay below both limits.
        for ($i = 1; $i <= 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
                ->post('/login', [
                    'email' => $user->email,
                    'password' => 'wrong-password',
                ]);
        }

        for ($i = 11; $i <= 15; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "203.0.113.{$i}"])
                ->withHeaders(['X-Forwarded-For' => "198.51.100.{$i}"])
                ->post('/login', [
                    'email' => $user->email,
                    'password' => 'wrong-password',
                ]);
        }

        Event::assertDispatchedTimes(Lockout::class, 1);
    }

    public function test_login_locks_out_per_email_after_ten_failed_attempts_across_ips_for_fifteen_minutes()
    {
        Event::fake([Lockout::class]);
        $user = User::factory()->create();

        for ($i = 1; $i <= 10; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "203.0.113.{$i}"])
                ->withHeaders(['X-Forwarded-For' => "198.51.100.{$i}"])
                ->post('/login', [
                    'email' => $user->email,
                    'password' => 'wrong-password',
                ]);
        }

        Event::assertNotDispatched(Lockout::class);

        $response = $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.11'])
            ->withHeaders(['X-Forwarded-For' => '198.51.100.11'])
            ->post('/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ]);

        Event::assertDispatchedTimes(Lockout::class, 1);
        $response->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->travel(10)->minutes();

        $response = $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.12'])
            ->withHeaders(['X-Forwarded-For' => '198.51.100.12'])
            ->post('/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ]);

        Event::assertDispatchedTimes(Lockout::class, 2);
        $response->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->get('/forgot-password')->assertOk();

        $this->travel(6)->minutes();

        $response = $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.13'])
            ->withHeaders(['X-Forwarded-For' => '198.51.100.13'])
            ->post('/login', [
                'email' => $user->email,
                'password' => 'password',
            ]);

        Event::assertDispatchedTimes(Lockout::class, 2);
        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));
    }
}
