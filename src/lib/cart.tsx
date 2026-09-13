import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type CartLine = {
  productId: string;
  merchantId: string;
  name: string;
  price: number;
  quantity: number;
  imageKey: string;
};

type CartValue = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  merchantId: string | null;
  add: (line: Omit<CartLine, "quantity">) => void;
  change: (productId: string, delta: number) => void;
  quantityOf: (productId: string) => number;
  clear: () => void;
};

const STORAGE_KEY = "systech.cart.v1";
const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setLines(JSON.parse(raw) as CartLine[]);
    } catch {
      /* ignore unreadable storage */
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* ignore unwritable storage */
    }
  }, [lines]);

  const add = useCallback((line: Omit<CartLine, "quantity">) => {
    setLines((old) => {
      const scoped = old.length && old[0]!.merchantId !== line.merchantId ? [] : old;
      const existing = scoped.find((item) => item.productId === line.productId);
      if (existing) {
        return scoped.map((item) =>
          item.productId === line.productId ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...scoped, { ...line, quantity: 1 }];
    });
  }, []);

  const change = useCallback((productId: string, delta: number) => {
    setLines((old) =>
      old
        .map((item) => (item.productId === productId ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const value = useMemo<CartValue>(
    () => ({
      lines,
      count: lines.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: lines.reduce((sum, item) => sum + item.quantity * item.price, 0),
      merchantId: lines[0]?.merchantId ?? null,
      add,
      change,
      quantityOf: (productId: string) => lines.find((item) => item.productId === productId)?.quantity ?? 0,
      clear: () => setLines([]),
    }),
    [lines, add, change],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
