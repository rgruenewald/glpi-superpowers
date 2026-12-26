<?php
/**
 * ajax/upload_image.php — inline image under generated id.
 */
require_once __DIR__ . '/../inc/bootstrap.php';

Session::checkLoginUser();
if (!\GlpiPlugin\Superpowers\Modules::enabled('mailer')) {
    throw new \Glpi\Exception\Http\AccessDeniedHttpException();
}
header('Content-Type: application/json; charset=utf-8');

// Keep the action lock through storage and response.
$upload = new \GlpiPlugin\Superpowers\Ticketmailer\UploadRequest();
$dest_dir = $upload->directoryFor('image');
$id = bin2hex(random_bytes(16));
$stored = $id . '.img';
$path = $dest_dir . '/' . $stored;
if (!move_uploaded_file((string) $_FILES['image']['tmp_name'], $path)) {
    http_response_code(500);
    echo json_encode(['error' => __('Could not store uploaded file.', 'superpowers')]);
    exit;
}

$mime = PluginSuperpowersHook::trustedMime($path);
if (!str_starts_with($mime, 'image/')) {
    @unlink($path);
    http_response_code(415);
    echo json_encode(['error' => __('Only image files can be embedded inline.', 'superpowers')]);
    exit;
}
$cid = 'img-' . $id . '@superpowers';

echo json_encode([
    'id'     => $id,
    'stored' => $stored,
    'path'   => $stored,
    'cid'    => $cid,
    'mime'   => $mime,
    'size'   => (int) $_FILES['image']['size'],
    'csrf'   => Session::getNewCSRFToken(true),
]);
