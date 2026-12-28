<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Spam\Quarantine;
use GlpiPlugin\Superpowers\Spam\Receiver;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../src/Spam/Receiver.php';
require_once __DIR__ . '/../src/Spam/Quarantine.php';

if (!class_exists('Rule')) {
    class Rule
    {
        public const PATTERN_IS = 0;
        public const REGEX_MATCH = 6;
    }
}

final class SpamReceiverTest extends TestCase
{
    private SpamRuleDatabase $db;
    private mixed $previous;

    protected function setUp(): void
    {
        $this->previous = $GLOBALS['DB'] ?? null;
        $GLOBALS['DB'] = $this->db = new SpamRuleDatabase();
    }

    protected function tearDown(): void
    {
        $GLOBALS['DB'] = $this->previous;
    }

    public function testBoundedSnapshotRotatesAcrossMissingAndExpungedCursors(): void
    {
        $ids = [1, 4, 10, 99, 4294967295];
        foreach ([0, 1, 2, 4, 9, 10, 99, 100, 4294967295] as $last) {
            $after = array_filter($ids, static fn(int $id): bool => $id > $last);
            $before = array_filter($ids, static fn(int $id): bool => $id <= $last);
            for ($limit = 1; $limit < count($ids); ++$limit) {
                self::assertSame(array_slice([...$after, ...$before], 0, $limit),
                    Quarantine::fetchWindow($ids, $last, $limit));
            }
        }
    }

    public function testEarlyCoverageAndEqualRankConflictAcrossBatches(): void
    {
        for ($i = 1; $i <= 200; ++$i) {
            $this->db->add($i, $i, '7', '0');
        }
        self::assertSame(0, Receiver::destination(7));
        self::assertSame([[1], [1]], $this->db->requests);
        $this->db->rules[2]['ranking'] = 1;
        $this->db->actions[2]['value'] = '8';
        self::assertNull(Receiver::destination(7));
        $this->db->rules[2]['ranking'] = 2;
        $this->db->actions[1]['value'] = '9';
        self::assertSame(9, Receiver::destination(7));
    }

    public function testBothDetailQueriesStayBoundedForLateCoverage(): void
    {
        for ($i = 1; $i <= 200; ++$i) {
            $this->db->add($i, $i, '7', '3');
            if ($i < 200) {
                $this->db->criteria[$i]['criteria'] = 'subject';
            }
        }
        self::assertSame(3, Receiver::destination(7));
        self::assertSame(range(1, 200), $this->db->actionIds);
        self::assertLessThanOrEqual(16, count($this->db->requests));
        self::assertLessThanOrEqual(32, max(array_map('count', $this->db->requests)));
        $this->db->actions[179]['value'] = 'dynamic';
        self::assertNull(Receiver::destination(7));
    }

    public function testLateCoverageBatchesAndSkipsForeignActions(): void
    {
        for ($i = 200; $i > 1; --$i) {
            $this->db->add($i, 201 - $i, '8', '42');
        }
        self::assertNull(Receiver::destination(7));
        self::assertSame([], $this->db->actionIds);
        $this->db->add(1, 200, '7', '3');
        $this->db->requests = [];
        self::assertSame(3, Receiver::destination(7));
        self::assertSame([1], $this->db->actionIds);
        self::assertLessThanOrEqual(10, count($this->db->requests));
        self::assertLessThanOrEqual(32, max(array_map('count', $this->db->requests)));
    }

    public function testEmptyRulesMissingRowsAndMultipleCriteriaDoNotProveCoverage(): void
    {
        self::assertNull(Receiver::destination(7));
        self::assertSame([], $this->db->requests);
        $this->db->add(1, 1, '7', '5');
        $this->db->add(2, 2, '7', '5');
        unset($this->db->actions[1], $this->db->criteria[2]);
        self::assertNull(Receiver::destination(7));
        $this->db->add(3, 3, '8', '6');
        $this->db->criteria[5] = $this->db->criteria[3];
        $this->db->add(4, 4, '7', '5');
        self::assertNull(Receiver::destination(7));
        unset($this->db->criteria[5]);
        self::assertSame(5, Receiver::destination(7));
    }

    public function testManualRefusalCatchAllAndConflictingActions(): void
    {
        $this->db->add(1, 1, '7', '1');
        $this->db->actions[1]['field'] = '_refuse_email_with_response';
        $this->db->add(2, 2, '/.*/', '4');
        $this->db->criteria[2]['criteria'] = 'subject';
        $this->db->criteria[2]['condition'] = Rule::REGEX_MATCH;
        self::assertNull(Receiver::destination(7));
        self::assertSame(4, Receiver::destination(7, true));
        $this->db->actions[1]['field'] = '_refuse_email_no_response';
        self::assertSame(4, Receiver::destination(7));
        $this->db->actions[] = ['value' => '6'] + $this->db->actions[2];
        self::assertNull(Receiver::destination(7, true));
    }
}

final class SpamRuleDatabase
{
    public array $rules = [];
    public array $criteria = [];
    public array $actions = [];
    public array $requests = [];
    public array $actionIds = [];

    public function add(int $id, int $ranking, string $pattern, string $value): void
    {
        $this->rules[$id] = compact('id', 'ranking');
        $this->criteria[$id] = ['rules_id' => $id, 'criteria' => 'mailcollector', 'condition' => Rule::PATTERN_IS, 'pattern' => $pattern];
        $this->actions[$id] = ['rules_id' => $id, 'field' => 'entities_id', 'action_type' => 'assign', 'value' => $value];
    }

    public function request(array $query): ArrayIterator
    {
        if ($query['FROM'] === 'glpi_rules') {
            TestCase::assertSame(['sub_type' => 'RuleMailCollector', 'is_active' => 1], $query['WHERE']);
            TestCase::assertSame('ranking ASC', $query['ORDER']);
            $rules = $this->rules;
            usort($rules, static fn($a, $b) => $a['ranking'] <=> $b['ranking']);
            return new ArrayIterator($rules);
        }
        $this->requests[] = $ids = (array) $query['WHERE']['rules_id'];
        $rows = match ($query['FROM']) {
            'glpi_rulecriterias' => $this->criteria,
            'glpi_ruleactions' => $this->actions,
        };
        if ($query['FROM'] === 'glpi_ruleactions') {
            array_push($this->actionIds, ...$ids);
        }
        return new ArrayIterator(array_filter($rows, static fn($row) => in_array($row['rules_id'], $ids, true)));
    }
}
