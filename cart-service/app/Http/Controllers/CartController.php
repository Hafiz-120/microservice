<?php

namespace App\Http\Controllers;

use App\Exceptions\CartItemNotFoundException;
use App\Exceptions\CartStockExceededException;
use App\Exceptions\ProductNotFoundException;
use App\Exceptions\ProductServiceUnavailableException;
use App\Http\Requests\AddCartItemRequest;
use App\Http\Requests\UpdateCartItemRequest;
use App\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class CartController extends Controller
{
    // CartService disuntikkan otomatis oleh Laravel (dependency
    // injection).
    public function __construct(private CartService $cartService)
    {
    }

    // GET /carts/{userId}
    public function show(Request $request, int $userId): JsonResponse
    {
        $authenticatedUserId = $this->authenticatedUserId($request);
        if ($authenticatedUserId === null) {
            return $this->unauthenticated();
        }
        if ($userId !== $authenticatedUserId) {
            return response()->json(['message' => 'Akses ditolak'], 403);
        }

        try {
            return response()->json([
                'message' => 'Berhasil mengambil keranjang',
                'data' => $this->cartService->getCart($userId),
            ]);
        } catch (Throwable $e) {
            return $this->errorResponse($e, 'mengambil keranjang');
        }
    }

    // POST /carts (validasi sudah dijalankan oleh
    // AddCartItemRequest)
    public function store(AddCartItemRequest $request): JsonResponse
    {
        $userId = $this->authenticatedUserId($request);
        if ($userId === null) {
            return $this->unauthenticated();
        }

        try {
            $data = $request->validated();

            $item = $this->cartService->addItem(
                $userId,
                $data['product_id'],
                $data['quantity'] ?? 1
            );

            // 201 kalau item baru dibuat, 200 kalau hanya menambah
            // jumlah item yang sudah ada.
            return response()->json([
                'message' => 'Item berhasil ditambahkan ke keranjang',
                'data' => $item,
            ], $item->wasRecentlyCreated ? 201 : 200);
        } catch (ProductNotFoundException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 404);
        } catch (ProductServiceUnavailableException $e) {
            return response()->json([
                'message' => 'Product service tidak tersedia, coba lagi nanti',
            ], 503);
        } catch (CartStockExceededException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        } catch (Throwable $e) {
            return $this->errorResponse($e, 'menambahkan item');
        }
    }

    // PUT /carts/items/{id}
    public function update(UpdateCartItemRequest $request, int $id): JsonResponse
    {
        $userId = $this->authenticatedUserId($request);
        if ($userId === null) {
            return $this->unauthenticated();
        }

        try {
            $item = $this->cartService->updateQuantity(
                $userId,
                $id,
                $request->validated()['quantity']
            );

            return response()->json([
                'message' => 'Jumlah item berhasil diperbarui',
                'data' => $item
            ]);
        } catch (CartItemNotFoundException $e) {
            // Error yang sudah kita duga: balas 404, tidak perlu
            // dicatat sebagai error.
            return response()->json([
                'message' => $e->getMessage()
            ], 404);
        } catch (ProductNotFoundException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 404);
        } catch (ProductServiceUnavailableException $e) {
            return response()->json([
                'message' => 'Product service tidak tersedia, coba lagi nanti',
            ], 503);
        } catch (CartStockExceededException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        } catch (Throwable $e) {
            return $this->errorResponse($e, 'memperbarui item');
        }
    }

    // DELETE /carts/items/{id}
    public function destroy(Request $request, int $id): JsonResponse
    {
        $userId = $this->authenticatedUserId($request);
        if ($userId === null) {
            return $this->unauthenticated();
        }

        try {
            $this->cartService->removeItem($userId, $id);

            return response()->json([
                'message' => 'Item berhasil dihapus dari keranjang'
            ]);
        } catch (CartItemNotFoundException $e) {
            return response()->json([
                'message' => $e->getMessage()
            ], 404);
        } catch (Throwable $e) {
            return $this->errorResponse($e, 'menghapus item');
        }
    }

    // DELETE /carts/{userId}
    public function clear(Request $request, int $userId): JsonResponse
    {
        $authenticatedUserId = $this->authenticatedUserId($request);
        if ($authenticatedUserId === null) {
            return $this->unauthenticated();
        }
        if ($userId !== $authenticatedUserId) {
            return response()->json(['message' => 'Akses ditolak'], 403);
        }

        try {
            return response()->json([
                'message' => 'Keranjang berhasil dikosongkan',
                'data' => [
                    'deleted_items' => $this->cartService->clearCart($userId)
                ],
            ]);
        } catch (Throwable $e) {
            return $this->errorResponse($e, 'mengosongkan keranjang');
        }
    }

    // Satu tempat untuk menangani error tak terduga, dipanggil dari
    // blok catch di atas.
    private function errorResponse(Throwable $e, string $action): JsonResponse
    {
        // Catat lengkap dengan lokasi errornya. Inilah bahan utama
        // untuk debugging.
        Log::error("Gagal {$action}", [
            'error' => $e->getMessage(),
            'file' => $e->getFile(),
            'line' => $e->getLine(),
        ]);

        $body = ['message' => "Gagal {$action}"];

        // Detail error hanya dikirim ke client saat APP_DEBUG=true,
        // supaya tidak bocor di production.
        if (config('app.debug')) {
            $body['error'] = $e->getMessage();
            $body['location'] = $e->getFile() . ':' . $e->getLine();
        }

        return response()->json($body, 500);
    }

    private function authenticatedUserId(Request $request): ?int
    {
        $userId = $request->header('X-User-Id');
        if (!is_string($userId) || !ctype_digit($userId) || (int) $userId < 1) {
            return null;
        }

        return (int) $userId;
    }

    private function unauthenticated(): JsonResponse
    {
        return response()->json(['message' => 'Identitas pengguna tidak valid'], 401);
    }
}