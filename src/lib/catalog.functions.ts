import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const url = process.env["SUPABASE_URL"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export type CatalogProduct = {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  imageKey: string;
};

export type CatalogMerchant = {
  id: string;
  name: string;
  category: string;
  description: string;
  municipality: string;
  etaMin: number;
  etaMax: number;
  deliveryFee: number;
  rating: number;
  reviewCount: number;
  imageKey: string;
  isOpen: boolean;
  products: CatalogProduct[];
};

export const listCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<CatalogMerchant[]> => {
  const supabase = publicClient();

  const [merchantsResult, productsResult] = await Promise.all([
    supabase
      .from("merchants")
      .select(
        "id, name, category, description, municipality, delivery_minutes_min, delivery_minutes_max, delivery_fee, rating, review_count, image_key, is_open",
      )
      .order("name"),
    supabase
      .from("products")
      .select("id, merchant_id, name, description, category, price, stock_quantity, image_key")
      .order("name"),
  ]);

  if (merchantsResult.error) throw new Error(merchantsResult.error.message);
  if (productsResult.error) throw new Error(productsResult.error.message);

  return (merchantsResult.data ?? []).map((merchant) => ({
    id: merchant.id,
    name: merchant.name,
    category: merchant.category,
    description: merchant.description,
    municipality: merchant.municipality,
    etaMin: merchant.delivery_minutes_min,
    etaMax: merchant.delivery_minutes_max,
    deliveryFee: Number(merchant.delivery_fee),
    rating: Number(merchant.rating),
    reviewCount: merchant.review_count,
    imageKey: merchant.image_key,
    isOpen: merchant.is_open,
    products: (productsResult.data ?? [])
      .filter((product) => product.merchant_id === merchant.id)
      .map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        category: product.category,
        price: Number(product.price),
        stock: product.stock_quantity,
        imageKey: product.image_key,
      })),
  }));
});
