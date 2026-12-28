<?php

namespace Tests\Feature;

use App\Models\Assignment;
use App\Models\FinanceTransaction;
use App\Models\Note;
use App\Models\StudySession;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class UndoDeleteTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, array{class-string<Model>, string, string}>
     */
    public static function undoableResources(): array
    {
        return [
            'task' => [Task::class, 'tasks.destroy', 'tasks.restore'],
            'assignment' => [Assignment::class, 'assignments.destroy', 'assignments.restore'],
            'note' => [Note::class, 'notes.destroy', 'notes.restore'],
            'study session' => [StudySession::class, 'study-sessions.destroy', 'study-sessions.restore'],
            'finance transaction' => [FinanceTransaction::class, 'finance.transactions.destroy', 'finance.transactions.restore'],
        ];
    }

    /**
     * @param  class-string<Model>  $modelClass
     */
    #[DataProvider('undoableResources')]
    public function test_owner_can_soft_delete_and_restore_item(
        string $modelClass,
        string $destroyRoute,
        string $restoreRoute,
    ): void {
        $user = User::factory()->create();
        $item = $modelClass::factory()->for($user)->create();
        $expectedRestoreUrl = route($restoreRoute, $item->id);

        $this->actingAs($user)
            ->delete(route($destroyRoute, $item->id))
            ->assertRedirect()
            ->assertSessionHas('undo', [
                'url' => $expectedRestoreUrl,
                'label' => 'Undo',
            ]);

        $this->assertSoftDeleted($item);

        $this->actingAs($user)
            ->post($expectedRestoreUrl)
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertNotSoftDeleted($item);
    }

    /**
     * @param  class-string<Model>  $modelClass
     */
    #[DataProvider('undoableResources')]
    public function test_other_user_cannot_restore_trashed_item(
        string $modelClass,
        string $destroyRoute,
        string $restoreRoute,
    ): void {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $item = $modelClass::factory()->for($owner)->create();
        $item->delete();

        $this->assertSoftDeleted($item);

        $this->actingAs($intruder)
            ->post(route($restoreRoute, $item->id))
            ->assertForbidden();

        $this->assertSoftDeleted($item);
    }
}
