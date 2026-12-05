<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class NoUnexpectedTablesTest extends TestCase
{
    /**
     * R2: Exactly 25 business tables + migrations + personal_access_tokens (27 total).
     */
    public function test_database_contains_strictly_expected_tables(): void
    {
        $expectedTables = [
            'users',
            'roles',
            'permissions',
            'role_permissions',
            'audit_logs',
            'system_settings',
            'number_sequences',
            'customers',
            'customer_requests',
            'services',
            'packages',
            'contracts',
            'subscriptions',
            'space_types',
            'spaces',
            'bookings',
            'programs',
            'program_sessions',
            'program_registrations',
            'session_attendance',
            'invoices',
            'invoice_items',
            'payments',
            'expense_categories',
            'expenses',
            'migrations',
            'personal_access_tokens',
        ];

        sort($expectedTables);

        $databaseName = DB::getDatabaseName();
        $tables = DB::select("
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = ?
        ", [$databaseName]);

        $actualTables = array_map(fn($row) => $row->TABLE_NAME ?? $row->table_name, $tables);
        sort($actualTables);

        $this->assertCount(27, $actualTables, 'Expected exactly 27 tables in the database.');
        $this->assertEquals($expectedTables, $actualTables, 'The database tables do not strictly match the expected 27 tables.');
    }
}

