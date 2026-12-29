<?php

namespace App;

use Symfony\Component\Mailer\Envelope;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Email;
use Symfony\Component\Mime\RawMessage;

class FakeMail implements MailerInterface
{
    public function __construct(private string $dir) {}

    public function send(RawMessage $message, ?Envelope $envelope = null): void
    {
        assert($message instanceof Email);
        file_put_contents($this->dir.'/var/sent.log', 'From: '.$message->getFrom()[0]->getAddress().' To: '.$message->getTo()[0]->getAddress().' Subject: '.$message->getSubject()."\n".$message->getTextBody()."\n", FILE_APPEND);
    }
}
