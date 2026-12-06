<?php
 
namespace App\Http\Controllers;
 
use App\Exceptions\ExternalServiceException;
use App\Exceptions\OrderConflictException;
use App\Exceptions\OrderNotFoundException;
use App\Exceptions\ProductNotFoundException;
use App\Http\Controllers\Concerns\ApiResponse;
use App\Http\Requests\CreateOrderRequest;
use App\Http\Requests\ListOrdersRequest;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;
 
class OrderController extends Controller
{
    use ApiResponse;
 
    public function __construct(private readonly OrderService $orderService)
    {
    }
 
    public function store(CreateOrderRequest $request): JsonResponse
    {
        $userId = $this->authenticatedUserId($request);
        if ($userId === null) {
            return response()->json(['message' => 'Identitas pengguna tidak valid'], 401);
        }
 
        try {
            $order = $this->orderService->checkout($userId);
 
            return $this->success('Pesanan berhasil dibuat', $order, 201);
        } catch (OrderConflictException $e) {
            return $this->conflict($e, ['user_id' => $userId]);
        } catch (ProductNotFoundException $e) {
            return $this->notFound($e);
        } catch (ExternalServiceException $e) {
            return $this->unavailable($e);
        } catch (Throwable $e) {
            return $this->serverError($e, ['action' => 'checkout', 'user_id' => $userId]);
        }
    }
 
    public function show(Request $request, int $id): JsonResponse
    {
        $userId = $this->authenticatedUserId($request);
        if ($userId === null) {
            return response()->json(['message' => 'Identitas pengguna tidak valid'], 401);
        }

        try {
            $order = $this->orderService->find($id, $userId);
 
            return $this->success('Berhasil mengambil pesanan', $order);
        } catch (OrderNotFoundException $e) {
            return $this->notFound($e);
        } catch (Throwable $e) {
            return $this->serverError($e, ['action' => 'show', 'order_id' => $id]);
        }
    }
 
    public function indexByUser(ListOrdersRequest $request, int $userId): JsonResponse
    {
        $authenticatedUserId = $this->authenticatedUserId($request);
        if ($authenticatedUserId === null) {
            return response()->json(['message' => 'Identitas pengguna tidak valid'], 401);
        }
        if ($userId !== $authenticatedUserId) {
            return response()->json(['message' => 'Akses ditolak'], 403);
        }

        try {
            $orders = $this->orderService->listByUser($userId, $request->validated('status'));
 
            return $this->success('Berhasil mengambil daftar pesanan', $orders);
        } catch (Throwable $e) {
            return $this->serverError($e, ['action' => 'list', 'user_id' => $userId]);
        }
    }
 
    public function pay(Request $request, int $id): JsonResponse
    {
        $userId = $this->authenticatedUserId($request);
        if ($userId === null) {
            return response()->json(['message' => 'Identitas pengguna tidak valid'], 401);
        }

        try {
            $order = $this->orderService->pay($id, $userId);
 
            return $this->success('Pesanan berhasil dibayar', $order);
        } catch (OrderNotFoundException $e) {
            return $this->notFound($e);
        } catch (OrderConflictException $e) {
            return $this->conflict($e, ['order_id' => $id]);
        } catch (Throwable $e) {
            return $this->serverError($e, ['action' => 'pay', 'order_id' => $id]);
        }
    }

    private function authenticatedUserId(Request $request): ?int
    {
        $userId = $request->header('X-User-Id');
        if (!is_string($userId) || !ctype_digit($userId) || (int) $userId < 1) {
            return null;
        }

        return (int) $userId;
    }
}
