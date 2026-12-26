<?php
declare(strict_types=1);

// Keep these out of bootstrap: isolated tests provide incompatible GLPI doubles.
function __(string $message, string $domain = ''): string
{
    return $message;
}

class Ticket extends CommonGLPI
{
    public static function getSolvedStatusArray(): array { return [5]; }
    public static bool $loadable = true;
    public static int $entityId = 27;

    /** @param array<string, mixed> $fields */
    public function __construct(private array $fields = [])
    {
    }

    public function getFromDB(int $id): bool
    {
        return self::$loadable && $id > 0;
    }

    public function canViewItem(): bool
    {
        return true;
    }

    public function getField(string $field): mixed
    {
        if (array_key_exists($field, $this->fields)) {
            return $this->fields[$field];
        }
        return $field === 'entities_id' ? self::$entityId : null;
    }
}

class Config
{
    public static array $configuration = [];
    public static function getConfigurationValues(string $context, array $keys): array {
        return array_intersect_key(self::$configuration[$context] ?? [], array_flip($keys));
    }
    public static function setConfigurationValues(string $context, array $values): void {
        self::$configuration[$context] = $values + (self::$configuration[$context] ?? []);
    }
    public static ?int $requestedEntity = null;
    public static array $sender = [
        'email' => 'entity-sender@example.test',
        'name' => 'Ticket Entity',
    ];

    public static function getEmailSender(?int $entities_id = null): array
    {
        self::$requestedEntity = $entities_id;
        return self::$sender;
    }
}

class Session
{
    public static bool $canReadCosts = false;
    public static bool $canAccessEntity = true;

    public static function getCurrentInterface(): string
    {
        return 'central';
    }

    public static function haveAccessToEntity(int $entity): bool
    {
        return self::$canAccessEntity;
    }

    public static function haveRight(string $right, int $access): bool
    {
        if ($right === 'ticket' && $access === UPDATE) {
            return true;
        }
        return $right === 'ticketcost' && $access === READ && self::$canReadCosts;
    }

    public static function getLoginUserID(): int
    {
        return 1;
    }
}

class User
{
    public static int $loads = 0;
    public static function getUsersIdByEmails(string $email, array $conditions): array
    {
        return $email === 'known@example.test' ? [12] : [];
    }

    public function getFromDB(int $id): bool
    {
        ++self::$loads;
        return true;
    }

    public function getField(string $field): string
    {
        return $field === 'firstname' ? 'A <B>' : '';
    }
}

class NotificationTargetTicket
{
    /** @var array<string, mixed> */
    public array $data = [];
    public ?string $mode = null;
    public bool $responseAllowed = true;

    public function setMode(string $mode): void
    {
        $this->mode = $mode;
    }

    public function setAllowResponse(bool $allowed): void
    {
        $this->responseAllowed = $allowed;
    }
}
