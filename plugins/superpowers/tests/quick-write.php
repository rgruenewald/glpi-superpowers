<?php
/** Isolated contracts for the quick-action write boundary. */
declare(strict_types=1);

namespace Glpi\Exception\Http {
    class AccessDeniedHttpException extends \RuntimeException {}
}

namespace GlpiPlugin\Superpowers {
    final class QuickSettings
    {
        public static array $actions = ['note', 'claim', 'transfer'];
        public static function context(): array
        {
            return ['row' => true, 'bulk' => false, 'primary' => self::$actions, 'more' => []];
        }
    }

    final class TicketTransfer
    {
        public static bool $changeStatus = false;
        public static bool $allowWrite = true;
        public static function canNote(\Ticket $ticket, string $note = ''): bool
        {
            return $note === '' || self::$allowWrite;
        }
        public static function addPrivateNote(int $id, string $note): void
        {
            global $DB;
            $DB->notes[] = [$id, $note];
            if (self::$changeStatus) {
                $DB->status = 2;
            }
        }
    }
}

namespace {
    use Glpi\Exception\Http\AccessDeniedHttpException;
    use GlpiPlugin\Superpowers\QuickSettings;
    use GlpiPlugin\Superpowers\TicketDetails;
    use GlpiPlugin\Superpowers\TicketTransfer;

