<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class Slow implements ShouldQueue
{
    use Queueable;

    public $timeout = 300;

    public function __construct(public int $seconds) {}

    public function handle(): void
    {
        file_put_contents('/tmp/slow.log', "start{$this->seconds}\n", FILE_APPEND);
        for ($i = 0; $i < $this->seconds; $i++) sleep(1);
        file_put_contents('/tmp/slow.log', "end{$this->seconds}\n", FILE_APPEND);
    }
}
