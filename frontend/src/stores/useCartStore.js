import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cartService } from "@/services/cartService";
import { toast } from "sonner";

/**
 * useCartStore – hỗ trợ cả guest (localStorage) lẫn logged-in (API).
 * Khi user đăng nhập, gọi syncGuestCartToServer() để đẩy guest cart lên server.
 */
export const useCartStore = create(
  persist(
    (set, get) => ({
      // guest cart items (shape tương tự server cart)
      guestItems: [], // [{ productId, variantId, name, thumbnail, variantLabel, color, storage, price, quantity }]
      cartOpen: false,

      openCart: () => set({ cartOpen: true }),
      closeCart: () => set({ cartOpen: false }),

      // ── Guest cart actions ────────────────────────────────────────────────
      addGuest: (item) => {
        const { guestItems } = get();
        const key = `${item.productId}-${item.variantId}`;
        const existing = guestItems.find(
          (i) => `${i.productId}-${i.variantId}` === key
        );
        if (existing) {
          // Cộng quantity nhưng không vượt stock nếu biết
          const newQty = existing.quantity + (item.quantity || 1);
          const cappedQty = item.stock > 0 ? Math.min(newQty, item.stock) : newQty;
          set({
            guestItems: guestItems.map((i) =>
              `${i.productId}-${i.variantId}` === key
                ? { ...i, quantity: cappedQty, stock: item.stock ?? i.stock }
                : i
            ),
          });
        } else {
          set({ guestItems: [...guestItems, { ...item, quantity: item.quantity || 1 }] });
        }
      },

      removeGuest: (productId, variantId) => {
        set({
          guestItems: get().guestItems.filter(
            (i) => !(i.productId === productId && i.variantId === variantId)
          ),
        });
      },

      updateGuestQty: (productId, variantId, qty) => {
        if (qty <= 0) {
          get().removeGuest(productId, variantId);
          return;
        }
        set({
          guestItems: get().guestItems.map((i) =>
            i.productId === productId && i.variantId === variantId
              ? { ...i, quantity: qty }
              : i
          ),
        });
      },

      clearGuest: () => set({ guestItems: [] }),

      // ── Main add-to-cart (auto route guest vs logged-in) ──────────────────
      addToCart: async (item, isLoggedIn) => {
        if (!isLoggedIn) {
          get().addGuest(item);
          toast.success("Đã thêm vào giỏ hàng!");
          set({ cartOpen: true });
          return;
        }
        try {
          await cartService.add(item.productId, item.variantId, item.quantity || 1);
          toast.success("Đã thêm vào giỏ hàng!");
          set({ cartOpen: true });
        } catch (e) {
          toast.error(e?.response?.data?.message || "Không thể thêm vào giỏ hàng");
        }
      },

      // ── Sync guest cart → server sau khi đăng nhập ────────────────────────
      syncGuestCartToServer: async () => {
        const { guestItems, clearGuest } = get();
        if (!guestItems.length) return;
        try {
          await Promise.allSettled(
            guestItems.map((i) =>
              cartService.add(i.productId, i.variantId, i.quantity)
            )
          );
          clearGuest();
        } catch (_) {}
      },
    }),
    {
      name: "mh-guest-cart",
      partialize: (s) => ({ guestItems: s.guestItems }),
    }
  )
);
