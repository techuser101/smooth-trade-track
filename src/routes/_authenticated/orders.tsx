import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { listOrders } from "@/lib/customer.functions";
import { money } from "@/lib/merchant-images";

export const ordersQuery = queryOptions({
  queryKey: ["orders"],
  queryFn: () => listOrders(),
});

export const statusLabels: Record<string, string> = {
  placed: "Recebida",
  accepted: "Aceite pela loja",
  preparing: "Em preparação",
  picked_up: "Recolhida pelo estafeta",
  delivering: "A caminho",
  delivered: "Entregue",
  rejected: "Rejeitada",
  cancelled: "Cancelada",
};

export const paymentLabels: Record<string, string> = {
  multicaixa_express: "Multicaixa Express",
  cash_on_delivery: "Dinheiro na entrega",
};

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({
    meta: [
      { title: "As minhas encomendas — SysTech" },
      { name: "description", content: "Veja o estado, o histórico e os recibos das suas encomendas SysTech." },
      { property: "og:title", content: "As minhas encomendas — SysTech" },
      { property: "og:description", content: "Veja o estado, o histórico e os recibos das suas encomendas SysTech." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(ordersQuery),
  component: OrdersPage,
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-sm text-destructive">
      {error.message}
    </p>
  ),
  notFoundComponent: () => <p className="p-6">Sem encomendas.</p>,
});

function OrdersPage() {
  const { data: orders } = useSuspenseQuery(ordersQuery);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl font-bold">As minhas encomendas</h1>
        <p className="mt-2 text-sm text-muted-foreground">Acompanhe as entregas e consulte recibos anteriores.</p>

        {orders.length === 0 ? (
          <div className="mt-8 rounded-xl border border-border bg-card p-8 text-center">
            <Package className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-semibold">Ainda não fez encomendas.</p>
            <Button className="mt-5" variant="market" asChild>
              <Link to="/">Ver lojas perto de si</Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-8 space-y-3">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  to="/orders/$orderId"
                  params={{ orderId: order.id }}
                  className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition hover:shadow-md"
                >
                  <div className="flex-1">
                    <p className="font-display font-bold">{order.merchantName}</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(order.createdAt).toLocaleDateString("pt-AO")} ·{" "}
                      {paymentLabels[order.paymentMethod] ?? order.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{money(order.total)}</p>
                    <p className="text-xs font-semibold text-primary">
                      {statusLabels[order.status] ?? order.status}
                    </p>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
