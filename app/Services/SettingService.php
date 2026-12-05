<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\SystemSetting;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class SettingService
{
    public const ALLOWED_KEYS = [
        'institution_name',
        'institution_logo',
        'currency_code',
        'tax_rate',
        'invoice_prefix',
        'receipt_prefix',
        'default_due_days',
        'operating_hours_start',
        'operating_hours_end',
        'working_days',
        'expiry_alert_days',
        'program_full_alert_percent',
        'session_timeout_minutes',
    ];

    public function getAll(): Collection
    {
        return SystemSetting::all()->pluck('setting_value', 'setting_key');
    }

    public function update(array $settings, ?string $ipAddress = null): Collection
    {
        // Check for any disallowed keys (D16)
        foreach (array_keys($settings) as $key) {
            if (! in_array($key, self::ALLOWED_KEYS, true)) {
                throw new BusinessRuleException("المفتاح {$key} غير مسموح بتعديله في إعدادات النظام", 'INVALID_SETTING_KEY', 422);
            }
        }

        return DB::transaction(function () use ($settings, $ipAddress) {
            $oldValues = SystemSetting::whereIn('setting_key', array_keys($settings))
                ->pluck('setting_value', 'setting_key')
                ->toArray();

            foreach ($settings as $key => $value) {
                SystemSetting::where('setting_key', $key)->update([
                    'setting_value' => (string) $value,
                ]);
            }

            AuditLogger::log(
                action: 'SETTINGS_UPDATED',
                entityType: 'SystemSetting',
                oldValues: $oldValues,
                newValues: $settings,
                reason: 'تحديث إعدادات النظام',
                ipAddress: $ipAddress
            );

            return $this->getAll();
        });
    }

    public function uploadLogo(UploadedFile $file, ?string $ipAddress = null): string
    {
        // D17: png/jpg, max 2 MB, stored on private local disk, path stored in setting institution_logo
        $path = $file->store('logos', 'local');

        DB::transaction(function () use ($path, $ipAddress) {
            $old = SystemSetting::where('setting_key', 'institution_logo')->value('setting_value');

            SystemSetting::where('setting_key', 'institution_logo')->update([
                'setting_value' => $path,
            ]);

            AuditLogger::log(
                action: 'SETTING_LOGO_UPDATED',
                entityType: 'SystemSetting',
                oldValues: ['institution_logo' => $old],
                newValues: ['institution_logo' => $path],
                reason: 'تحديث شعار الحاضنة',
                ipAddress: $ipAddress
            );
        });

        return $path;
    }
}

