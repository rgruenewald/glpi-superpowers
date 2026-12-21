<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\TestCase;

final class ReplyPolicyTest extends TestCase
{
    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testEntityDefaultDoesNotDependOnDatabaseScanOrder(): void
    {
        require_once __DIR__ . '/../inc/replypolicy.class.php';
        global $DB;
        $DB = new class {
            public array $rows = [
                ['id' => 1, 'entities_id' => 4, 'profiles_id' => null, 'mode' => 'promoted'],
                ['id' => 2, 'entities_id' => 4, 'profiles_id' => null, 'mode' => 'available'],
                ['id' => 3, 'entities_id' => 4, 'profiles_id' => 7, 'mode' => 'available'],
            ];

            public function request(array $query): array
            {
                $rows = array_filter($this->rows, static fn($row) =>
                    $row['entities_id'] === $query['WHERE']['entities_id']
                    && $row['profiles_id'] === $query['WHERE']['profiles_id']);
                if (($query['ORDER'] ?? []) === ['id ASC']) {
                    usort($rows, static fn($a, $b) => $a['id'] <=> $b['id']);
                }
                return array_slice($rows, 0, $query['LIMIT']);
            }
        };
        self::assertSame('promoted', PluginSuperpowersReplyPolicy::effectivePolicy(4, 8));
        $DB->rows = array_reverse($DB->rows);
        self::assertSame('promoted', PluginSuperpowersReplyPolicy::effectivePolicy(4, 8));
        self::assertSame('available', PluginSuperpowersReplyPolicy::effectivePolicy(4, 7));
        self::assertSame('available', PluginSuperpowersReplyPolicy::effectivePolicy(5, 8));
    }
}
