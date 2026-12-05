<?php

namespace Database\Seeders;

use App\Models\ExpenseCategory;
use App\Models\Permission;
use App\Models\Role;
use App\Models\SpaceType;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Roles
        $rolesData = [
            'SYS_ADMIN' => ['name' => 'SYS_ADMIN', 'description' => 'مدير النظام', 'is_system' => true],
            'MANAGEMENT' => ['name' => 'MANAGEMENT', 'description' => 'الإدارة', 'is_system' => true],
            'OPERATIONS' => ['name' => 'OPERATIONS', 'description' => 'التشغيل', 'is_system' => true],
            'FINANCE' => ['name' => 'FINANCE', 'description' => 'المالية', 'is_system' => true],
        ];

        $roles = [];
        foreach ($rolesData as $key => $data) {
            $roles[$key] = Role::updateOrCreate(['name' => $data['name']], $data);
        }

        // 2. Exactly 46 Permissions
        $permissionsData = [
            ['code' => 'customers.view', 'module' => 'customers', 'description' => 'عرض العملاء'],
            ['code' => 'customers.create', 'module' => 'customers', 'description' => 'إضافة عميل'],
            ['code' => 'customers.update', 'module' => 'customers', 'description' => 'تعديل عميل'],
            ['code' => 'customers.deactivate', 'module' => 'customers', 'description' => 'تعطيل عميل'],

            ['code' => 'catalog.view', 'module' => 'catalog', 'description' => 'عرض الخدمات والباقات'],
            ['code' => 'catalog.create', 'module' => 'catalog', 'description' => 'إضافة خدمة أو باقة'],
            ['code' => 'catalog.update', 'module' => 'catalog', 'description' => 'تعديل خدمة أو باقة'],
            ['code' => 'catalog.deactivate', 'module' => 'catalog', 'description' => 'تعطيل خدمة أو باقة'],

            ['code' => 'subscriptions.view', 'module' => 'subscriptions', 'description' => 'عرض الاشتراكات'],
            ['code' => 'subscriptions.create', 'module' => 'subscriptions', 'description' => 'إنشاء اشتراك'],
            ['code' => 'subscriptions.update', 'module' => 'subscriptions', 'description' => 'تعديل اشتراك'],
            ['code' => 'subscriptions.cancel', 'module' => 'subscriptions', 'description' => 'إلغاء اشتراك'],

            ['code' => 'spaces.view', 'module' => 'spaces', 'description' => 'عرض المساحات'],
            ['code' => 'spaces.create', 'module' => 'spaces', 'description' => 'إضافة مساحة'],
            ['code' => 'spaces.update', 'module' => 'spaces', 'description' => 'تعديل مساحة'],
            ['code' => 'spaces.deactivate', 'module' => 'spaces', 'description' => 'تعطيل مساحة'],

            ['code' => 'bookings.view', 'module' => 'bookings', 'description' => 'عرض الحجوزات'],
            ['code' => 'bookings.create', 'module' => 'bookings', 'description' => 'إنشاء حجز'],
            ['code' => 'bookings.update', 'module' => 'bookings', 'description' => 'تعديل حجز'],
            ['code' => 'bookings.cancel', 'module' => 'bookings', 'description' => 'إلغاء حجز'],
            ['code' => 'bookings.confirm', 'module' => 'bookings', 'description' => 'تأكيد أو رفض حجز'],

            ['code' => 'invoices.view', 'module' => 'invoices', 'description' => 'عرض الفواتير'],
            ['code' => 'invoices.create', 'module' => 'invoices', 'description' => 'إصدار فاتورة'],
            ['code' => 'invoices.void', 'module' => 'invoices', 'description' => 'إلغاء فاتورة'],

            ['code' => 'payments.view', 'module' => 'payments', 'description' => 'عرض الدفعات'],
            ['code' => 'payments.create', 'module' => 'payments', 'description' => 'تسجيل دفعة'],
            ['code' => 'payments.refund', 'module' => 'payments', 'description' => 'تسجيل استرداد'],

            ['code' => 'expenses.view', 'module' => 'expenses', 'description' => 'عرض المصروفات'],
            ['code' => 'expenses.create', 'module' => 'expenses', 'description' => 'إضافة مصروف'],
            ['code' => 'expenses.update', 'module' => 'expenses', 'description' => 'تعديل مصروف'],
            ['code' => 'expenses.void', 'module' => 'expenses', 'description' => 'إلغاء مصروف'],

            ['code' => 'programs.view', 'module' => 'programs', 'description' => 'عرض البرامج'],
            ['code' => 'programs.create', 'module' => 'programs', 'description' => 'إضافة برنامج'],
            ['code' => 'programs.update', 'module' => 'programs', 'description' => 'تعديل برنامج'],
            ['code' => 'programs.cancel', 'module' => 'programs', 'description' => 'إلغاء برنامج'],

            ['code' => 'reports_operational.view', 'module' => 'reports', 'description' => 'عرض التقارير التشغيلية'],
            ['code' => 'reports_financial.view', 'module' => 'reports', 'description' => 'عرض التقارير المالية'],

            ['code' => 'dashboard.operational', 'module' => 'dashboard', 'description' => 'لوحة التحكم التشغيلية'],
            ['code' => 'dashboard.financial', 'module' => 'dashboard', 'description' => 'لوحة التحكم المالية'],

            ['code' => 'users.view', 'module' => 'users', 'description' => 'عرض المستخدمين'],
            ['code' => 'users.create', 'module' => 'users', 'description' => 'إضافة مستخدم'],
            ['code' => 'users.update', 'module' => 'users', 'description' => 'تعديل مستخدم'],
            ['code' => 'users.deactivate', 'module' => 'users', 'description' => 'تعطيل مستخدم'],

            ['code' => 'roles.manage', 'module' => 'roles', 'description' => 'إدارة الأدوار والصلاحيات'],
            ['code' => 'settings.manage', 'module' => 'settings', 'description' => 'إدارة إعدادات النظام'],

            ['code' => 'audit.view', 'module' => 'audit', 'description' => 'عرض سجل التدقيق'],
        ];

        $perms = [];
        foreach ($permissionsData as $pData) {
            $perms[$pData['code']] = Permission::updateOrCreate(['code' => $pData['code']], $pData);
        }

        // 3. Role-Permission Grants according to Section 6.2 Table
        // ALL = all 4 roles
        $allRoles = [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['OPERATIONS']->id, $roles['FINANCE']->id];

        $grants = [
            'customers.view' => $allRoles,
            'customers.create' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],
            'customers.update' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],
            'customers.deactivate' => [$roles['SYS_ADMIN']->id],

            'catalog.view' => $allRoles,
            'catalog.create' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id],
            'catalog.update' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id],
            'catalog.deactivate' => [$roles['SYS_ADMIN']->id],

            'subscriptions.view' => $allRoles,
            'subscriptions.create' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],
            'subscriptions.update' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],
            'subscriptions.cancel' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],

            'spaces.view' => $allRoles,
            'spaces.create' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id],
            'spaces.update' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id],
            'spaces.deactivate' => [$roles['SYS_ADMIN']->id],

            'bookings.view' => $allRoles,
            'bookings.create' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],
            'bookings.update' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],
            'bookings.cancel' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['OPERATIONS']->id],
            'bookings.confirm' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['OPERATIONS']->id],

            'invoices.view' => $allRoles,
            'invoices.create' => [$roles['SYS_ADMIN']->id, $roles['FINANCE']->id],
            'invoices.void' => [$roles['SYS_ADMIN']->id, $roles['FINANCE']->id],

            'payments.view' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['FINANCE']->id],
            'payments.create' => [$roles['SYS_ADMIN']->id, $roles['FINANCE']->id],
            'payments.refund' => [$roles['SYS_ADMIN']->id, $roles['FINANCE']->id],

            'expenses.view' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['FINANCE']->id],
            'expenses.create' => [$roles['SYS_ADMIN']->id, $roles['FINANCE']->id],
            'expenses.update' => [$roles['SYS_ADMIN']->id, $roles['FINANCE']->id],
            'expenses.void' => [$roles['SYS_ADMIN']->id, $roles['FINANCE']->id],

            'programs.view' => $allRoles,
            'programs.create' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['OPERATIONS']->id],
            'programs.update' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['OPERATIONS']->id],
            'programs.cancel' => [$roles['SYS_ADMIN']->id, $roles['OPERATIONS']->id],

            'reports_operational.view' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['OPERATIONS']->id],
            'reports_financial.view' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['FINANCE']->id],

            'dashboard.operational' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['OPERATIONS']->id],
            'dashboard.financial' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id, $roles['FINANCE']->id],

            'users.view' => [$roles['SYS_ADMIN']->id],
            'users.create' => [$roles['SYS_ADMIN']->id],
            'users.update' => [$roles['SYS_ADMIN']->id],
            'users.deactivate' => [$roles['SYS_ADMIN']->id],

            'roles.manage' => [$roles['SYS_ADMIN']->id],
            'settings.manage' => [$roles['SYS_ADMIN']->id],

            'audit.view' => [$roles['SYS_ADMIN']->id, $roles['MANAGEMENT']->id],
        ];

        // Map role_id => array of permission_ids
        $rolePermissions = [
            $roles['SYS_ADMIN']->id => [],
            $roles['MANAGEMENT']->id => [],
            $roles['OPERATIONS']->id => [],
            $roles['FINANCE']->id => [],
        ];

        foreach ($grants as $permCode => $roleIds) {
            $permId = $perms[$permCode]->id;
            foreach ($roleIds as $rId) {
                $rolePermissions[$rId][] = $permId;
            }
        }

        foreach ($rolePermissions as $rId => $pIds) {
            Role::find($rId)->permissions()->sync($pIds);
        }

        // 4. Space Types (Section 6.4)
        $spaceTypesData = [
            ['name' => 'مكتب خاص', 'booking_mode' => 'EXCLUSIVE', 'is_active' => true],
            ['name' => 'مساحة مشتركة', 'booking_mode' => 'PER_SEAT', 'is_active' => true],
            ['name' => 'قاعة اجتماعات', 'booking_mode' => 'EXCLUSIVE', 'is_active' => true],
            ['name' => 'قاعة تدريب', 'booking_mode' => 'EXCLUSIVE', 'is_active' => true],
        ];

        foreach ($spaceTypesData as $stData) {
            SpaceType::updateOrCreate(['name' => $stData['name']], $stData);
        }

        // 5. Expense Categories (Section 6.4)
        $expenseCategoriesData = [
            'إيجار',
            'كهرباء ومياه',
            'إنترنت',
            'صيانة',
            'أخرى',
        ];

        foreach ($expenseCategoriesData as $ecName) {
            ExpenseCategory::updateOrCreate(['name' => $ecName], ['is_active' => true]);
        }

        // 6. Exactly 13 Settings (Section 6.3)
        $settingsData = [
            'institution_name' => ['setting_value' => 'الأمل هب', 'description' => 'اسم الحاضنة'],
            'institution_logo' => ['setting_value' => null, 'description' => 'مسار شعار الحاضنة'],
            'currency_code' => ['setting_value' => 'SAR', 'description' => 'رمز العملة'],
            'tax_rate' => ['setting_value' => '0', 'description' => 'نسبة الضريبة'],
            'invoice_prefix' => ['setting_value' => 'INV', 'description' => 'بادئة رقم الفاتورة'],
            'receipt_prefix' => ['setting_value' => 'RCP', 'description' => 'بادئة رقم الإيصال'],
            'default_due_days' => ['setting_value' => '7', 'description' => 'أيام الاستحقاق الافتراضية للفاتورة'],
            'operating_hours_start' => ['setting_value' => '08:00', 'description' => 'بداية ساعات التشغيل اليومية'],
            'operating_hours_end' => ['setting_value' => '17:00', 'description' => 'نهاية ساعات التشغيل اليومية'],
            'working_days' => ['setting_value' => '1,2,3,4,5,6,7', 'description' => 'أيام العمل بالأسبوع'],
            'expiry_alert_days' => ['setting_value' => '7', 'description' => 'أيام التنبيه قبل انتهاء الاشتراك'],
            'program_full_alert_percent' => ['setting_value' => '80', 'description' => 'نسبة امتلاء البرنامج لإظهار التنبيه'],
            'session_timeout_minutes' => ['setting_value' => '30', 'description' => 'مدة انتهاء الجلسة بعد الخمول بالدقائق'],
        ];

        foreach ($settingsData as $key => $sData) {
            SystemSetting::updateOrCreate(
                ['setting_key' => $key],
                ['setting_value' => $sData['setting_value'], 'description' => $sData['description']]
            );
        }

        // 7. Admin User (Section 6.4)
        $adminPassword = env('ADMIN_INITIAL_PASSWORD', 'Admin@12345');
        User::updateOrCreate(
            ['username' => 'admin'],
            [
                'full_name' => 'مدير النظام',
                'job_title' => 'مدير النظام',
                'phone' => '0500000000',
                'email' => 'admin@alamalhub.local',
                'password_hash' => Hash::make($adminPassword),
                'role_id' => $roles['SYS_ADMIN']->id,
                'is_active' => true,
                'failed_login_attempts' => 0,
            ]
        );

        $this->command->warn('تنبيه أمني: تم إنشاء حساب مدير النظام بكلمة المرور الافتراضية. يرجى تغييرها بعد أول تسجيل دخول.');
    }
}
