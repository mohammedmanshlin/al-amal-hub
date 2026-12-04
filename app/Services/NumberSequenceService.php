<?php

namespace App\Services;

use App\Models\NumberSequence;
use App\Models\SystemSetting;
use Illuminate\Support\Facades\DB;

class NumberSequenceService
{
    /**
     * Generate the next formatted sequence number with row locking inside a transaction.
     */
    public static function getNext(string $keyPrefix, int $padding = 6, bool $includeYear = false): string
    {
        $year = now()->format('Y');
        $seqKey = $includeYear ? "{$keyPrefix}-{$year}" : $keyPrefix;

        $sequence = NumberSequence::where('seq_key', $seqKey)->lockForUpdate()->first();

        if (! $sequence) {
            $sequence = NumberSequence::create([
                'seq_key' => $seqKey,
                'current_value' => 0,
            ]);
            $sequence = NumberSequence::where('seq_key', $seqKey)->lockForUpdate()->first();
        }

        $nextValue = $sequence->current_value + 1;
        $sequence->current_value = $nextValue;
        $sequence->save();

        $paddedNumber = str_pad((string) $nextValue, $padding, '0', STR_PAD_LEFT);

        if ($includeYear) {
            return "{$keyPrefix}-{$year}-{$paddedNumber}";
        }

        return "{$keyPrefix}-{$paddedNumber}";
    }

    public static function nextCustomerCode(): string
    {
        return self::getNext('CUS', 6, false);
    }

    public static function nextContractNumber(): string
    {
        return self::getNext('CON', 6, true);
    }

    public static function nextInvoiceNumber(): string
    {
        $prefix = SystemSetting::where('setting_key', 'invoice_prefix')->value('setting_value') ?: 'INV';
        return self::getNext($prefix, 6, true);
    }

    public static function nextReceiptNumber(): string
    {
        $prefix = SystemSetting::where('setting_key', 'receipt_prefix')->value('setting_value') ?: 'RCP';
        return self::getNext($prefix, 6, true);
    }
}

