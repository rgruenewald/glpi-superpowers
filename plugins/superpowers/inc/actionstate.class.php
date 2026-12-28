<?php
/** Session-bound tokens and filesystem claims shared by all outbound actions. */
final class PluginSuperpowersActionstate
{
    public const TTL = 86400;

    /** Separate session namespace: reply tokens cannot create new tickets. */
    public static function replyToken(int $ticket, int $user): string
    {
        if (($_SESSION['superpowers_cleanup'] ?? 0) <= time()) {
            self::cleanup();
            $_SESSION['superpowers_cleanup'] = time() + 3600;
        }
        $token = bin2hex(random_bytes(24));
        $_SESSION['superpowers_replies'][$token] = [
            'token' => $token, 'tickets_id' => $ticket, 'users_id' => $user, 'expires' => time() + self::TTL,
        ];
        return $token;
    }

    public static function replyContext(string $token, int $ticket, int $user): ?array
    {
        $context = $_SESSION['superpowers_replies'][$token] ?? null;
        return $context && $context['users_id'] === $user && $context['tickets_id'] === $ticket
            && $context['expires'] > time() ? $context : null;
    }

    public static function directory(array $context): string
    {
        $dir = GLPI_PLUGIN_DOC_DIR . '/superpowers/.outbound/' . $context['token'];
        if (is_link(dirname($dir)) || is_link($dir)) {
            throw new RuntimeException('Invalid outbound directory.');
        }
        if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
            throw new RuntimeException('Could not create outbound context.');
        }
        return $dir;
    }

    public static function uploads(array $context): string
    {
        $path = self::directory($context) . '/uploads';
        if (is_link($path)) {
            throw new RuntimeException('Invalid upload directory.');
        }
        return $path;
    }

    /** Hold this lock until the request completes; session locks alone are insufficient. */
    public static function lock(array $context)
    {
        $path = self::directory($context) . '/lock';
        if (is_link($path)) {
            throw new RuntimeException('Invalid outbound lock.');
        }
        $handle = fopen($path, 'c');
        if ($handle === false || !flock($handle, LOCK_EX)) {
            throw new RuntimeException('Could not lock outbound context.');
        }
        // Keep the original creation time across late uploads and state changes.
        if (isset($context['expires']) && !touch($path, $context['expires'] - self::TTL)) {
            fclose($handle);
            throw new RuntimeException('Could not timestamp outbound context.');
        }
        return $handle;
    }

    public static function state(array $context): array
    {
        $path = self::directory($context) . '/state.json';
        if (!is_file($path)) {
            return ['phase'=>'open', 'tickets_id'=>0];
        }
        $state = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        if (!is_array($state)) {
            throw new RuntimeException('Invalid outbound state.');
        }
        return $state;
    }

    public static function saveState(array $context, array $state): void
    {
        $path = self::directory($context) . '/state.json';
        $json = json_encode($state, JSON_THROW_ON_ERROR);
        if (file_put_contents($path . '.tmp', $json, LOCK_EX) !== strlen($json) || !rename($path . '.tmp', $path)) {
            throw new RuntimeException('Could not persist outbound state.');
        }
    }

    /** Delete expired temporary contexts; ticket attachments and audit records remain untouched. */
    public static function cleanup(): void
    {
        $root = GLPI_PLUGIN_DOC_DIR . '/superpowers/.outbound';
        foreach (glob($root . '/*', GLOB_ONLYDIR) ?: [] as $dir) {
            if (is_link($root) || is_link($dir) || is_link($dir . '/uploads') || is_link($dir . '/lock')
                || !preg_match('/^[a-f0-9]{48}$/D', basename($dir))) {
                continue;
            }
            $cutoff = time() - self::TTL;
            if (filemtime($dir) > $cutoff && (!is_file($dir . '/lock') || filemtime($dir . '/lock') > $cutoff)) {
                continue;
            }
            $handle = fopen($dir . '/lock', 'c');
            if ($handle === false || !flock($handle, LOCK_EX | LOCK_NB)) {
                if (is_resource($handle)) { fclose($handle); }
                continue;
            }
            foreach (glob($dir . '/uploads/*') ?: [] as $file) {
                if (is_file($file) && !is_link($file)) { unlink($file); }
            }
            if (is_dir($dir . '/uploads')) { rmdir($dir . '/uploads'); }
            foreach (['state.json', 'state.json.tmp'] as $name) {
                if (is_file($dir . '/' . $name)) { unlink($dir . '/' . $name); }
            }
            unlink($dir . '/lock');
            rmdir($dir);
            flock($handle, LOCK_UN);
            fclose($handle);
        }
        foreach ($_SESSION['superpowers_replies'] ?? [] as $token=>$context) {
            if ($context['expires'] <= time()) { unset($_SESSION['superpowers_replies'][$token]); }
        }
        foreach ($_SESSION['superpowers_proactive'] ?? [] as $token=>$context) {
            if ($context['expires'] <= time()) { unset($_SESSION['superpowers_proactive'][$token]); }
        }
    }
}
