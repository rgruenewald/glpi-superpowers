<?php
// Fresh process: exercise real status guards and note hooks without shared test doubles.
define('CREATE', 4);
define('UPDATE', 2);
define('ERROR', 1);
function __(string $text, string $domain = ''): string { return $text; }
class Session {
    public static array $messages = [];
    public static function haveAccessToEntity(int $id): bool { return true; }
    public static function haveRight(string $name, int $right): bool { return $name === 'ticket' && $right === UPDATE && Ticket::$profileUpdate; }
    public static function addMessageAfterRedirect(string $message, ...$args): void { self::$messages[] = $message; }
}
class CommonITILActor { public const ASSIGN = 2; }
class Ticket {
    public function countUsers(int $type): int { return 0; }
    public function countGroups(int $type): int { return 0; }
    public function countSuppliers(int $type): int {
        return $type === CommonITILActor::ASSIGN && str_contains($GLOBALS['argv'][1], 'supplier') ? 1 : 0;
    }
    public const ASSIGNED = 2, WAITING = 4, SOLVED = 5;
    public array $fields = ['locations_id'=>0];
    public function getITILTemplateFromInput(array $input): ?object {
        return (object)['mandatory' => (self::$templateRequired ? ['locations_id'=>83] : [])];
    }
    public static int $status = 1;
    public static bool $templateRequired = false;
    public static bool $followup = true, $profileUpdate = true, $itemUpdate = true, $lifecycle = true, $required = true;
    public function getField(string $name): int { return $name === 'status' ? self::$status : 42; }
    public function getFromDB(int $id): bool { return true; }
    public function getID(): int { return 42; }
    public function canViewItem(): bool { return true; }
    public function isNotSolved(): bool { return self::$status < 5; }
    // Generic update capability must not substitute for either explicit permission.
    public static function canUpdate(): bool { return true; }
    public function update(array $input): bool {
        self::$status = $input['status'];
        $GLOBALS['events'][] = ['note-status', self::$status, $input['_disablenotif'] ?? false];
        return true;
    }
    public function canUpdateItem(): bool { return self::$itemUpdate; }
    public function canSolve(): bool { return self::$itemUpdate && self::$lifecycle; }
    public function checkRequiredFieldsFilled(): bool { return self::$required; }
    public static function isAllowedStatus($old, $new): bool { return self::$lifecycle; }
}
class ITILFollowup {
    public array $fields = [];
    public array|false $input = [];
    public function getEmpty(): void { $this->fields = []; }
    public function can($id, $right, array &$input): bool { return Ticket::$followup; }
}
require __DIR__ . '/../../inc/timeline.class.php';
require __DIR__ . '/../../hook.php';
if (defined('HOOK_ORDER_PROBE')) return;
$scenario = $argv[1];
Ticket::$templateRequired = $scenario === 'template-required';
$ticket = new Ticket();
Ticket::$status = match (true) {
    str_starts_with($scenario, 'solved-'), str_starts_with($scenario, 'note-solved') => Ticket::SOLVED,
    str_starts_with($scenario, 'waiting-'), str_starts_with($scenario, 'note-waiting') => Ticket::WAITING,
    default => 1,
};
Ticket::$profileUpdate = !in_array($scenario, ['no-profile-update', 'followup-only'], true);
Ticket::$itemUpdate = !in_array($scenario, ['no-update', 'followup-only', 'waiting-assign-supplier-denied'], true);
if ($scenario === 'denied-followup') Ticket::$followup = false;
if (str_starts_with($scenario, 'waiting-assign-')) {
    echo json_encode(['assigned'=>PluginSuperpowersTimeline::canChangeStatus($ticket, Ticket::ASSIGNED)], JSON_THROW_ON_ERROR);
    exit;
}
if ($scenario === 'denied-lifecycle') Ticket::$lifecycle = false;
if ($scenario === 'missing-required') Ticket::$required = false;
if (str_starts_with($scenario, 'note-')) {
    $f = new ITILFollowup();
    $f->input = ['itemtype'=>'Ticket', 'items_id'=>42, 'content'=>'Synthetic note', 'is_private'=>0,
        '_superpowers_internal_note'=>'1', '_superpowers_expected_status'=>Ticket::$status,
        'pending'=>0, '_reopen'=>1, 'add_reopen'=>1, '_status'=>1];
    if ($scenario === 'note-stale') $f->input['_superpowers_expected_status'] = 5;
    if (in_array($scenario, ['note-solved-forged-waiting', 'note-waiting-forged-waiting'], true)) $f->input['pending'] = 1;
    plugin_superpowers_force_internal_note_private($f);
    if ($f->input !== false) {
        // Simulate a native template reintroducing status and visibility fields.
        $f->input['pending'] = 1;
        $f->input['is_private'] = 0;
        $f->input['_status'] = 1;
        plugin_superpowers_prepare_internal_note($f);
    }
    $input = $f->input;
    if (is_array($input)) unset($input['_job']);
    echo json_encode(['status'=>Ticket::$status, 'input'=>$input, 'messages'=>Session::$messages], JSON_THROW_ON_ERROR);
    exit;
}
$error = null;
try {
    PluginSuperpowersTimeline::validateSubmission($ticket, $scenario === 'stale' ? 5 : Ticket::$status,
        in_array($scenario, ['denied-lifecycle','no-update','no-profile-update','solved-transition','open-to-waiting','both'], true),
        in_array($scenario, ['missing-required','template-required','both'], true));
} catch (InvalidArgumentException $e) { $error = $e->getMessage(); }
echo json_encode(['error'=>$error, 'waiting'=>PluginSuperpowersTimeline::canChangeStatus($ticket, 4),
    'solved'=>PluginSuperpowersTimeline::canChangeStatus($ticket, 5)], JSON_THROW_ON_ERROR);
