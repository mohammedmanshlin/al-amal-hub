<?php

namespace App\Services;

use App\Models\Package;
use App\Models\Service;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class CatalogService
{
    // --- Services ---

    public function listServices(array $filters = []): Collection
    {
        $query = Service::with('packages');

        if (! empty($filters['category'])) {
            $query->where('category', $filters['category']);
        }

        if (isset($filters['is_active'])) {
            $query->where('is_active', filter_var($filters['is_active'], FILTER_VALIDATE_BOOLEAN));
        }

        return $query->get();
    }

    public function createService(array $data, ?string $ipAddress = null): Service
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $service = Service::create([
                'name' => $data['name'],
                'category' => $data['category'],
                'description' => $data['description'] ?? null,
                'is_active' => $data['is_active'] ?? true,
            ]);

            AuditLogger::log(
                action: 'SERVICE_CREATED',
                entityType: 'Service',
                entityId: $service->id,
                newValues: ['name' => $service->name, 'category' => $service->category->value],
                reason: 'تعريف خدمة جديدة',
                ipAddress: $ipAddress
            );

            return $service;
        });
    }

    public function updateService(Service $service, array $data, ?string $ipAddress = null): Service
    {
        return DB::transaction(function () use ($service, $data, $ipAddress) {
            $oldValues = $service->only(['name', 'category', 'description']);

            $service->update([
                'name' => $data['name'] ?? $service->name,
                'category' => $data['category'] ?? $service->category,
                'description' => array_key_exists('description', $data) ? $data['description'] : $service->description,
            ]);

            AuditLogger::log(
                action: 'SERVICE_UPDATED',
                entityType: 'Service',
                entityId: $service->id,
                oldValues: $oldValues,
                newValues: $service->only(['name', 'category', 'description']),
                reason: 'تحديث بيانات الخدمة',
                ipAddress: $ipAddress
            );

            return $service;
        });
    }

    public function deactivateService(Service $service, ?string $ipAddress = null): Service
    {
        return DB::transaction(function () use ($service, $ipAddress) {
            $service->is_active = false;
            $service->save();

            AuditLogger::log(
                action: 'SERVICE_DEACTIVATED',
                entityType: 'Service',
                entityId: $service->id,
                newValues: ['is_active' => false],
                reason: 'تعطيل الخدمة',
                ipAddress: $ipAddress
            );

            return $service;
        });
    }

    public function activateService(Service $service, ?string $ipAddress = null): Service
    {
        return DB::transaction(function () use ($service, $ipAddress) {
            $service->is_active = true;
            $service->save();

            AuditLogger::log(
                action: 'SERVICE_ACTIVATED',
                entityType: 'Service',
                entityId: $service->id,
                newValues: ['is_active' => true],
                reason: 'تفعيل الخدمة',
                ipAddress: $ipAddress
            );

            return $service;
        });
    }

    // --- Packages ---

    public function listPackages(array $filters = []): Collection
    {
        $query = Package::with('service');

        if (! empty($filters['service_id'])) {
            $query->where('service_id', $filters['service_id']);
        }

        if (! empty($filters['duration_unit'])) {
            $query->where('duration_unit', $filters['duration_unit']);
        }

        if (isset($filters['is_active'])) {
            $query->where('is_active', filter_var($filters['is_active'], FILTER_VALIDATE_BOOLEAN));
        }

        return $query->get();
    }

    public function createPackage(array $data, ?string $ipAddress = null): Package
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $package = Package::create([
                'service_id' => $data['service_id'],
                'name' => $data['name'],
                'duration_unit' => $data['duration_unit'],
                'duration_count' => $data['duration_count'] ?? 1,
                'price' => $data['price'],
                'terms' => $data['terms'] ?? null,
                'is_active' => $data['is_active'] ?? true,
            ]);

            AuditLogger::log(
                action: 'PACKAGE_CREATED',
                entityType: 'Package',
                entityId: $package->id,
                newValues: [
                    'name' => $package->name,
                    'price' => $package->price,
                    'duration_unit' => $package->duration_unit->value,
                ],
                reason: 'تعريف باقة جديدة',
                ipAddress: $ipAddress
            );

            return $package;
        });
    }

    public function updatePackage(Package $package, array $data, ?string $ipAddress = null): Package
    {
        return DB::transaction(function () use ($package, $data, $ipAddress) {
            $oldValues = $package->only(['name', 'duration_unit', 'duration_count', 'price', 'terms']);

            $package->update([
                'name' => $data['name'] ?? $package->name,
                'duration_unit' => $data['duration_unit'] ?? $package->duration_unit,
                'duration_count' => $data['duration_count'] ?? $package->duration_count,
                'price' => $data['price'] ?? $package->price,
                'terms' => array_key_exists('terms', $data) ? $data['terms'] : $package->terms,
            ]);

            AuditLogger::log(
                action: 'PACKAGE_UPDATED',
                entityType: 'Package',
                entityId: $package->id,
                oldValues: $oldValues,
                newValues: $package->only(['name', 'duration_unit', 'duration_count', 'price', 'terms']),
                reason: 'تحديث بيانات الباقة',
                ipAddress: $ipAddress
            );

            return $package;
        });
    }

    public function deactivatePackage(Package $package, ?string $ipAddress = null): Package
    {
        return DB::transaction(function () use ($package, $ipAddress) {
            $package->is_active = false;
            $package->save();

            AuditLogger::log(
                action: 'PACKAGE_DEACTIVATED',
                entityType: 'Package',
                entityId: $package->id,
                newValues: ['is_active' => false],
                reason: 'تعطيل الباقة',
                ipAddress: $ipAddress
            );

            return $package;
        });
    }

    public function activatePackage(Package $package, ?string $ipAddress = null): Package
    {
        return DB::transaction(function () use ($package, $ipAddress) {
            $package->is_active = true;
            $package->save();

            AuditLogger::log(
                action: 'PACKAGE_ACTIVATED',
                entityType: 'Package',
                entityId: $package->id,
                newValues: ['is_active' => true],
                reason: 'تفعيل الباقة',
                ipAddress: $ipAddress
            );

            return $package;
        });
    }
}

