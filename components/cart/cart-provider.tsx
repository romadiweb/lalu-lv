"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

export type CartItemInput = {
  id: string;
  slug: string;
  name: string;
  price_cents: number | null;
  currency: string;
  color?: string;
  image?: {
    url: string;
    alt: string | null;
  } | null;
};

export type CartItem = CartItemInput & {
  key: string;
  quantity: number;
};

type CartContextValue = {
  addItem: (item: CartItemInput) => void;
  clearCart: () => void;
  closeCart: () => void;
  itemCount: number;
  items: CartItem[];
  isCartOpen: boolean;
  openCart: () => void;
  removeItem: (id: string) => void;
  replaceItem: (key: string, item: CartItemInput) => void;
  setItemQuantity: (id: string, quantity: number) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

const storageKey = "lalu:cart:v1";
const emptyCart: CartItem[] = [];
let cachedCart = emptyCart;
let cachedStorage: string | null | undefined;
const listeners = new Set<() => void>();

function itemKey(item: CartItemInput) {
  return JSON.stringify([item.id, item.color ?? ""]);
}

function readCart() {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored !== cachedStorage) {
      cachedStorage = stored;
      cachedCart = emptyCart;
      const parsed: unknown = stored ? JSON.parse(stored) : [];
      if (Array.isArray(parsed)) {
        cachedCart = parsed.filter((item): item is CartItem =>
          item && typeof item.id === "string" && typeof item.name === "string" &&
          typeof item.slug === "string" && typeof item.currency === "string" &&
          (item.price_cents === null || Number.isSafeInteger(item.price_cents)) &&
          (item.color === undefined || typeof item.color === "string") &&
          Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 99 &&
          item.key === itemKey(item),
        );
      }
    }
  } catch {
    // Keep the in-memory cart if storage is unavailable.
  }
  return cachedCart;
}

function subscribeCart(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function updateCart(update: (items: CartItem[]) => CartItem[]) {
  cachedCart = update(readCart());
  try {
    const stored = JSON.stringify(cachedCart);
    window.localStorage.setItem(storageKey, stored);
    cachedStorage = stored;
  } catch {
    // Cart edits still work for this page when storage is blocked.
  }
  listeners.forEach((listener) => listener());
}

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribeCart, readCart, () => emptyCart);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const addItem = useCallback((item: CartItemInput) => {
    const key = itemKey(item);
    updateCart((currentItems) => {
      const existingItem = currentItems.find((currentItem) => currentItem.key === key);

      if (existingItem) {
        return currentItems.map((currentItem) =>
          currentItem.key === key
            ? { ...item, key, quantity: Math.min(99, currentItem.quantity + 1) }
            : currentItem,
        );
      }

      return [...currentItems, { ...item, key, quantity: 1 }];
    });
    setIsCartOpen(true);
  }, []);

  const removeItem = useCallback((id: string) => {
    updateCart((currentItems) => currentItems.filter((item) => item.key !== id));
  }, []);

  const replaceItem = useCallback((key: string, item: CartItemInput) => {
    updateCart((current) => {
      const line = current.find((entry) => entry.key === key);
      if (!line) return current;
      const nextKey = itemKey(item);
      const duplicate = current.find((entry) => entry.key === nextKey && entry.key !== key);
      if (line.quantity + (duplicate?.quantity ?? 0) > 99) return current;
      return current.filter((entry) => entry !== duplicate).map((entry) =>
        entry.key === key ? { ...item, key: nextKey, quantity: line.quantity + (duplicate?.quantity ?? 0) } : entry,
      );
    });
  }, []);

  const setItemQuantity = useCallback((id: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(id);
      return;
    }

    updateCart((currentItems) =>
      currentItems.map((item) => (item.key === id ? { ...item, quantity: Math.min(99, quantity) } : item)),
    );
  }, [removeItem]);

  const value = useMemo<CartContextValue>(
    () => ({
      addItem,
      clearCart: () => updateCart(() => emptyCart),
      closeCart: () => setIsCartOpen(false),
      itemCount: items.reduce((total, item) => total + item.quantity, 0),
      items,
      isCartOpen,
      openCart: () => setIsCartOpen(true),
      removeItem,
      replaceItem,
      setItemQuantity,
    }),
    [addItem, isCartOpen, items, removeItem, replaceItem, setItemQuantity],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
