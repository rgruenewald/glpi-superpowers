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
    const READ = 1, UPDATE = 2;
    final class Session
    {
        public static function getCurrentInterface(): string { return 'central'; }
        public static function haveRight(string $name, int $right): bool { return true; }
    }
    final class Ticket
    {
        public static string $rightname = 'ticket';
        public array $fields = [];
        public function getID(): int { return $this->fields['id']; }
        public function isDeleted(): bool { return false; }
        public function isSolved(bool $closed): bool { return false; }
        public function canAssignToMe(): bool { return false; }
        public function can(int $id, int $right): bool { return $id === 7 && $this->getFromDB($id); }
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
    rejected(8, 'note');
    $revision = TicketDetails::quick(7, 'note', '', '')['revision'];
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
