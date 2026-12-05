<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CancelBookingRequest;
use App\Http\Requests\CheckBookingAvailabilityRequest;
use App\Http\Requests\CreateBookingRequest;
use App\Http\Requests\RejectBookingRequest;
use App\Http\Requests\UpdateBookingRequest;
use App\Http\Resources\BookingResource;
use App\Models\Booking;
use App\Models\Space;
use App\Services\BookingService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BookingController extends Controller
{
    public function __construct(
        protected BookingService $bookingService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->only(['space_id', 'customer_id', 'status', 'source', 'from_date', 'to_date']);
        $perPage = (int) $request->input('per_page', 15);

        $bookings = $this->bookingService->list($filters, $perPage);

        return response()->json([
            'data' => BookingResource::collection($bookings->items()),
            'meta' => [
                'current_page' => $bookings->currentPage(),
                'per_page' => $bookings->perPage(),
                'total' => $bookings->total(),
                'last_page' => $bookings->lastPage(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $booking = Booking::with(['space.type', 'customer', 'subscription', 'package'])->findOrFail($id);

        return response()->json([
            'data' => new BookingResource($booking),
        ]);
    }

    public function store(CreateBookingRequest $request): JsonResponse
    {
        $result = $this->bookingService->create($request->validated(), $request->ip());

        return response()->json([
            'data' => new BookingResource($result['booking']),
            'warnings' => $result['warnings'],
            'message' => 'تم إنشاء الحجز بنجاح',
        ], 201);
    }

    public function update(UpdateBookingRequest $request, int $id): JsonResponse
    {
        $booking = Booking::findOrFail($id);
        $result = $this->bookingService->update($booking, $request->validated(), $request->ip());

        return response()->json([
            'data' => new BookingResource($result['booking']),
            'message' => 'تم تحديث الحجز بنجاح',
        ]);
    }

    public function confirm(int $id, Request $request): JsonResponse
    {
        $booking = Booking::findOrFail($id);
        $confirmed = $this->bookingService->confirm($booking, $request->ip());

        return response()->json([
            'data' => new BookingResource($confirmed->load(['space', 'customer'])),
            'message' => 'تم تأكيد الحجز بنجاح',
        ]);
    }

    public function reject(RejectBookingRequest $request, int $id): JsonResponse
    {
        $booking = Booking::findOrFail($id);
        $rejected = $this->bookingService->reject($booking, $request->validated('reason'), $request->ip());

        return response()->json([
            'data' => new BookingResource($rejected->load(['space', 'customer'])),
            'message' => 'تم رفض الحجز بنجاح',
        ]);
    }

    public function cancel(CancelBookingRequest $request, int $id): JsonResponse
    {
        $booking = Booking::findOrFail($id);
        $cancelled = $this->bookingService->cancel($booking, $request->validated('reason'), $request->ip());

        return response()->json([
            'data' => new BookingResource($cancelled->load(['space', 'customer'])),
            'message' => 'تم إلغاء الحجز بنجاح',
        ]);
    }

    public function checkAvailability(CheckBookingAvailabilityRequest $request): JsonResponse
    {
        $space = Space::with('type')->findOrFail($request->validated('space_id'));
        $startAt = Carbon::parse($request->validated('start_at'));
        $endAt = Carbon::parse($request->validated('end_at'));
        $seats = (int) ($request->validated('seats') ?? 1);
        $excludeBookingId = $request->validated('exclude_booking_id') ? (int) $request->validated('exclude_booking_id') : null;

        $check = $this->bookingService->checkCapacityConflict($space, $startAt, $endAt, $seats, $excludeBookingId);

        return response()->json([
            'data' => [
                'is_available' => ! $check['has_conflict'],
                'reason' => $check['reason'],
                'max_occupied_seats' => $check['max_occupied_seats'],
                'conflicts' => $check['conflicts'],
            ],
        ]);
    }
}

