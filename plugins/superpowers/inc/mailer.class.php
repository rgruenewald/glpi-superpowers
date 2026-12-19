<?php
/**
 * inc/mailer.class.php — build and send exactly one email through
 * GLPI's direct `GLPIMailer` transport. It uses GLPI's core SMTP
 * configuration but never invokes the notification delivery pipeline.
 */
class PluginSuperpowersMailer
{
    /**
     * @param array{
     *     from: string,
     *     from_name?: string,
     *     to: list<string>,
     *     cc?: list<string>,
     *     bcc?: list<string>,
     *     subject: string,
     *     body_html?: string,
     *     body_text?: string,
     *     is_html?: bool,
     *     attachments?: list<array{path:string,filename?:string,mime?:string}>,
     *     inline_images?: list<array{path:string,cid:string,name?:string,mime?:string}>,
     * } $email
     *
     * @return array{status:string,msg_id:?string,error:?string}
     */
    public static function send(array $email): array
    {
        try {
            $mailer = new GLPIMailer();
            $message = $mailer->getEmail();
            $message->from(new \Symfony\Component\Mime\Address(
                $email['from'],
                (string) ($email['from_name'] ?? ''),
            ));
            foreach ($email['to'] as $address) {
                $message->addTo($address);
            }
            foreach ($email['cc'] ?? [] as $address) {
                $message->addCc($address);
            }
            foreach ($email['bcc'] ?? [] as $address) {
                $message->addBcc($address);
            }
            $message->subject($email['subject']);

            $isHtml = (bool) ($email['is_html'] ?? !empty($email['body_html']));
            if ($isHtml) {
                $message->html((string) ($email['body_html'] ?? ''));
                $message->text((string) ($email['body_text'] ?? ''));
            } else {
                $message->text((string) ($email['body_text'] ?? ''));
            }

            foreach ($email['attachments'] ?? [] as $attachment) {
                $filename = (string) ($attachment['filename'] ?? '');
                $mime = (string) ($attachment['mime'] ?? '');
                $message->attachFromPath(
                    $attachment['path'],
                    $filename !== '' ? $filename : null,
                    $mime !== '' ? $mime : null,
                );
            }
            foreach ($email['inline_images'] ?? [] as $image) {
                $name = (string) ($image['name'] ?? '');
                $mime = (string) ($image['mime'] ?? '');
                $part = \Symfony\Component\Mime\Part\DataPart::fromPath(
                    $image['path'],
                    $name !== '' ? $name : null,
                    $mime !== '' ? $mime : null,
                );
                $part->asInline()->setContentId($image['cid']);
                $message->addPart($part);
            }

            if (!$mailer->send()) {
                return [
                    'status' => 'failed',
                    'msg_id' => null,
                    'error' => __('Unable to send email.', 'superpowers'),
                ];
            }
        } catch (\Throwable) {
            return [
                'status' => 'failed',
                'msg_id' => null,
                'error' => __('Unable to send email.', 'superpowers'),
            ];
        }

        // The transport already accepted the message, even if its ID is unavailable.
        try {
            $messageId = $message->getHeaders()->get('Message-Id')?->getBodyAsString();
        } catch (\Throwable) {
            $messageId = null;
        }
        return ['status' => 'sent', 'msg_id' => $messageId, 'error' => null];
    }
}
