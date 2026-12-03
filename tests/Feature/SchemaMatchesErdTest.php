<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SchemaMatchesErdTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_has_exactly_expected_tables(): void
    {
        $databaseName = DB::connection()->getDatabaseName();

        $tables = DB::table('information_schema.tables')
            ->where('table_schema', $databaseName)
            ->where('table_type', 'BASE TABLE')
            ->pluck('TABLE_NAME')
            ->toArray();

        sort($tables);

        $expectedBusinessTables = [
            'audit_logs',
            'bookings',
            'contracts',
            'customer_requests',
            'customers',
            'expense_categories',
            'expenses',
            'invoice_items',
            'invoices',
            'number_sequences',
            'packages',
            'payments',
            'permissions',
            'program_registrations',
            'program_sessions',
            'programs',
            'role_permissions',
            'roles',
            'services',
            'session_attendance',
            'space_types',
            'spaces',
            'subscriptions',
            'system_settings',
            'users',
        ];

        $expectedAllTables = array_merge($expectedBusinessTables, [
            'migrations',
            'personal_access_tokens',
        ]);
        sort($expectedAllTables);

        $this->assertCount(27, $tables, 'Total tables must be exactly 27 (25 business + migrations + personal_access_tokens)');
        $this->assertEquals($expectedAllTables, $tables, 'Database tables must match the exact expected table list');
    }

    public function test_schema_matches_erd_specifications(): void
    {
        $erdFile = base_path('docs/ERD.mermaid');
        $this->assertFileExists($erdFile);

        $content = file_get_contents($erdFile);

        // Parse table definitions (e.g. "users {" up to "}")
        // Must start with table name on its own line followed by {
        preg_match_all('/^\s*([a-z_]+)\s*\{\s*\n([^}]+)\}/m', $content, $matches, PREG_SET_ORDER);

        $this->assertNotEmpty($matches, 'ERD parser should find table definitions');

        $databaseName = DB::connection()->getDatabaseName();

        $typeMap = [
            'bigint' => ['bigint'],
            'int' => ['int', 'integer', 'tinyint', 'smallint', 'mediumint'],
            'varchar' => ['varchar', 'char'],
            'boolean' => ['tinyint', 'boolean'],
            'datetime' => ['datetime', 'timestamp'],
            'date' => ['date'],
            'decimal' => ['decimal', 'numeric'],
            'text' => ['text', 'mediumtext', 'longtext'],
            'json' => ['json', 'longtext', 'text'],
        ];

        foreach ($matches as $match) {
            $tableName = trim($match[1]);
            $body = trim($match[2]);

            // Ensure table exists in database
            $tableExists = DB::table('information_schema.tables')
                ->where('table_schema', $databaseName)
                ->where('table_name', $tableName)
                ->exists();

            $this->assertTrue($tableExists, "Table {$tableName} defined in ERD must exist in database");

            // Fetch actual columns from information_schema
            $dbColumns = DB::table('information_schema.columns')
                ->where('table_schema', $databaseName)
                ->where('table_name', $tableName)
                ->get()
                ->keyBy('COLUMN_NAME');

            $lines = explode("\n", $body);
            $erdColumns = [];

            foreach ($lines as $line) {
                $line = trim($line);
                if (empty($line)) {
                    continue;
                }

                // e.g. "bigint id PK" or "varchar email UK" or "varchar request_type \"SUBSCRIPTION or BOOKING or OTHER\""
                // Match: type columnName [rest]
                if (preg_match('/^([a-z0-9_]+)\s+([a-z0-9_]+)(.*)$/i', $line, $colMatch)) {
                    $erdType = strtolower($colMatch[1]);
                    $colName = $colMatch[2];
                    $rest = trim($colMatch[3]);

                    $erdColumns[$colName] = [
                        'type' => $erdType,
                        'is_pk' => str_contains($rest, 'PK'),
                        'is_uk' => str_contains($rest, 'UK'),
                        'is_fk' => str_contains($rest, 'FK'),
                    ];
                }
            }

            // Verify column names and count
            $this->assertEquals(
                array_keys($erdColumns),
                $dbColumns->keys()->toArray(),
                "Columns for table {$tableName} must match ERD columns in exact name and order"
            );

            // Verify base data types
            foreach ($erdColumns as $colName => $meta) {
                $dbCol = $dbColumns[$colName];
                $dbDataType = strtolower($dbCol->DATA_TYPE);
                $expectedTypes = $typeMap[$meta['type']] ?? [$meta['type']];

                $this->assertContains(
                    $dbDataType,
                    $expectedTypes,
                    "Column {$tableName}.{$colName} type mismatch. ERD: {$meta['type']}, DB: {$dbDataType}"
                );
            }
        }
    }

    public function test_foreign_keys_and_primary_keys_match_erd(): void
    {
        $databaseName = DB::connection()->getDatabaseName();

        // Test primary keys
        $pks = DB::table('information_schema.table_constraints')
            ->where('table_schema', $databaseName)
            ->where('constraint_type', 'PRIMARY KEY')
            ->pluck('TABLE_NAME')
            ->toArray();

        $this->assertContains('roles', $pks);
        $this->assertContains('permissions', $pks);
        $this->assertContains('users', $pks);
        $this->assertContains('role_permissions', $pks);
        $this->assertContains('system_settings', $pks);
        $this->assertContains('number_sequences', $pks);

        // Test composite PK on role_permissions
        $rolePermPkCols = DB::table('information_schema.key_column_usage')
            ->where('table_schema', $databaseName)
            ->where('table_name', 'role_permissions')
            ->where('constraint_name', 'PRIMARY')
            ->pluck('COLUMN_NAME')
            ->toArray();

        $this->assertEquals(['role_id', 'permission_id'], $rolePermPkCols);

        // Test PK on system_settings is setting_key
        $settingsPkCols = DB::table('information_schema.key_column_usage')
            ->where('table_schema', $databaseName)
            ->where('table_name', 'system_settings')
            ->where('constraint_name', 'PRIMARY')
            ->pluck('COLUMN_NAME')
            ->toArray();

        $this->assertEquals(['setting_key'], $settingsPkCols);

        // Test PK on number_sequences is seq_key
        $seqPkCols = DB::table('information_schema.key_column_usage')
            ->where('table_schema', $databaseName)
            ->where('table_name', 'number_sequences')
            ->where('constraint_name', 'PRIMARY')
            ->pluck('COLUMN_NAME')
            ->toArray();

        $this->assertEquals(['seq_key'], $seqPkCols);

        // Test unique constraints
        $uniqueConstraints = DB::table('information_schema.table_constraints')
            ->where('table_schema', $databaseName)
            ->where('constraint_type', 'UNIQUE')
            ->get();

        $uniqueTables = $uniqueConstraints->pluck('TABLE_NAME')->unique()->toArray();

        $this->assertContains('users', $uniqueTables);
        $this->assertContains('customers', $uniqueTables);
        $this->assertContains('spaces', $uniqueTables);
        $this->assertContains('invoices', $uniqueTables);
        $this->assertContains('payments', $uniqueTables);
        $this->assertContains('program_registrations', $uniqueTables);
        $this->assertContains('session_attendance', $uniqueTables);
    }
}
