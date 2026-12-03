<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\ContractController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\CustomerRequestController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ExpenseCategoryController;
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\PackageController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProgramController;
use App\Http\Controllers\Api\ProgramRegistrationController;
use App\Http\Controllers\Api\ProgramSessionController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\ServiceController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\SpaceController;
use App\Http\Controllers\Api\SpaceTypeController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Auth Routes
    Route::prefix('auth')->group(function () {
        Route::post('login', [AuthController::class, 'login']);

        Route::middleware(['auth:sanctum', 'permission:auth'])->group(function () {
            Route::post('logout', [AuthController::class, 'logout']);
            Route::get('me', [AuthController::class, 'me']);
            Route::post('change-password', [AuthController::class, 'changePassword']);
        });
    });

    // Protected Routes
    Route::middleware(['auth:sanctum'])->group(function () {
        // Users Routes
        Route::get('users', [UserController::class, 'index'])->middleware('permission:users.view');
        Route::post('users', [UserController::class, 'store'])->middleware('permission:users.create');
        Route::get('users/{id}', [UserController::class, 'show'])->middleware('permission:users.view');
        Route::put('users/{id}', [UserController::class, 'update'])->middleware('permission:users.update');
        Route::post('users/{id}/deactivate', [UserController::class, 'deactivate'])->middleware('permission:users.deactivate');
        Route::post('users/{id}/activate', [UserController::class, 'activate'])->middleware('permission:users.deactivate');
        Route::post('users/{id}/reset-password', [UserController::class, 'resetPassword'])->middleware('permission:users.update');

        // Roles & Permissions Routes
        Route::get('roles', [RoleController::class, 'index'])->middleware('permission:roles.manage');
        Route::post('roles', [RoleController::class, 'store'])->middleware('permission:roles.manage');
        Route::get('roles/{id}', [RoleController::class, 'show'])->middleware('permission:roles.manage');
        Route::put('roles/{id}', [RoleController::class, 'update'])->middleware('permission:roles.manage');
        Route::put('roles/{id}/permissions', [RoleController::class, 'updatePermissions'])->middleware('permission:roles.manage');
        Route::get('permissions', [RoleController::class, 'permissions'])->middleware('permission:roles.manage');

        // Settings Routes
        Route::get('settings', [SettingController::class, 'index'])->middleware('permission:settings.manage');
        Route::put('settings', [SettingController::class, 'update'])->middleware('permission:settings.manage');
        Route::post('settings/logo', [SettingController::class, 'uploadLogo'])->middleware('permission:settings.manage');

        // Audit Logs Routes
        Route::get('audit-logs', [AuditLogController::class, 'index'])->middleware('permission:audit.view');

        // Customers Routes (Phase 5)
        Route::get('customers/check-duplicates', [CustomerController::class, 'checkDuplicates'])->middleware('permission:customers.view');
        Route::get('customers', [CustomerController::class, 'index'])->middleware('permission:customers.view');
        Route::post('customers', [CustomerController::class, 'store'])->middleware('permission:customers.create');
        Route::get('customers/{id}', [CustomerController::class, 'show'])->middleware('permission:customers.view');
        Route::put('customers/{id}', [CustomerController::class, 'update'])->middleware('permission:customers.update');
        Route::post('customers/{id}/deactivate', [CustomerController::class, 'deactivate'])->middleware('permission:customers.deactivate');
        Route::post('customers/{id}/activate', [CustomerController::class, 'activate'])->middleware('permission:customers.deactivate');
        Route::get('customers/{id}/profile', [CustomerController::class, 'profile'])->middleware('permission:customers.view');
        Route::get('customers/{id}/statement', [CustomerController::class, 'statement'])->middleware('permission:customers.view');

        // Customer Requests Routes (Phase 5)
        Route::get('customer-requests', [CustomerRequestController::class, 'index'])->middleware('permission:customers.view');
        Route::post('customer-requests', [CustomerRequestController::class, 'store'])->middleware('permission:customers.create');
        Route::get('customer-requests/{id}', [CustomerRequestController::class, 'show'])->middleware('permission:customers.view');
        Route::put('customer-requests/{id}', [CustomerRequestController::class, 'update'])->middleware('permission:customers.update');
        Route::post('customer-requests/{id}/status', [CustomerRequestController::class, 'changeStatus'])->middleware('permission:customers.update');

        // Catalog Routes: Services (Phase 5)
        Route::get('services', [ServiceController::class, 'index'])->middleware('permission:catalog.view');
        Route::post('services', [ServiceController::class, 'store'])->middleware('permission:catalog.create');
        Route::get('services/{id}', [ServiceController::class, 'show'])->middleware('permission:catalog.view');
        Route::put('services/{id}', [ServiceController::class, 'update'])->middleware('permission:catalog.update');
        Route::post('services/{id}/deactivate', [ServiceController::class, 'deactivate'])->middleware('permission:catalog.deactivate');
        Route::post('services/{id}/activate', [ServiceController::class, 'activate'])->middleware('permission:catalog.deactivate');

        // Catalog Routes: Packages (Phase 5)
        Route::get('packages', [PackageController::class, 'index'])->middleware('permission:catalog.view');
        Route::post('packages', [PackageController::class, 'store'])->middleware('permission:catalog.create');
        Route::get('packages/{id}', [PackageController::class, 'show'])->middleware('permission:catalog.view');
        Route::put('packages/{id}', [PackageController::class, 'update'])->middleware('permission:catalog.update');
        Route::post('packages/{id}/deactivate', [PackageController::class, 'deactivate'])->middleware('permission:catalog.deactivate');
        Route::post('packages/{id}/activate', [PackageController::class, 'activate'])->middleware('permission:catalog.deactivate');

        // Contracts Routes (Phase 5)
        Route::get('contracts', [ContractController::class, 'index'])->middleware('permission:subscriptions.view');
        Route::post('contracts', [ContractController::class, 'store'])->middleware('permission:subscriptions.create');
        Route::get('contracts/{id}', [ContractController::class, 'show'])->middleware('permission:subscriptions.view');
        Route::put('contracts/{id}', [ContractController::class, 'update'])->middleware('permission:subscriptions.create');
        Route::post('contracts/{id}/file', [ContractController::class, 'uploadFile'])->middleware('permission:subscriptions.create');
        Route::get('contracts/{id}/file', [ContractController::class, 'downloadFile'])->middleware('permission:subscriptions.view');
        Route::post('contracts/{id}/status', [ContractController::class, 'changeStatus'])->middleware('permission:subscriptions.cancel');

        // Subscriptions Routes (Phase 8)
        Route::get('subscriptions', [SubscriptionController::class, 'index'])->middleware('permission:subscriptions.view');
        Route::post('subscriptions', [SubscriptionController::class, 'store'])->middleware('permission:subscriptions.create');
        Route::get('subscriptions/{id}', [SubscriptionController::class, 'show'])->middleware('permission:subscriptions.view');
        Route::put('subscriptions/{id}', [SubscriptionController::class, 'update'])->middleware('permission:subscriptions.update');
        Route::post('subscriptions/{id}/activate', [SubscriptionController::class, 'activate'])->middleware('permission:subscriptions.update');
        Route::post('subscriptions/{id}/suspend', [SubscriptionController::class, 'suspend'])->middleware('permission:subscriptions.update');
        Route::post('subscriptions/{id}/reactivate', [SubscriptionController::class, 'reactivate'])->middleware('permission:subscriptions.update');
        Route::post('subscriptions/{id}/cancel', [SubscriptionController::class, 'cancel'])->middleware('permission:subscriptions.cancel');
        Route::post('subscriptions/{id}/renew', [SubscriptionController::class, 'renew'])->middleware('permission:subscriptions.create');

        // Programs Routes (Phase 9)
        Route::get('programs', [ProgramController::class, 'index'])->middleware('permission:programs.view');
        Route::post('programs', [ProgramController::class, 'store'])->middleware('permission:programs.create');
        Route::get('programs/{id}', [ProgramController::class, 'show'])->middleware('permission:programs.view');
        Route::put('programs/{id}', [ProgramController::class, 'update'])->middleware('permission:programs.update');

        // Program Sessions Routes (Phase 9)
        Route::get('programs/{id}/sessions', [ProgramSessionController::class, 'index'])->middleware('permission:programs.view');
        Route::post('programs/{id}/sessions', [ProgramSessionController::class, 'store'])->middleware('permission:programs.create');
        Route::get('program-sessions/{id}', [ProgramSessionController::class, 'show'])->middleware('permission:programs.view');
        Route::put('program-sessions/{id}', [ProgramSessionController::class, 'update'])->middleware('permission:programs.update');
        Route::post('program-sessions/{id}/cancel', [ProgramSessionController::class, 'cancel'])->middleware('permission:programs.cancel');
        Route::get('program-sessions/{id}/attendance', [ProgramSessionController::class, 'getAttendance'])->middleware('permission:programs.view');
        Route::post('program-sessions/{id}/attendance', [ProgramSessionController::class, 'recordAttendance'])->middleware('permission:programs.update');

        // Program Registrations Routes (Phase 9)
        Route::get('programs/{id}/registrations', [ProgramRegistrationController::class, 'index'])->middleware('permission:programs.view');
        Route::post('programs/{id}/registrations', [ProgramRegistrationController::class, 'store'])->middleware('permission:programs.create');
        Route::get('program-registrations/{id}', [ProgramRegistrationController::class, 'show'])->middleware('permission:programs.view');
        Route::post('program-registrations/{id}/confirm', [ProgramRegistrationController::class, 'confirm'])->middleware('permission:programs.update');
        Route::post('program-registrations/{id}/promote', [ProgramRegistrationController::class, 'promote'])->middleware('permission:programs.update');
        Route::post('program-registrations/{id}/cancel', [ProgramRegistrationController::class, 'cancel'])->middleware('permission:programs.cancel');

        // Space Types Routes (Phase 6)
        Route::get('space-types', [SpaceTypeController::class, 'index'])->middleware('permission:spaces.view');
        Route::post('space-types', [SpaceTypeController::class, 'store'])->middleware('permission:spaces.create');
        Route::get('space-types/{id}', [SpaceTypeController::class, 'show'])->middleware('permission:spaces.view');
        Route::put('space-types/{id}', [SpaceTypeController::class, 'update'])->middleware('permission:spaces.update');

        // Spaces Routes (Phase 6)
        Route::get('spaces/availability', [SpaceController::class, 'availability'])->middleware('permission:spaces.view');
        Route::get('spaces', [SpaceController::class, 'index'])->middleware('permission:spaces.view');
        Route::post('spaces', [SpaceController::class, 'store'])->middleware('permission:spaces.create');
        Route::get('spaces/{id}', [SpaceController::class, 'show'])->middleware('permission:spaces.view');
        Route::put('spaces/{id}', [SpaceController::class, 'update'])->middleware('permission:spaces.update');
        Route::put('spaces/{id}/status', [SpaceController::class, 'updateStatus'])->middleware('permission:spaces.update');

        // Bookings Routes (Phase 6)
        Route::get('bookings/check-availability', [BookingController::class, 'checkAvailability'])->middleware('permission:bookings.view');
        Route::get('bookings', [BookingController::class, 'index'])->middleware('permission:bookings.view');
        Route::post('bookings', [BookingController::class, 'store'])->middleware('permission:bookings.create');
        Route::get('bookings/{id}', [BookingController::class, 'show'])->middleware('permission:bookings.view');
        Route::put('bookings/{id}', [BookingController::class, 'update'])->middleware('permission:bookings.update');
        Route::post('bookings/{id}/confirm', [BookingController::class, 'confirm'])->middleware('permission:bookings.confirm');
        Route::post('bookings/{id}/reject', [BookingController::class, 'reject'])->middleware('permission:bookings.confirm');
        Route::post('bookings/{id}/cancel', [BookingController::class, 'cancel'])->middleware('permission:bookings.cancel');

        // Invoices Routes (Phase 7)
        Route::get('invoices', [InvoiceController::class, 'index'])->middleware('permission:invoices.view');
        Route::post('invoices', [InvoiceController::class, 'store'])->middleware('permission:invoices.create');
        Route::get('invoices/{id}', [InvoiceController::class, 'show'])->middleware('permission:invoices.view');
        Route::put('invoices/{id}', [InvoiceController::class, 'update'])->middleware('permission:invoices.create');
        Route::post('invoices/{id}/void', [InvoiceController::class, 'void'])->middleware('permission:invoices.void');
        Route::get('invoices/{id}/pdf', [InvoiceController::class, 'pdf'])->middleware('permission:invoices.view');
        Route::post('invoices/{id}/payments', [PaymentController::class, 'store'])->middleware('permission:payments.create');

        // Payments Routes (Phase 7)
        Route::get('payments', [PaymentController::class, 'index'])->middleware('permission:payments.view');
        Route::post('payments', [PaymentController::class, 'store'])->middleware('permission:payments.create');
        Route::get('payments/{id}', [PaymentController::class, 'show'])->middleware('permission:payments.view');
        Route::get('payments/{id}/pdf', [PaymentController::class, 'pdf'])->middleware('permission:payments.view');
        Route::get('payments/{id}/receipt-pdf', [PaymentController::class, 'pdf'])->middleware('permission:payments.view');

        // Expense Categories Routes (Phase 7)
        Route::get('expense-categories', [ExpenseCategoryController::class, 'index'])->middleware('permission:expenses.view');
        Route::post('expense-categories', [ExpenseCategoryController::class, 'store'])->middleware('permission:expenses.create');
        Route::get('expense-categories/{id}', [ExpenseCategoryController::class, 'show'])->middleware('permission:expenses.view');
        Route::put('expense-categories/{id}', [ExpenseCategoryController::class, 'update'])->middleware('permission:expenses.update');

        // Expenses Routes (Phase 7)
        Route::get('expenses', [ExpenseController::class, 'index'])->middleware('permission:expenses.view');
        Route::post('expenses', [ExpenseController::class, 'store'])->middleware('permission:expenses.create');
        Route::get('expenses/{id}', [ExpenseController::class, 'show'])->middleware('permission:expenses.view');
        Route::put('expenses/{id}', [ExpenseController::class, 'update'])->middleware('permission:expenses.update');
        Route::post('expenses/{id}/void', [ExpenseController::class, 'void'])->middleware('permission:expenses.void');

        // Reports Routes (Phase 10)
        Route::get('reports/bookings', [ReportController::class, 'bookings'])->middleware('permission:reports_operational.view');
        Route::get('reports/occupancy', [ReportController::class, 'occupancy'])->middleware('permission:reports_operational.view');
        Route::get('reports/revenue', [ReportController::class, 'revenue'])->middleware('permission:reports_financial.view');
        Route::get('reports/subscriptions', [ReportController::class, 'subscriptions'])->middleware('permission:reports_operational.view');
        Route::get('reports/expenses', [ReportController::class, 'expenses'])->middleware('permission:reports_financial.view');
        Route::get('reports/receivables', [ReportController::class, 'receivables'])->middleware('permission:reports_financial.view');
        Route::get('reports/program-participants', [ReportController::class, 'programParticipants'])->middleware('permission:reports_operational.view');

        // Dashboard Routes (Phase 10)
        Route::get('dashboard/kpis', [DashboardController::class, 'kpis'])->middleware('permission:dashboard.operational|dashboard.financial');
        Route::get('dashboard/alerts', [DashboardController::class, 'alerts'])->middleware('permission:dashboard.operational|dashboard.financial');
    });
});
