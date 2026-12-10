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
            return response()->json(['message' => 'Autentikasi wajib diisi'], 401);
        }
        if ($authenticatedUserId !== $userId) {
            return response()->json(['message' => 'Akses ditolak: keranjang ini bukan milik Anda'], 403);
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
        try {
            $data = $request->validated();
            $authenticatedUserId = $this->authenticatedUserId($request);
            if ($authenticatedUserId === null) {
                return response()->json(['message' => 'Autentikasi wajib diisi'], 401);
            }
            if ((int) $data['user_id'] !== $authenticatedUserId) {
                return response()->json(['message' => 'Akses ditolak: keranjang ini bukan milik Anda'], 403);
            }

            $item = $this->cartService->addItem(
                $authenticatedUserId,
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
        $authenticatedUserId = $this->authenticatedUserId($request);
        if ($authenticatedUserId === null) {
            return response()->json(['message' => 'Autentikasi wajib diisi'], 401);
        }

        try {
            $item = $this->cartService->updateQuantity(
                $id,
                $request->validated()['quantity'],
                $authenticatedUserId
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
        $authenticatedUserId = $this->authenticatedUserId($request);
        if ($authenticatedUserId === null) {
            return response()->json(['message' => 'Autentikasi wajib diisi'], 401);
        }

        try {
            $this->cartService->removeItem($id, $authenticatedUserId);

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
            return response()->json(['message' => 'Autentikasi wajib diisi'], 401);
        }
        if ($authenticatedUserId !== $userId) {
            return response()->json(['message' => 'Akses ditolak: keranjang ini bukan milik Anda'], 403);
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
        $value = $request->header('X-User-Id');
        if (! is_string($value) || ! ctype_digit($value) || (int) $value < 1) {
            return null;
        }

        return (int) $value;
    }
}