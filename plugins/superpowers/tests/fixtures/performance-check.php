<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\PerformanceCheck;

require __DIR__ . '/../../src/PerformanceCheck.php';

const READ = 1;
const UPDATE = 2;
class Session
{
    public const DEBUG_MODE = 2;
    public const NORMAL_MODE = 0;
    public static int $rights = UPDATE;
    public static function haveRight(string $key, int $right): bool
    {
        return $key === 'config' && (self::$rights & $right) !== 0;
    }
}
class CronTask
{
    public static int $calls = 0;
    public static function mustRunWebTasks(): bool
    {
        if (++self::$calls === 2) {
            throw new RuntimeException('private');
        }
        return self::$calls === 1;
    }
}
$DB = new class {
    public int $calls = 0;
    public function doQuery(string $sql): array
    {
        if (++$this->calls === 2 || $sql !== 'SELECT @@GLOBAL.general_log AS enabled') {
            throw new RuntimeException('private');
        }
        return ['enabled' => ['1', null, 0, 'private'][$this->calls - 1]];
    }
    public function fetchAssoc(array $row): array { return $row; }
};
function expectCheck(bool $ok): void
{
    if (!$ok) {
        throw new RuntimeException('Unexpected performance diagnosis');
    }
}
$unknown = PerformanceCheck::read();
expectCheck($DB->calls === 0 && CronTask::$calls === 0 && $unknown['generalLog'] === null && $unknown['webTasks'] === null);
expectCheck($unknown['debug'] === null && $unknown['cacheWritable'] === null);
Session::$rights = READ;
PerformanceCheck::read();
expectCheck($DB->calls === 0 && CronTask::$calls === 0);
Session::$rights |= UPDATE;
$_SESSION['glpi_use_mode'] = Session::DEBUG_MODE;
$warn = PerformanceCheck::read();
expectCheck($warn['debug'] && $warn['generalLog'] && $warn['webTasks']);
$failed = PerformanceCheck::read();
expectCheck($failed['generalLog'] === null && $failed['webTasks'] === null && !str_contains(json_encode($failed), 'private'));
$_SESSION['glpi_use_mode'] = Session::NORMAL_MODE;
$off = PerformanceCheck::read();
expectCheck($off['debug'] === false && $off['generalLog'] === false && $off['webTasks'] === false);
expectCheck(PerformanceCheck::read()['generalLog'] === null);
