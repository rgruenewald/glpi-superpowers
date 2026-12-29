<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Ticketmailer;

use PluginSuperpowersActionstate;
use PluginSuperpowersConfig;
use PluginSuperpowersProactive;
use PluginSuperpowersTimelineAction;
use Session;
use Ticket;

/** Keep this instance alive through the response: it owns the action lock. */
final class UploadRequest
{
    /** @var resource|null */
    private mixed $lock = null;

    public function directoryFor(string $field): string
    {
        $result = $this->prepare($_POST, $_GET, $_FILES[$field] ?? null);
        if (is_array($result)) {
            http_response_code($result['status']);
            echo json_encode(['error' => $result['error']]);
            exit;
        }
        return $result;
    }

    /** @return string|array{status:int, error:string} Storage directory or request error. */
    public function prepare(array $post, array $get, ?array $file): string|array
    {
        if (isset($this->lock)) {
            throw new \LogicException('The upload action is already locked by this request.');
        }
        $tickets_id = (int) ($post['tickets_id'] ?? $get['tickets_id'] ?? 0);
        $fileError = $this->fileError($file);
        if (!empty($post['compose_token'])) {
            $context = PluginSuperpowersProactive::context((string) $post['compose_token'], (int) Session::getLoginUserID());
            if ($context === null || !PluginSuperpowersProactive::canUse((int) $context['entities_id'])) {
                return ['status' => 403, 'error' => __('Not allowed.', 'superpowers')];
            }
        } else {
            $ticket = new Ticket();
            if ($tickets_id <= 0 || !$ticket->getFromDB($tickets_id) || !PluginSuperpowersTimelineAction::canUse($ticket)) {
                return ['status' => 403, 'error' => __('Not allowed.', 'superpowers')];
            }
            // A reply form opened before the upgrade cannot send its action token.
            if (!isset($post['reply_token'])) {
                return ['status' => 403, 'error' => __('Drafts stay in this tab only. Reloading can erase them.', 'superpowers')
                    . ' ' . __('Check permissions and reload the ticket.', 'superpowers')];
            }
            $context = PluginSuperpowersActionstate::replyContext(
                (string) $post['reply_token'], $tickets_id, (int) Session::getLoginUserID(),
            );
            if ($context === null) {
                return ['status' => 403, 'error' => __('Not allowed.', 'superpowers')];
            }
            // Reject malformed replies without allocating a staging directory.
            if ($fileError !== null) {
                return $fileError;
            }
        }
        $this->lock = PluginSuperpowersActionstate::lock($context);
        if ($context['expires'] <= time() || PluginSuperpowersActionstate::state($context)['phase'] !== 'open') {
            return ['status' => 409, 'error' => __('This message has already been submitted.', 'superpowers')];
        }

        if ($fileError !== null) {
            return $fileError;
        }

        $directory = PluginSuperpowersActionstate::uploads($context);
        if (!is_dir($directory) && !mkdir($directory, 0o700) && !is_dir($directory)) {
            throw new \RuntimeException('Could not create temporary upload directory.');
        }
        return $directory;
    }

    private function fileError(?array $file): ?array
    {
        if (empty($file) || (int) $file['error'] !== UPLOAD_ERR_OK) {
            return ['status' => 400, 'error' => __('File upload failed.', 'superpowers')];
        }
        if ((int) $file['size'] > PluginSuperpowersConfig::uploadMaxSize()) {
            return ['status' => 413, 'error' => __('File is too large.', 'superpowers')];
        }
        return null;
    }
}
