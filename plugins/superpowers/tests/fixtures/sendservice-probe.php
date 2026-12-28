<?php
// Runs in a fresh PHP process so GLPI test doubles cannot leak between suites.
define('CREATE', 4);
define('ERROR', 1);
define('INFO', 2);
define('READ', 1);
define('UPDATE', 2);
function __(string $text, string $domain = ''): string { return $text; }
class Ticket {
    public static int $status = 1;
    private int $entity = 42;
    public static array $updates = [];
    public static bool $allowed = true;
    public const ASSIGNED = 2;
    public const SOLVED = 5;
    public const CLOSED = 6;
    public const WAITING = 4;
    public function getField(string $name): int { return match ($name) { 'status' => self::$status, 'entities_id' => $this->entity, default => 42 }; }
    public function update(array $input): bool {
        self::$updates[] = $input;
        if (in_array($GLOBALS['argv'][1], ['status-update-failure','status-update-noop'], true)) return $GLOBALS['argv'][1] === 'status-update-noop';
        self::$status = $input['status'];
        return true;
    }
    public function getFromDB(int $id): bool {
        if ($GLOBALS['argv'][1] === 'entity-changed-before-send') { $this->entity = 43; }
        return true;
    }
    public function can(int $id, int $right): bool {
        return $id === 42 && ($right === READ || ($right === UPDATE && $GLOBALS['argv'][1] !== 'item-update-denied'));
    }
}
class ITILSolution {
    public static array $added = [];
    public function can(int $id, int $right, array &$input): bool {
        return $id === -1 && $right === CREATE && $GLOBALS['argv'][1] !== 'solution-denied'
            && ($GLOBALS['argv'][1] !== 'solution-revoked' || PluginSuperpowersMailer::$attempts === 0);
    }
    public function add(array $input): int {
        self::$added[] = [$input, $GLOBALS['DB']->calls];
        if ($GLOBALS['argv'][1] === 'solution-throws') throw new RuntimeException('solution failed');
        Ticket::$status = Ticket::SOLVED;
        return 12;
    }
}
class Session {
    public static function haveAccessToEntity(int $entity): bool { return $entity === 42 || ($entity === 43 && $GLOBALS['argv'][1] === 'entity-changed-before-send'); }
    public static array $messages = [];
    public static function getLoginUserID(): int { return 7; }
    public static function addMessageAfterRedirect(string $text, ...$args): void { self::$messages[] = $text; }
    public static function getCurrentInterface(): string { return $GLOBALS['argv'][1] === 'self-service' ? 'helpdesk' : 'central'; }
    public static function haveRight(string $name, int $right): bool {
        return $name === 'ticket' && $right === UPDATE && $GLOBALS['argv'][1] !== 'no-ticket-update';
    }
}
require __DIR__ . '/../../inc/audit.class.php';
$DB = new class {
    public array $calls = [];
    public array $timelineIds = [];
    public array $writes = [];
    public ?string $sender = null;
    public array $sizes = [];
    private int $affected = 1;
    public function insert(string $table, array $row): bool {
        $this->writes[] = [$table, null, $row, PluginSuperpowersMailer::$attempts];
        $this->sender = $row['sender_email'] ?? null;
        foreach (['attachments', 'inline_images'] as $field) {
            $this->sizes[] = json_decode($row[$field], true)[0]['size'] ?? null;
        }
        $this->calls[] = ['intent', $row['users_id']];
        if ($GLOBALS['argv'][1] === 'audit-throws') { throw new RuntimeException('audit unavailable'); }
        return $GLOBALS['argv'][1] !== 'audit-failure';
    }
    public function insertid(): int { return $GLOBALS['argv'][1] === 'audit-no-id' ? 0 : 8; }
    public function affectedRows(): int { return $this->affected; }
    public function update(string $table, array $row, array $where): bool {
        $this->writes[] = [$table, $where, $row, PluginSuperpowersMailer::$attempts];
        $phase = isset($row['status']) ? 'smtp' : 'timeline';
        $this->calls[] = [$phase, $row['status'] ?? $row['timeline_status']];
        if ($phase === 'timeline') { $this->timelineIds[] = $row['followups_id']; }
        $scenario = $GLOBALS['argv'][1];
        if ($scenario === "audit-$phase-throws") { throw new RuntimeException('audit unavailable'); }
        $this->affected = $scenario === "audit-$phase-noop" ? 0 : 1;
        return $scenario !== "audit-$phase-failure";
    }
};
class PluginSuperpowersMailer {
    public static int $attempts = 0;
    public static function send(array $payload): array {
        self::$attempts++;
        if ($GLOBALS['argv'][1] === 'status-changed-during-smtp') Ticket::$status = 5;
        if ($GLOBALS['argv'][1] === 'rights-changed-during-smtp') Ticket::$allowed = false;
        return $GLOBALS['argv'][1] === 'smtp-failure'
            ? ['status'=>'failed', 'error'=>'Unable to send email.', 'msg_id'=>null]
            : ['status'=>'sent', 'error'=>null, 'msg_id'=>'<delivery@example.test>'];
    }
}
class PluginSuperpowersTimeline {
    public static function sanitizeHtml(string $html): string { return $html; }
    public static array $authors = [];
    public static function canChangeStatus(Ticket $ticket, int $target): bool { return Ticket::$allowed; }
    public static function validateSubmission(Ticket $ticket, int $expected, bool $waiting, bool $solved): void {
        if (($GLOBALS['argv'][1] ?? '') === 'denied-followup') throw new InvalidArgumentException('denied');
    }
    public static function recordOutbound(array $payload): array {
        self::$authors[] = $payload['users_id'];
        return ['ok'=>!in_array($GLOBALS['argv'][1], ['timeline-failure', 'document-failure'], true),
            'followups_id'=>$GLOBALS['argv'][1] === 'timeline-failure' ? null : 9, 'error'=>'timeline unavailable'];
    }
}
class PluginSuperpowersActionstate {
    public static function uploads(array $context): string { return GLPI_PLUGIN_DOC_DIR . '/stage'; }
    public static array $phases = [];
    public static function saveState(array $context, array $state): void {
        if ($GLOBALS['argv'][1] === 'fail-state-' . $state['phase']) {
            throw new RuntimeException('synthetic private diagnostic');
        }
        self::$phases[] = $state['phase'];
    }
}
require __DIR__ . '/../../inc/config.class.php';
require __DIR__ . '/../../inc/recipients.class.php';
require __DIR__ . '/../../inc/submission.class.php';
require __DIR__ . '/../../inc/ticketupdate.class.php';
require __DIR__ . '/../../inc/deliveryresult.class.php';
require __DIR__ . '/../../inc/sendservice.class.php';
require __DIR__ . '/../../inc/proactive.class.php';
$action = ['token'=>'synthetic'];
$uploads = [];
$publishedPaths = [];
if (str_starts_with($argv[1], 'staging-')) {
    $argv[1] = substr($argv[1], strlen('staging-'));
    define('GLPI_PLUGIN_DOC_DIR', sys_get_temp_dir() . '/stage-' . bin2hex(random_bytes(12)));
    $action['tickets_id'] = 42;
    $name = str_repeat('c', 32) . '.txt';
    $stage = PluginSuperpowersActionstate::uploads($action);
    mkdir($stage, 0700, true);
    file_put_contents("$stage/$name", 'upload');
    $destination = GLPI_PLUGIN_DOC_DIR . '/superpowers/42/' . $name;
    mkdir(dirname($destination), 0700, true);
    $copy = dirname($destination) . '/history-copy';
    file_put_contents($copy, 'copy');
    $publishedPaths[] = $copy;
    $uploads[] = ['id'=>'copy', 'stored'=>'history-copy', 'path'=>$copy, 'source_documents_id'=>5,
        'filename'=>'copy.txt', 'mime'=>'text/plain'];
    $uploads[] = ['id'=>substr($name, 0, 32), 'stored'=>$name, 'path'=>$destination, 'mime'=>'text/plain',
        'filename'=>$argv[1] === 'audit-invalid-utf8' ? "bad-\xFF" : 'test.txt'];
}
$bcc = in_array($argv[1], ['recipient-limit', 'too-many-recipients'], true)
    ? array_map(static fn (int $n): string => "person$n@example.test", range(1, $argv[1] === 'recipient-limit' ? 49 : 50))
    : [];
