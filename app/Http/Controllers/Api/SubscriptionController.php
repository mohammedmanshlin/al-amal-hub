<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CancelSubscriptionRequest;
use App\Http\Requests\CreateSubscriptionRequest;
use App\Http\Requests\RenewSubscriptionRequest;
use App\Http\Requests\UpdateSubscriptionRequest;
use App\Http\Resources\SubscriptionResource;
use App\Models\Subscription;
use App\Services\SubscriptionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SubscriptionController extends Controller
{
    public function __construct(
        protected SubscriptionService $subscriptionService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->only(['customer_id', 'package_id', 'space_id', 'status', 'from_date', 'to_date']);
        $perPage = (int) $request->input('per_page', 15);

        $subscriptions = $this->subscriptionService->list($filters, $perPage);

        return response()->json([
            'data' => SubscriptionResource::collection($subscriptions->items()),
            'meta' => [
                'current_page' => $subscriptions->currentPage(),
                'per_page' => $subscriptions->perPage(),
                'total' => $subscriptions->total(),
                'last_page' => $subscriptions->lastPage(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $subscription = $this->subscriptionService->get($id);

        return response()->json([
            'data' => new SubscriptionResource($subscription),
        ]);
    }

    public function store(CreateSubscriptionRequest $request): JsonResponse
    {
        $subscription = $this->subscriptionService->create($request->validated(), $request->ip());

        return response()->json([
            'data' => new SubscriptionResource($subscription),
            'message' => 'تم إنشاء الاشتراك بنجاح بحالة PENDING',
        ], 201);
    }

    public function update(UpdateSubscriptionRequest $request, int $id): JsonResponse
    {
        $subscription = Subscription::findOrFail($id);
        $updated = $this->subscriptionService->update($subscription, $request->validated(), $request->ip());

        return response()->json([
            'data' => new SubscriptionResource($updated),
            'message' => 'تم تحديث بيانات الاشتراك بنجاح',
        ]);
    }

    public function activate(int $id, Request $request): JsonResponse
    {
        $subscription = Subscription::findOrFail($id);
        $activated = $this->subscriptionService->activate($subscription, $request->ip());

        return response()->json([
            'data' => new SubscriptionResource($activated),
            'message' => 'تم تفعيل الاشتراك بنجاح',
        ]);
    }

    public function suspend(int $id, Request $request): JsonResponse
    {
        $subscription = Subscription::findOrFail($id);
        $suspended = $this->subscriptionService->suspend($subscription, $request->ip());

        return response()->json([
            'data' => new SubscriptionResource($suspended),
            'message' => 'تم إيقاف الاشتراك مؤقتاً بنجاح',
        ]);
    }

    public function reactivate(int $id, Request $request): JsonResponse
    {
        $subscription = Subscription::findOrFail($id);
        $reactivated = $this->subscriptionService->reactivate($subscription, $request->ip());

        return response()->json([
            'data' => new SubscriptionResource($reactivated),
            'message' => 'تم إعادة تفعيل الاشتراك بنجاح',
        ]);
    }

    public function cancel(CancelSubscriptionRequest $request, int $id): JsonResponse
    {
        $subscription = Subscription::findOrFail($id);
        $result = $this->subscriptionService->cancel($subscription, $request->validated('reason'), $request->ip());

        return response()->json([
            'data' => new SubscriptionResource($result['subscription']),
            'warnings' => $result['warnings'],
            'message' => 'تم إلغاء الاشتراك بنجاح',
        ]);
    }

    public function renew(RenewSubscriptionRequest $request, int $id): JsonResponse
    {
        $subscription = Subscription::findOrFail($id);
        $renewed = $this->subscriptionService->renew($subscription, $request->validated('start_date'), $request->ip());

        return response()->json([
            'data' => new SubscriptionResource($renewed),
            'message' => 'تم تجديد الاشتراك بنجاح',
        ], 201);
    }
}

