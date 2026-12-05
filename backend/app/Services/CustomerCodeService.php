<?php

namespace App\Services;

use App\Models\Customer;

class CustomerCodeService
{
    private const PREFIX = 'CUST-';
    private const PAD_LENGTH = 4;

    /**
     * Generate the next unique sequential customer code (e.g. CUST-0001).
     * Must be called inside a DB transaction to prevent race conditions.
     */
    public function generateNextCode(): string
    {
        $codes = Customer::withTrashed()
            ->where('customer_code', 'like', self::PREFIX.'%')
            ->lockForUpdate()
            ->pluck('customer_code');

        $maxNumber = 0;

        foreach ($codes as $code) {
            $numericPart = substr((string) $code, strlen(self::PREFIX));
            if (ctype_digit($numericPart)) {
                $value = (int) $numericPart;
                if ($value > $maxNumber) {
                    $maxNumber = $value;
                }
            }
        }

        $nextNumber = $maxNumber + 1;

        return self::PREFIX.str_pad((string) $nextNumber, self::PAD_LENGTH, '0', STR_PAD_LEFT);
    }
}
