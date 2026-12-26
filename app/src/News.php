<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** Decides what is worth a message, by comparing today's look with what the owner was already told. */
final class News
{
    private const STEPS = [1, 3, 7, 14, 30];

    /** Lost or about to be lost: said the first time it is seen. */
    private const AT_ONCE = ['hold', 'redemption', 'delete'];

    /**
     * @param  array  $result  from Checks::look()
     * @param  ?array  $told  what this gave back last time
     * @return array{0: list<array{kind: string, v: array}>, 1: array} the news, and what to keep for next time
     */
    public static function compare(string $name, array $result, ?array $told): array
    {
        $news = [];
        $first = $told === null;
        $told = ($told ?? []) + ['ends' => null, 'step' => null, 'codes' => [], 'seen' => [], 'ns' => [], 'mx' => []];

        // The end of the registration, once at each step. A renewal brings a new date and starts over.
        if ($result['ends'] !== null) {
            $days = (int) $result['days'];
            if ($told['ends'] !== $result['ends']) {
                $told['ends'] = $result['ends'];
                $told['step'] = null;
            }
            $step = $days < 0 ? -1 : null;
            foreach ($step === null ? self::STEPS : [] as $limit) {
                if ($days <= $limit) {
                    $step = $limit;
                    break;
                }
            }
            if ($step !== null && ($told['step'] === null || $step < $told['step'])) {
                $told['step'] = $step;
                $news[] = ['kind' => $step < 0 ? 'ended' : 'ends', 'v' => ['name' => $result['registered'], 'date' => $result['ends'], 'days' => abs($days)]];
            }
        }

        // Something broke. It has to be there twice in a row, so that one bad minute wakes nobody.
        $bad = [];
        $silent = false;
        foreach ($result['groups'] as $findings) {
            foreach ($findings as $finding) {
                $silent = $silent || $finding['level'] === 'unknown';
                $key = $finding['code'].'|'.($finding['v']['name'] ?? '');
                if ($finding['level'] === 'bad' && ! in_array($finding['code'], ['ends_soon', 'ended'], true)) {
                    $bad[$key] = $finding;
                } elseif ($finding['code'] === 'store_elsewhere') {
                    // A store built outside Shopify leads elsewhere on purpose. It is news only when it starts one day.
                    $bad[$key] = $finding;
                    if ($first) {
                        $told['codes'][] = $key;
                    }
                }
            }
        }
        foreach ($bad as $key => $finding) {
            if (! in_array($key, $told['codes'], true) && (in_array($finding['code'], self::AT_ONCE, true) || in_array($key, $told['seen'], true))) {
                $told['codes'][] = $key;
                $news[] = ['kind' => 'found', 'v' => $finding];
            }
        }
        $told['seen'] = array_keys($bad);
        if (! $silent) {
            $told['codes'] = array_values(array_intersect($told['codes'], $told['seen']));
        }

        // Somebody changed where the domain or its mail is kept.
        foreach (['ns', 'mx'] as $kind) {
            $now = $result[$kind];
            if ($now !== [] && $told[$kind] !== [] && $now !== $told[$kind] && ! $first) {
                $news[] = ['kind' => $kind, 'v' => ['name' => $result['registered'], 'from' => implode(', ', $told[$kind]), 'to' => implode(', ', $now)]];
            }
            $told[$kind] = $now !== [] ? $now : $told[$kind];
        }

        return [$news, $told];
    }
}