try {
    $post = ['expected_status'=>1, 'body_html'=>'<p>Example</p>'];
    if (str_contains($argv[1], 'status-') || str_contains($argv[1], 'during-smtp')) {
        $post['set_waiting'] = 1;
    }
    $post += match ($argv[1]) {
        'conflict' => ['set_waiting'=>1, 'set_solved'=>1],
        'assigned-conflict' => ['set_assigned'=>1, 'set_solved'=>1],
        'assigned' => ['set_assigned'=>1],
        'save', 'create-save' => ['reply_action'=>'save'],
        'solution', 'solution-denied', 'solution-revoked', 'solution-throws', 'solution-empty', 'timeline-failure', 'smtp-failure' => ['set_solved'=>1],
        default => [],
    };
    $submission = PluginSuperpowersSubmission::fromPost($post, in_array($argv[1], ['create', 'create-save'], true));
    $result = PluginSuperpowersSendservice::deliver(new Ticket(), $submission, $action, [
        'from' => 'helpdesk@example.test',
        'sender_entity' => $argv[1] === 'different-sender-entity' ? 43 : 42,
        'subject'=>'Example', 'to'=>$argv[1] === 'solution-empty' ? [] : ['customer@example.test'], 'cc'=>[], 'bcc'=>$bcc, 'body_html'=>'<p>Example</p>', 'body_text'=>'Example',
        'attachments'=>$uploads ?: (in_array($argv[1], ['audit-invalid-utf8', 'file-sizes'], true) ? [[
            'id'=>'abc', 'stored'=>'file', 'path'=>__FILE__, 'size'=>1, 'mime'=>'text/plain',
            'filename'=>$argv[1] === 'audit-invalid-utf8' ? "file-\xFF.txt" : 'file.txt',
        ]] : []),
        'inline_images'=>$argv[1] === 'file-sizes' ? [[
            'id'=>'def', 'stored'=>'image.img', 'path'=>__FILE__, 'size'=>2, 'mime'=>'image/png', 'cid'=>'image@example.test',
        ]] : [],
    ], false, [], $publishedPaths);
    $result->report();
} catch (PluginSuperpowersAuditException $e) {
    $result = ['audit_error'=>true, 'status'=>$e->smtpStatus];
} catch (RuntimeException | LogicException $e) { $result = ['error'=>$e->getMessage()]; }
$copyKept = isset($copy) && is_file($copy);
if ($copyKept) { unlink($copy); }
$published = isset($destination) && is_file($destination);
if (isset($destination)) {
    if ($published) { unlink($destination); }
    unlink("$stage/$name");
    rmdir($stage);
    rmdir(dirname($destination));
    rmdir(dirname($destination, 2));
    rmdir(GLPI_PLUGIN_DOC_DIR);
}
echo json_encode(['copyKept'=>$copyKept, 'published'=>$published, 'result'=>$result, 'attempts'=>PluginSuperpowersMailer::$attempts,
    'writes'=>$DB->writes, 'sizes'=>$DB->sizes, 'sender'=>$DB->sender, 'audit'=>$DB->calls, 'timeline_ids'=>$DB->timelineIds, 'authors'=>PluginSuperpowersTimeline::$authors,
    'phases'=>PluginSuperpowersActionstate::$phases, 'updates'=>Ticket::$updates,
    'solutions'=>ITILSolution::$added, 'ticket_status'=>Ticket::$status, 'messages'=>Session::$messages], JSON_THROW_ON_ERROR);
