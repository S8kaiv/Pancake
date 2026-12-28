<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OfflinePwaTest extends TestCase
{
    use RefreshDatabase;

    public function test_pwa_offline_assets_exist_and_shell_registers_service_worker(): void
    {
        $this->assertFileExists(public_path('sw.js'));
        $this->assertFileExists(public_path('offline.html'));
        $this->assertFileExists(public_path('site.webmanifest'));

        $sw = (string) file_get_contents(public_path('sw.js'));
        $this->assertStringContainsString('/offline.html', $sw);
        $this->assertStringContainsString("event.request.mode !== 'navigate'", $sw);

        $offline = (string) file_get_contents(public_path('offline.html'));
        $this->assertStringContainsString('You&rsquo;re offline', $offline);
        $this->assertStringContainsString("addEventListener('online'", $offline);
        $this->assertStringContainsString("fetch('/up'", $offline);

        $response = $this->get('/');
        $response->assertOk();
        $response->assertSee('/site.webmanifest', false);
        $response->assertSee("navigator.serviceWorker.register('/sw.js')", false);
    }
}