    require __DIR__ . '/../src/TicketDetails.php';
    const READ = 1, UPDATE = 2, GLPI_ROOT = __DIR__;
    function endpoint(array $post, string $method = 'POST'): array
    {
        $_POST = $post;
        $_SERVER['REQUEST_METHOD'] = $method;
        ob_start();
        try {
            require __DIR__ . '/../front/quick.php';
            return json_decode(ob_get_contents(), true, flags: JSON_THROW_ON_ERROR);
        } finally {
            ob_end_clean();
        }
    }
    final class Session
    {
        public static function checkLoginUser(): void {}
        public static function getLoginUserID(): int { return 2; }
        public static function getCurrentInterface(): string { return 'central'; }
        public static function haveRight(string $name, int $right): bool { return true; }
    }
    final class CommonITILActor { public const ASSIGN = 2; }
    function __(string $text, string $domain): string { return $text; }
    final class Ticket
    {
        public static string $rightname = 'ticket';
        public array $fields = [];
        public function getID(): int { return $this->fields['id']; }
        public function isDeleted(): bool { return false; }
        public function isSolved(bool $closed): bool { return false; }
        public static array $assigned = [];
        public function getActorsForType(int $type): array { return self::$assigned; }
        public static bool $allowed = false;
        public function canAssignToMe(): bool { return self::$allowed; }
        public static array $checked = [];
        public function can(int $id, int $right): bool
        {
            self::$checked[] = $id;
            return in_array($id, [7, 9], true) && $this->getFromDB($id);
        }
        public function getFromDB(int $id): bool
        {
            global $DB;
            $this->fields = ['id' => $id, 'status' => $DB->status];
            return true;
        }
    }
    $DB = new class {
        public int $status = 4, $commits = 0, $rollbacks = 0;
        public array $notes = [], $snapshot = [];
        public function request(array $query): Traversable { return new EmptyIterator(); }
        public function doQuery(string $sql): void {}
        public function beginTransaction(): void { $this->snapshot = [$this->status, $this->notes]; }
        public function commit(): void { ++$this->commits; }
        public function rollBack(): void
        {
            ++$this->rollbacks;
            [$this->status, $this->notes] = $this->snapshot;
        }
    };
    function rejected(int $id, string $action, string $revision = '', ?string $reason = null): void
    {
        try {
            TicketDetails::quick($id, $action, $revision, 'private');
        } catch (AccessDeniedHttpException $e) {
            if ($reason === null) {
                return;
            }
            throw $e;
        } catch (DomainException $e) {
            if ($e->getMessage() === $reason) {
                return;
            }
            throw $e;
        }
        throw new RuntimeException('Unexpected success: ' . $action);
    }
    rejected(7, 'transfer');
    rejected(7, 'claim');
    Ticket::$assigned = [['itemtype' => 'User', 'items_id' => 1]];
    rejected(7, 'claim');
    Ticket::$allowed = true;
    $preview = TicketDetails::quick(7, 'claim', '', '');
    if (empty($preview['revision'])) {
        throw new RuntimeException('Native permission must allow assigned tickets');
    }
    Ticket::$allowed = false;
    rejected(7, 'claim', $preview['revision']);
    Ticket::$assigned[] = ['itemtype' => 'User', 'items_id' => 2];
    if (!isset(TicketDetails::quick(7, 'claim', '', '')['unavailable'])) {
        throw new RuntimeException('Missing assignment explanation');
    }
    if (endpoint(['ids' => '7,9', 'action' => 'claim']) !== ['plans' => [['id' => 7, 'unavailable' => 'Assigned to you']]]) {
        throw new RuntimeException('An unavailable claim must stop the batch');
    }
    rejected(7, 'claim', 'stale');
    Ticket::$assigned = [];
    rejected(8, 'note');
    $revision = TicketDetails::quick(7, 'note', '', '')['revision'];
    $single = ['id' => '7', 'action' => 'note'];
    $batch = ['ids' => '9,7', 'action' => 'note'];
    $other = TicketDetails::quick(9, 'note', '', '')['revision'];
    if (endpoint($single) !== ['revision' => $revision] || endpoint($batch) !== ['plans' => [
        ['id' => 9, 'revision' => $other], ['id' => 7, 'revision' => $revision],
    ]]) {
        throw new RuntimeException('Batch and single revisions must match in selection order');
    }
    Ticket::$checked = [];
    if (endpoint(['ids' => '7,8,9'] + $batch) !== ['plans' => [['id' => 7, 'revision' => $revision], ['id' => 8]]]
        || in_array(9, Ticket::$checked, true)) {
        throw new RuntimeException('Stop at the first unreadable ticket');
    }
    Ticket::$checked = [];
    foreach ([['ids' => '1,2,3,4,5,6,7,8,9,10,11'], ['ids' => '7,7'], ['ids' => '7,0'], ['ids' => ['7']],
        ['ids' => '7,9223372036854775808'], ['action' => 'transfer'], ['id' => '7'], ['revision' => $revision],
        ['note' => 'private'], ['id' => '7', 'revision' => $revision, 'note' => 'private'], ['method' => 'GET']] as $invalid) {
        try {
            endpoint($invalid + $batch, $invalid['method'] ?? 'POST');
            throw new RuntimeException('Unexpected batch input accepted');
        } catch (AccessDeniedHttpException) {
        }
    }
    if (Ticket::$checked || $DB->notes || $DB->commits || $DB->rollbacks) {
        throw new RuntimeException('Invalid batch reached ticket or write boundary');
    }
    QuickSettings::$actions = ['claim'];
    rejected(7, 'note', $revision);
    QuickSettings::$actions = ['note'];
    rejected(7, 'note', 'stale', 'conflict');
    TicketTransfer::$allowWrite = false;
    rejected(7, 'note', $revision);
    TicketTransfer::$allowWrite = true;
    TicketTransfer::$changeStatus = true;
    rejected(7, 'note', $revision, 'note');
    if ($DB->rollbacks !== 3 || $DB->notes || $DB->status !== 4 || $DB->commits) {
        throw new RuntimeException('Failed quick writes must roll back');
    }
    TicketTransfer::$changeStatus = false;
    $result = TicketDetails::quick(7, 'note', $revision, 'private');
    if ($result !== ['noted' => 7] || $DB->notes !== [[7, 'private']] || $DB->commits !== 1) {
        throw new RuntimeException('Expected exactly one private note on the selected ticket');
    }
    echo "Quick writes OK\n";
}
