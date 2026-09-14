import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  Bike,
  ChevronRight,
  Clock3,
  House,
  MapPin,
  Minus,
  Plus,
  Search,
  Star,
  Store,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { listCatalog } from "@/lib/catalog.functions";
import { placeOrder } from "@/lib/customer.functions";
import { imageFor, money } from "@/lib/merchant-images";
import { useCart } from "@/lib/cart";
import { useSession } from "@/hooks/useSession";

const catalogQuery = queryOptions({
  queryKey: ["catalog"],
  queryFn: () => listCatalog(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SysTech — Entregas locais em Luanda" },
      { name: "description", content: "Descubra lojas locais, compre em Kwanza e acompanhe a sua entrega." },
      { property: "og:title", content: "SysTech — Entregas locais em Luanda" },
      { property: "og:description", content: "Descubra lojas locais, compre em Kwanza e acompanhe a sua entrega." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: Index,
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-sm text-destructive">
      {error.message}
    </p>
  ),
  notFoundComponent: () => <p className="p-6">Nada encontrado.</p>,
});

function Index() {
  const { data: merchants } = useSuspenseQuery(catalogQuery);
  const cart = useCart();
  const { user } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tudo");
  const [cartOpen, setCartOpen] = useState(false);
  const [payment, setPayment] = useState<"multicaixa_express" | "cash_on_delivery">("multicaixa_express");

  const categories = ["Tudo", ...Array.from(new Set(merchants.map((merchant) => merchant.category)))];

  const filtered = merchants.filter((merchant) => {
    const matchesCategory = category === "Tudo" || merchant.category === category;
    const haystack = `${merchant.name} ${merchant.products.map((product) => product.name).join(" ")}`.toLowerCase();
    return matchesCategory && haystack.includes(query.toLowerCase());
  });

  const activeMerchant = merchants.find((merchant) => merchant.id === cart.merchantId) ?? null;
  const deliveryFee = cart.count ? (activeMerchant?.deliveryFee ?? 0) : 0;

  const orderMutation = useMutation({
    mutationFn: () =>
      placeOrder({
        data: {
          merchantId: cart.merchantId!,
          addressId: null,
          paymentMethod: payment,
          items: cart.lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
        },
      }),
    onSuccess: (result) => {
      cart.clear();
      setCartOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Encomenda confirmada.");
      navigate({ to: "/orders/$orderId", params: { orderId: result.orderId } });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function confirmOrder() {
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    if (!cart.merchantId) return;
    orderMutation.mutate();
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader onOpenCart={() => setCartOpen(true)} />

      <main className="mx-auto max-w-7xl px-4 py-7 lg:px-6">
        <section className="mb-8 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div>
            <p className="mb-2 text-sm font-semibold text-primary">ENTREGAS LOCAIS EM LUANDA</p>
            <h1 className="max-w-2xl font-display text-3xl font-bold leading-tight sm:text-5xl">
              O melhor do bairro, entregue à sua porta.
            </h1>
            <p className="mt-3 max-w-xl text-muted-foreground">
              Compre em lojas próximas, pague em Kwanza e acompanhe a sua encomenda.
            </p>
            <div className="mt-6 flex h-13 max-w-xl items-center gap-3 rounded-xl border border-border bg-card px-4 shadow-sm">
              <Search className="size-5 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-12 flex-1 bg-transparent outline-none"
                placeholder="Procure uma loja ou produto"
                aria-label="Procurar"
              />
            </div>
          </div>
          <div className="map-grid relative hidden min-h-48 overflow-hidden rounded-2xl border border-border bg-card lg:block">
            <div className="absolute left-10 top-10 grid size-10 place-items-center rounded-full bg-accent text-accent-foreground shadow">
              <Store />
            </div>
            <div className="absolute bottom-8 right-12 grid size-10 place-items-center rounded-full bg-primary text-primary-foreground shadow">
              <House />
            </div>
            <div className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-card bg-foreground text-background">
              <Bike className="size-4" />
            </div>
          </div>
        </section>

        <div className="mb-6 flex gap-2 overflow-auto pb-2">
          {categories.map((item) => (
            <Button
              key={item}
              variant={category === item ? "market" : "marketOutline"}
              size="sm"
              onClick={() => setCategory(item)}
            >
              {item}
            </Button>
          ))}
        </div>

        <section>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Selecionado para a sua zona</p>
              <h2 className="font-display text-2xl font-bold">Lojas perto de si</h2>
            </div>
            <span className="text-sm text-muted-foreground">{filtered.length} lojas</span>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((merchant) => (
              <article
                key={merchant.id}
                className="overflow-hidden rounded-xl border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <img
                  src={imageFor(merchant.imageKey)}
                  alt={`Produtos da ${merchant.name}`}
                  width={1024}
                  height={640}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-4">
                  <div className="flex justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold">{merchant.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {merchant.category} · {merchant.municipality}
                      </p>
                    </div>
                    <span className="flex h-7 items-center gap-1 rounded-md bg-secondary px-2 text-xs font-bold">
                      <Star className="size-3 fill-current" />
                      {merchant.rating ? merchant.rating.toFixed(1) : "—"}
                      <span className="font-normal text-muted-foreground">({merchant.reviewCount})</span>
                    </span>
                  </div>
                  <div className="my-4 flex gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock3 className="size-3.5" />
                      {merchant.etaMin}–{merchant.etaMax} min
                    </span>
                    <span>{money(merchant.deliveryFee)} entrega</span>
                  </div>

                  <ul className="space-y-3 border-t border-border pt-4">
                    {merchant.products.map((product) => {
                      const quantity = cart.quantityOf(product.id);
                      return (
                        <li key={product.id} className="flex items-end justify-between gap-3">
                          <div>
                            <p className="font-semibold">{product.name}</p>
                            <p className="text-sm font-bold text-primary">
                              {money(product.price)}{" "}
                              <span className="font-normal text-muted-foreground">
                                · {product.stock} disponíveis
                              </span>
                            </p>
                          </div>
                          {quantity ? (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="marketOutline"
                                size="icon"
                                aria-label="Remover um"
                                onClick={() => cart.change(product.id, -1)}
                              >
                                <Minus />
                              </Button>
                              <strong>{quantity}</strong>
                              <Button
                                variant="market"
                                size="icon"
                                aria-label="Adicionar um"
                                disabled={quantity >= product.stock}
                                onClick={() => cart.change(product.id, 1)}
                              >
                                <Plus />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="market"
                              disabled={product.stock < 1}
                              onClick={() =>
                                cart.add({
                                  productId: product.id,
                                  merchantId: merchant.id,
                                  name: product.name,
                                  price: product.price,
                                  imageKey: product.imageKey,
                                })
                              }
                            >
                              Adicionar
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">Depois da compra</p>
          <h2 className="mt-1 font-display text-xl font-bold">Recibos, estado da entrega e avaliações.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Cada encomenda guarda o recibo completo, o código de entrega e permite avaliar a loja.
          </p>
          <Button className="mt-5" variant="marketOutline" asChild>
            <Link to={user ? "/orders" : "/auth"}>Ver as minhas encomendas</Link>
          </Button>
        </section>
      </main>

      {cart.count > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-4 z-30 px-4">
          <Button
            variant="market"
            className="mx-auto flex h-14 w-full max-w-md justify-between rounded-xl px-5 shadow-xl"
            onClick={() => setCartOpen(true)}
          >
            <span>
              {cart.count} {cart.count === 1 ? "item" : "itens"}
            </span>
            <span>
              {money(cart.subtotal)} <ChevronRight className="inline size-4" />
            </span>
          </Button>
        </div>
      )}

      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-sm" onClick={() => setCartOpen(false)}>
          <aside
            className="ml-auto flex h-full w-full max-w-md flex-col overflow-auto bg-card p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Finalizar encomenda</h2>
              <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setCartOpen(false)}>
                <X />
              </Button>
            </div>

            {cart.count === 0 ? (
              <p className="mt-8 text-sm text-muted-foreground">O seu carrinho está vazio.</p>
            ) : (
              <div className="mt-6 flex flex-1 flex-col">
                <div className="space-y-4">
                  {cart.lines.map((line) => (
                    <div className="flex items-center gap-3" key={line.productId}>
                      <img src={imageFor(line.imageKey)} alt="" className="size-14 rounded-lg object-cover" />
                      <div className="flex-1">
                        <p className="font-semibold">{line.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {line.quantity} × {money(line.price)}
                        </p>
                      </div>
                      <strong>{money(line.quantity * line.price)}</strong>
                    </div>
                  ))}
                </div>

                <div className="mt-6 border-t border-border pt-5">
                  <p className="mb-3 text-sm font-semibold">Entregar em</p>
                  <Link to={user ? "/account" : "/auth"} className="flex items-center gap-3 rounded-lg bg-secondary p-3">
                    <MapPin />
                    <div>
                      <p className="font-medium">Morada predefinida do seu perfil</p>
                      <p className="text-xs text-muted-foreground">Toque para ver ou alterar as suas moradas</p>
                    </div>
                  </Link>

                  <p className="mb-3 mt-5 text-sm font-semibold">Forma de pagamento</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant={payment === "multicaixa_express" ? "market" : "marketOutline"}
                      onClick={() => setPayment("multicaixa_express")}
                    >
                      Multicaixa Express
                    </Button>
                    <Button
                      variant={payment === "cash_on_delivery" ? "market" : "marketOutline"}
                      onClick={() => setPayment("cash_on_delivery")}
                    >
                      Dinheiro na entrega
                    </Button>
                  </div>
                  {payment === "multicaixa_express" && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      O pagamento fica registado como pendente até a ligação ao Multicaixa Express estar ativa.
                    </p>
                  )}
                </div>

                <div className="mt-auto border-t border-border pt-5 text-sm">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{money(cart.subtotal)}</span>
                  </div>
                  <div className="mt-2 flex justify-between">
                    <span>Entrega</span>
                    <span>{money(deliveryFee)}</span>
                  </div>
                  <div className="mt-4 flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>{money(cart.subtotal + deliveryFee)}</span>
                  </div>
                  <Button
                    className="mt-5 w-full"
                    size="market"
                    variant="market"
                    disabled={orderMutation.isPending}
                    onClick={confirmOrder}
                  >
                    {user ? "Confirmar encomenda" : "Entrar para encomendar"}
                  </Button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
