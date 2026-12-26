<?php
/**
 * ajax/upload.php — store attachment under generated id (v2 A6).
 */
require_once __DIR__ . '/../inc/bootstrap.php';

Session::checkLoginUser();
if (!\GlpiPlugin\Superpowers\Modules::enabled('mailer')) {
    throw new \Glpi\Exception\Http\AccessDeniedHttpException();
}
header('Content-Type: application/json; charset=utf-8');

// Keep the action lock through storage and response.
$upload = new \GlpiPlugin\Superpowers\Ticketmailer\UploadRequest();
$dest_dir = $upload->directoryFor('file');
$id = bin2hex(random_bytes(16));
$orig = basename((string) $_FILES['file']['name']);
$ext = pathinfo($orig, PATHINFO_EXTENSION);
$stored = $id . ($ext !== '' ? ('.' . preg_replace('/[^A-Za-z0-9]+/', '', $ext)) : '');
$path = $dest_dir . '/' . $stored;
if (!move_uploaded_file((string) $_FILES['file']['tmp_name'], $path)) {
    http_response_code(500);
    echo json_encode(['error' => __('Could not store uploaded file.', 'superpowers')]);
    exit;
}

$mime = PluginSuperpowersHook::trustedMime($path);

echo json_encode([
    'id'       => $id,
    'stored'   => $stored,
    'path'     => $stored,
    'filename' => $orig,
    'mime'     => $mime,
    'size'     => (int) $_FILES['file']['size'],
    'csrf'     => Session::getNewCSRFToken(true),
]);
