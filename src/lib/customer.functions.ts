import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function toArray<T>(value: T | T[] | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export type Profile = { fullName: string; phone: string };
export type Address = {
  id: string;
  label: string;
  street: string;
  municipality: string;
  city: string;
  isDefault: boolean;
};

export type OrderSummary = {
  id: string;
  merchantId: string;
  merchantName: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  total: number;
  createdAt: string;
  hasReview: boolean;
};

export type OrderDetail = OrderSummary & {
  subtotal: number;
  deliveryFee: number;
  deliveryAddress: string;
  customerPhone: string;
  confirmationCode: string;
  deliveredAt: string | null;
  items: { id: string; name: string; quantity: number; unitPrice: number; lineTotal: number }[];
  review: { rating: number; comment: string } | null;
};

export const getAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ profile: Profile; addresses: Address[] }> => {
    const { supabase, userId } = context;

    const [profileResult, addressResult] = await Promise.all([
      supabase.from("profiles").select("full_name, phone").eq("user_id", userId).maybeSingle(),
      supabase
        .from("addresses")
        .select("id, label, street, municipality, city, is_default")
        .eq("user_id", userId)
        .order("is_default", { ascending: false })
        .order("created_at"),
    ]);

    if (profileResult.error) throw new Error(profileResult.error.message);
    if (addressResult.error) throw new Error(addressResult.error.message);

    return {
      profile: {
        fullName: profileResult.data?.full_name ?? "",
        phone: profileResult.data?.phone ?? "",
      },
      addresses: (addressResult.data ?? []).map((address) => ({
        id: address.id,
        label: address.label,
        street: address.street,
        municipality: address.municipality,
        city: address.city,
        isDefault: address.is_default,
      })),
    };
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { fullName: string; phone: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .upsert(
        { user_id: context.userId, full_name: data.fullName.trim(), phone: data.phone.trim() },
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id?: string;
      label: string;
      street: string;
      municipality: string;
      city: string;
      isDefault: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const row = {
      user_id: userId,
      label: data.label.trim() || "Casa",
      street: data.street.trim(),
      municipality: data.municipality.trim(),
      city: data.city.trim() || "Luanda",
      is_default: data.isDefault,
    };

    if (!row.street || !row.municipality) throw new Error("Indique a rua e o município.");

    let addressId = data.id;
    if (addressId) {
      const { error } = await supabase.from("addresses").update(row).eq("id", addressId).eq("user_id", userId);
      if (error) throw new Error(error.message);
    } else {
      const { data: inserted, error } = await supabase.from("addresses").insert(row).select("id").single();
      if (error) throw new Error(error.message);
      addressId = inserted.id;
    }

    if (data.isDefault && addressId) {
      const { error } = await supabase
        .from("addresses")
        .update({ is_default: false })
        .eq("user_id", userId)
        .neq("id", addressId);
      if (error) throw new Error(error.message);
    }

    return { id: addressId };
  });

export const deleteAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("addresses")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const placeOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      merchantId: string;
      addressId: string | null;
      paymentMethod: "multicaixa_express" | "cash_on_delivery";
      items: { productId: string; quantity: number }[];
    }) => input,
  )
  .handler(async ({ data, context }): Promise<{ orderId: string }> => {
    const { supabase, userId } = context;

    const [profileResult, addressResult] = await Promise.all([
      supabase.from("profiles").select("phone").eq("user_id", userId).maybeSingle(),
      data.addressId
        ? supabase
            .from("addresses")
            .select("id, label, street, municipality, city")
            .eq("id", data.addressId)
            .eq("user_id", userId)
            .maybeSingle()
        : supabase
            .from("addresses")
            .select("id, label, street, municipality, city")
            .eq("user_id", userId)
            .order("is_default", { ascending: false })
            .limit(1)
            .maybeSingle(),
    ]);

    const phone = profileResult.data?.phone?.trim();
    if (!phone) throw new Error("Adicione o seu número de telefone no perfil antes de encomendar.");

    const address = addressResult.data;
    if (!address) throw new Error("Adicione uma morada de entrega no seu perfil antes de encomendar.");

    const { data: orderId, error } = await supabase.rpc("place_order", {
      _merchant_id: data.merchantId,
      _address_id: address.id,
      _delivery_address: `${address.label} · ${address.street}, ${address.municipality}, ${address.city}`,
      _customer_phone: phone,
      _payment_method: data.paymentMethod,
      _items: data.items.map((item) => ({ product_id: item.productId, quantity: item.quantity })),
    });

    if (error) throw new Error(error.message);
    return { orderId: orderId as string };
  });

export const listOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OrderSummary[]> => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("orders")
      .select("id, merchant_id, status, payment_method, payment_status, total, created_at, merchants(name), reviews(id)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    return (data ?? []).map((order) => ({
      id: order.id,
      merchantId: order.merchant_id,
      merchantName: order.merchants?.name ?? "Loja",
      status: order.status,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      total: Number(order.total),
      createdAt: order.created_at,
      hasReview: toArray(order.reviews).length > 0,
    }));
  });

export const getOrder = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orderId: string }) => input)
  .handler(async ({ data, context }): Promise<OrderDetail | null> => {
    const { supabase, userId } = context;
    const { data: order, error } = await supabase
      .from("orders")
      .select(
        "id, merchant_id, status, payment_method, payment_status, subtotal, delivery_fee, total, delivery_address, customer_phone, confirmation_code, delivered_at, created_at, merchants(name), order_items(id, product_name, quantity, unit_price, line_total), reviews(rating, comment)",
      )
      .eq("id", data.orderId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!order) return null;

    const review = toArray(order.reviews)[0] ?? null;

    return {
      id: order.id,
      merchantId: order.merchant_id,
      merchantName: order.merchants?.name ?? "Loja",
      status: order.status,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      total: Number(order.total),
      subtotal: Number(order.subtotal),
      deliveryFee: Number(order.delivery_fee),
      deliveryAddress: order.delivery_address,
      customerPhone: order.customer_phone,
      confirmationCode: order.confirmation_code,
      deliveredAt: order.delivered_at,
      createdAt: order.created_at,
      hasReview: review !== null,
      items: (order.order_items ?? []).map((item) => ({
        id: item.id,
        name: item.product_name,
        quantity: item.quantity,
        unitPrice: Number(item.unit_price),
        lineTotal: Number(item.line_total),
      })),
      review: review ? { rating: review.rating, comment: review.comment } : null,
    };
  });

export const submitReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orderId: string; merchantId: string; rating: number; comment: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.rating < 1 || data.rating > 5) throw new Error("A avaliação deve ser entre 1 e 5 estrelas.");

    const { data: existing, error: existingError } = await supabase
      .from("reviews")
      .select("id")
      .eq("order_id", data.orderId)
      .eq("user_id", userId)
      .maybeSingle();
    if (existingError) throw new Error(existingError.message);

    if (existing) {
      const { error } = await supabase
        .from("reviews")
        .update({ rating: data.rating, comment: data.comment.trim() })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("reviews").insert({
        order_id: data.orderId,
        user_id: userId,
        merchant_id: data.merchantId,
        rating: data.rating,
        comment: data.comment.trim(),
      });
      if (error) throw new Error(error.message);
    }

    return { ok: true };
  });
