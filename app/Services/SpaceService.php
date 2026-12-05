<?php

namespace App\Services;

use App\Enums\SpaceBookingMode;
use App\Enums\SpaceStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Booking;
use App\Models\Space;
use App\Models\SpaceType;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class SpaceService
{
    // --- Space Types ---

    public function listTypes(): Collection
    {
        return SpaceType::all();
    }

    public function createType(array $data, ?string $ipAddress = null): SpaceType
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $type = SpaceType::create([
                'name' => $data['name'],
                'booking_mode' => $data['booking_mode'],
                'is_active' => $data['is_active'] ?? true,
            ]);

            AuditLogger::log(
                action: 'SPACE_TYPE_CREATED',
                entityType: 'SpaceType',
                entityId: $type->id,
                newValues: ['name' => $type->name, 'booking_mode' => $type->booking_mode->value],
                reason: 'تعريف نوع مساحة جديد',
                ipAddress: $ipAddress
            );

            return $type;
        });
    }

    public function updateType(SpaceType $type, array $data, ?string $ipAddress = null): SpaceType
    {
        return DB::transaction(function () use ($type, $data, $ipAddress) {
            $oldValues = $type->only(['name', 'booking_mode']);

            $type->update([
                'name' => $data['name'] ?? $type->name,
                'booking_mode' => $data['booking_mode'] ?? $type->booking_mode,
            ]);

            AuditLogger::log(
                action: 'SPACE_TYPE_UPDATED',
                entityType: 'SpaceType',
                entityId: $type->id,
                oldValues: $oldValues,
                newValues: $type->only(['name', 'booking_mode']),
                reason: 'تحديث نوع المساحة',
                ipAddress: $ipAddress
            );

            return $type;
        });
    }

    // --- Spaces ---

    public function listSpaces(array $filters = []): Collection
    {
        $query = Space::with(['type', 'service']);

        if (! empty($filters['type_id'])) {
            $query->where('type_id', $filters['type_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['service_id'])) {
            $query->where('service_id', $filters['service_id']);
        }

        return $query->get();
    }

    public function createSpace(array $data, ?string $ipAddress = null): Space
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $space = Space::create([
                'code' => $data['code'],
                'name' => $data['name'],
                'type_id' => $data['type_id'],
                'service_id' => $data['service_id'] ?? null,
                'capacity' => $data['capacity'] ?? 1,
                'status' => $data['status'] ?? SpaceStatus::ACTIVE,
                'location' => $data['location'] ?? null,
                'description' => $data['description'] ?? null,
            ]);

            AuditLogger::log(
                action: 'SPACE_CREATED',
                entityType: 'Space',
                entityId: $space->id,
                newValues: ['code' => $space->code, 'name' => $space->name, 'capacity' => $space->capacity],
                reason: 'إضافة مساحة جديدة',
                ipAddress: $ipAddress
            );

            return $space;
        });
    }

    public function updateSpace(Space $space, array $data, ?string $ipAddress = null): Space
    {
        return DB::transaction(function () use ($space, $data, $ipAddress) {
            $oldValues = $space->only(['name', 'type_id', 'service_id', 'capacity', 'location', 'description']);

            $space->update([
                'name' => $data['name'] ?? $space->name,
                'type_id' => $data['type_id'] ?? $space->type_id,
                'service_id' => array_key_exists('service_id', $data) ? $data['service_id'] : $space->service_id,
                'capacity' => $data['capacity'] ?? $space->capacity,
                'location' => array_key_exists('location', $data) ? $data['location'] : $space->location,
                'description' => array_key_exists('description', $data) ? $data['description'] : $space->description,
            ]);

            AuditLogger::log(
                action: 'SPACE_UPDATED',
                entityType: 'Space',
                entityId: $space->id,
                oldValues: $oldValues,
                newValues: $space->only(['name', 'type_id', 'service_id', 'capacity', 'location', 'description']),
                reason: 'تحديث بيانات المساحة',
                ipAddress: $ipAddress
            );

            return $space;
        });
    }

    public function updateStatus(Space $space, SpaceStatus $status, ?string $ipAddress = null): Space
    {
        return DB::transaction(function () use ($space, $status, $ipAddress) {
            $oldStatus = $space->status->value;
            $space->status = $status;
            $space->save();

            AuditLogger::log(
                action: 'SPACE_STATUS_UPDATED',
                entityType: 'Space',
                entityId: $space->id,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => $status->value],
                reason: 'تغيير حالة المساحة',
                ipAddress: $ipAddress
            );

            return $space;
        });
    }

    /**
     * FR-053: عرض المساحات المتاحة لفترة وعدد مقاعد مطلوب
     */
    public function getAvailability(Carbon $startAt, Carbon $endAt, int $seats = 1, ?int $typeId = null): array
    {
        $query = Space::with(['type', 'service'])->where('status', SpaceStatus::ACTIVE);

        if ($typeId) {
            $query->where('type_id', $typeId);
        }

        $spaces = $query->get();
        $available = [];
        $unavailable = [];

        foreach ($spaces as $space) {
            $check = app(BookingService::class)->checkCapacityConflict($space, $startAt, $endAt, $seats);

            if ($check['has_conflict']) {
                $unavailable[] = [
                    'space' => $space,
                    'reason' => $check['reason'],
                    'conflicts' => $check['conflicts'],
                ];
            } else {
                $available[] = [
                    'space' => $space,
                    'available_seats' => $space->type->booking_mode === SpaceBookingMode::EXCLUSIVE ? 1 : ($space->capacity - $check['max_occupied_seats']),
                ];
            }
        }

        return [
            'available' => $available,
            'unavailable' => $unavailable,
        ];
    }
}

