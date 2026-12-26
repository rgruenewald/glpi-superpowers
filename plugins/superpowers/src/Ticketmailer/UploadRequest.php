<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Ticketmailer;

use PluginSuperpowersActionstate;
use PluginSuperpowersConfig;
use PluginSuperpowersProactive;
use PluginSuperpowersTimelineAction;
use Session;
use Ticket;

/** Keep this instance alive through the response: it owns the proactive action lock. */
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
        $context = null;
        if (!empty($post['compose_token'])) {
            $context = PluginSuperpowersProactive::context((string) $post['compose_token'], (int) Session::getLoginUserID());
            if ($context === null || !PluginSuperpowersProactive::canUse((int) $context['entities_id'])) {
                return ['status' => 403, 'error' => __('Not allowed.', 'superpowers')];
            }
            $this->lock = PluginSuperpowersActionstate::lock($context);
            if ($context['expires'] <= time() || PluginSuperpowersActionstate::state($context)['phase'] !== 'open') {
                return ['status' => 409, 'error' => __('This message has already been submitted.', 'superpowers')];
            }
        } else {
            $ticket = new Ticket();
            if ($tickets_id <= 0 || !$ticket->getFromDB($tickets_id) || !PluginSuperpowersTimelineAction::canUse($ticket)) {
                return ['status' => 403, 'error' => __('Not allowed.', 'superpowers')];
            }
        }

        if (empty($file) || (int) $file['error'] !== UPLOAD_ERR_OK) {
            return ['status' => 400, 'error' => __('File upload failed.', 'superpowers')];
        }
        if ((int) $file['size'] > PluginSuperpowersConfig::uploadMaxSize()) {
            return ['status' => 413, 'error' => __('File is too large.', 'superpowers')];
        }

        $directory = $context !== null
            ? PluginSuperpowersActionstate::directory($context) . '/uploads'
            : GLPI_PLUGIN_DOC_DIR . '/superpowers/' . $tickets_id;
        if (!is_dir($directory)) {
            mkdir($directory, 0o755, true);
        }
        return $directory;
    }
}
