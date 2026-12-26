<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\TicketGroups;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\TestCase;

final class TicketGroupsTest extends TestCase
{
    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testPersonFiltersMatchFullSummaryWithoutGrouping(): void
    {
        require_once __DIR__ . '/../src/TicketGroups.php';
        class_alias(GroupSearch::class, 'Search');
        class_alias(GroupDatabase::class, 'DBConnection');
        function formatUserName($id, $name, $realname, $firstname) { return $name; }
        $db = GroupDatabase::$db = new GroupDatabase();
        $db->users = [['id' => 1, 'name' => 'A'], ['id' => 2, 'name' => 'B']];
        $filter = ['summary_view' => 'people'];
        foreach ([4, 5] as $field) {
            $db->paths = [11 => '2|1', 12 => '1|2', 13 => '', 14 => '1', 15 => '9', 16 => '0', 17 => '2|2'];
            $full = TicketGroups::summary($field, ['visible' => '11,12,13']);
            self::assertSame([11 => '1,2', 12 => '1,2', 13 => ''], $full['membership']);
            self::assertSame(['key' => '1,2', 'start' => 0, 'count' => 2, 'label' => 'A, B'], $full['groups'][0]);
            self::assertSame([
                ['key' => '', 'start' => 2, 'count' => 2, 'label' => ''],
                ['key' => '1', 'label' => 'A', 'count' => 3],
                ['key' => '2', 'label' => 'B', 'count' => 4],
            ], $full['people']);
            self::assertSame($full, TicketGroups::summary($field, $filter + ['visible' => '11,12,13']));
            self::assertSame(['people' => $full['people']], TicketGroups::summary($field, $filter));
            $db->paths = [];
            self::assertSame(['people' => []], TicketGroups::summary($field, $filter));
        }
        self::assertSame(TicketGroups::summary(7, []), TicketGroups::summary(7, $filter));
    }

    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testEntityGroupingSkipsOnlyTheValueLookup(): void
    {
        require_once __DIR__ . '/../src/TicketGroups.php';
        class_alias(GroupSearch::class, 'Search');
        class_alias(GroupDatabase::class, 'DBConnection');
        class_alias(GroupSession::class, 'Session');
        $a = 'Root > East > Team';
        $b = 'Root > West > Team';
        $db = GroupDatabase::$db = new GroupDatabase();
        $db->paths = [11 => $a, 12 => $a, 13 => $a, 14 => $b];
        $db->entities = [['id' => 7, 'completename' => $a]];
        foreach (['11,12' => [11 => $a, 12 => $a], '13,14,99' => [13 => $a, 14 => $b]] as $visible => $members) {
            $request = ['visible' => $visible];
            $expected = ['total' => 4, 'groups' => [
                ['key' => $a, 'start' => 0, 'count' => 3, 'label' => $a],
                ['key' => $b, 'start' => 3, 'count' => 1, 'label' => $b],
            ], 'membership' => $members, 'people' => null];
            $default = $expected;
            $default['groups'][0]['value'] = 7;
            $default['groups'][1]['value'] = null;
            $db->queries = [];
            self::assertSame($default, TicketGroups::summary(80, $request));
            self::assertSame(['tickets', 'glpi_entities'], $db->queries);
            self::assertSame($default, TicketGroups::summary(80, $request + ['summary_view' => 'other']));
            $db->queries = [];
            self::assertSame($expected, TicketGroups::summary(80, $request + ['summary_view' => 'groups']));
            self::assertSame(['tickets'], $db->queries);
        }
        self::assertSame(TicketGroups::summary(7, []), TicketGroups::summary(7, ['summary_view' => 'groups']));
    }
}

final class GroupSession
{
    public static function getActiveEntities(): array { return [7]; }
}

final class GroupSearch
{
    public const LONGSEP = '|';
    public static function manageParams($type, $input): array { return $input + ['criteria' => []]; }
    public static function prepareDatasForSearch($type, $params, $fields): array
    {
        GroupDatabase::$db->field = $fields[0];
        return ['search' => $params];
    }
    public static function constructSQL(&$data): void { $data['sql']['search'] = new self(); }
    public function getQuery(): string { return 'tickets'; }
    public function getParams(): array { return []; }
}

final class GroupDatabase
{
    public static self $db;
    public int $field;
    public array $queries, $entities, $paths, $users;
    public static function getReadConnection(): self { return self::$db; }
    public function prepare($sql): self { $this->queries[] = $sql; return $this; }
    public function executeStatement(): void { reset($this->paths); }
    public function getStatementResult(): self { return $this; }
    public function fetchAssoc(): ?array
    {
        $id = key($this->paths);
        if ($id === null) return null;
        next($this->paths);
        return ['id' => $id, 'ITEM_Ticket_' . $this->field => $this->paths[$id]];
    }
    public function free(): void {}
    public function close(): void {}
    public function request($query): array
    {
        $this->queries[] = $query['FROM'];
        if ($query['FROM'] === 'glpi_users') {
            $users = array_column($this->users, null, 'id');
            $result = [];
            foreach ($query['WHERE']['id'] as $id) {
                if (isset($users[$id])) {
                    $result[] = $users[$id] + ['realname' => '', 'firstname' => ''];
                }
            }
            return $result;
        }
        return $this->entities;
    }
}
