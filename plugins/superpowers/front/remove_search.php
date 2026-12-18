<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\SharedSearchRemoval;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
Session::checkRight('config', UPDATE);
$id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$expected = $_POST['expected'] ?? null;
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !Plugin::isPluginActive('superpowers')
    || Session::getCurrentInterface() !== 'central' || !$id || !is_string($expected)
    || !preg_match('/^[a-f0-9]{64}$/D', $expected) || !SharedSearchRemoval::remove($id, $expected)) {
    throw new Glpi\Exception\Http\AccessDeniedHttpException();
}
header('Content-Type: application/json');
echo json_encode(['removed' => $id], JSON_THROW_ON_ERROR);
