<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\StandardFilters;

require __DIR__ . '/../src/Language.php';
require __DIR__ . '/../src/StandardFilters.php';
function check(bool $ok, string $test): void { if (!$ok) throw new RuntimeException($test); }
function __(string $text, string $domain): string {
    return $domain === 'superpowers' && GlpiPlugin\Superpowers\Language::current() === 'fr' && $text === 'My tickets' ? 'Mes tickets' : $text;
}
$_SESSION['glpilanguage'] = 'fr_CA';
check(StandardFilters::editor()['groups']['mine'] === 'Mes tickets', 'French preset groups');
$_SESSION['glpilanguage'] = 'nl_NL';
check(StandardFilters::editor()['groups']['mine'] === 'My tickets', 'English fallback for preset groups');
unset($_SESSION['glpilanguage']);
$defaults = StandardFilters::settings('');
check(count($defaults) === 26 && count(array_filter(array_column($defaults, 'enabled'))) === 13, 'default selection');
check($defaults['mine']['enabled'] && $defaults['all']['enabled'], 'mine and all');
check(StandardFilters::groups('')['archive']['enabled'] && $defaults['solved']['enabled'] && !$defaults['closed']['enabled'], 'archive shows solved only');
check(!StandardFilters::settings('{"all":{"enabled":false,"group":"team","label":"","days":0}}')['all']['enabled'], 'keep explicit opt-out');
$changed = $defaults;
$changed['mine']['enabled'] = false;
$changed['idle']['days'] = 10;
$changed['idle']['label'] = 'Review';
$changed['idle']['group'] = 'mine';
$changed = ['idle' => $changed['idle']] + $changed;
$legacyJson = json_encode($changed);
$json = StandardFilters::validate($legacyJson, $legacyJson);
foreach (['label'=>'Other', 'days'=>12, 'group'=>'archive'] as $field => $value) {
    $modified = $changed;
    $modified['idle'][$field] = $value;
    try { StandardFilters::validate(json_encode($modified), $json); throw new RuntimeException('preset modified'); }
    catch (InvalidArgumentException $e) { check($e->getMessage() === 'standards', 'protected preset'); }
}
check(StandardFilters::settings($json) === $changed, 'order and customization preserved');
check(StandardFilters::criteria('idle', 10)[1]['value'] === '-10DAY', 'age');
check(StandardFilters::criteria('mine', 0)[1]['value'] === 'myself', 'relative user');
foreach (['days'=>0, 'label'=>str_repeat('x', 90), 'group'=>'unknown', 'enabled'=>1] as $key=>$bad) {
    $invalid = $changed;
    $invalid['idle'][$key] = $bad;
    try { StandardFilters::validate(json_encode($invalid), $json); throw new RuntimeException('accepted invalid ' . $key); }
    catch (InvalidArgumentException $e) { check($e->getMessage()==='standards', 'specific validation error'); }
}
$groups = StandardFilters::groups($json);
check(count($groups) === 4 && $groups['team']['enabled'], 'legacy group defaults');
$groups['team'] = ['enabled'=>false, 'ids'=>[12]];
$tree = StandardFilters::validate(json_encode($changed + ['_groups'=>$groups, '_hidden'=>[12]]), $json);
check(StandardFilters::hidden($tree) === [12], 'hidden shared search');
$reordered = StandardFilters::validate(json_encode($changed + ['_groups'=>array_reverse($groups, true)]), $json);
check(StandardFilters::groups($reordered) === $groups, 'fixed section order matches the editor regardless of JSON key order');
foreach (['_hidden'=>null, 'hiddenObject'=>(object) [], 'groupObject'=>(object) []] as $case => $invalid) {
    $submitted = json_decode($tree, true);
    if ($case === 'groupObject') {
        $submitted['_groups']['team']['ids'] = $invalid;
    } else {
        $submitted['_hidden'] = $invalid;
    }
    try { StandardFilters::validate(json_encode($submitted), $tree); throw new RuntimeException('accepted invalid list: ' . $case); }
    catch (InvalidArgumentException $e) { check(in_array($e->getMessage(), ['ids','standards'], true), 'reject malformed lists'); }
}
check(StandardFilters::groups($tree) === $groups && StandardFilters::settings($tree) === $changed, 'preserve child switches');
StandardFilters::checkAssignments($json, $tree, [], [12=>'Visible']);
StandardFilters::checkAssignments($tree, $tree, [], []);
foreach ([[$json,$tree,[],[]], [$tree,$json,[],[]], [$json,$tree,[['ids'=>[12]]],[12=>'Visible']]] as $args) {
    try { StandardFilters::checkAssignments(...$args); throw new RuntimeException('invalid assignment accepted'); }
    catch (InvalidArgumentException $e) { check(in_array($e->getMessage(), ['hidden','ids'], true), 'assignment validation'); }
}
$mine = StandardFilters::criteria('mine', 0);
$legacy = array_merge($mine, [['field'=>'12','searchtype'=>'equals','value'=>'notclosed','link'=>'AND']]);
check(StandardFilters::signature(['criteria'=>$mine]) === StandardFilters::signature(['criteria'=>$legacy]), 'redundant old criterion');
$legacy[2]['link']='OR';
check(StandardFilters::signature(['criteria'=>$legacy]) === null, 'never replace OR groups');
check(StandardFilters::signature(['criteria'=>$mine,'is_deleted'=>'1']) === null, 'trash differs');
check(StandardFilters::worklistFlags(4, [], 7) === ['mine'=>false, 'free'=>true, 'high'=>true], 'no personal assignee');
check(StandardFilters::worklistFlags(3, [8, 7], 7) === ['mine'=>true, 'free'=>false, 'high'=>false], 'multiple assignees');
check(StandardFilters::worklistFlags(3, [8], 7) === ['mine'=>false, 'free'=>false, 'high'=>false], 'assigned to another person');
check(StandardFilters::shortcuts(7) === ['mine'=>['5','7'], 'new'=>['12','1'], 'free'=>['5','0']], 'relative quick filters');
echo "Standard filters OK\n";
