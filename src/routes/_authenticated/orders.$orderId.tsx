import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Bike, House, Star, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { getOrder, submitReview } from "@/lib/customer.functions";
import { money } from "@/lib/merchant-images";
import { paymentLabels, statusLabels } from "./orders";

const steps = ["placed", "accepted", "preparing", "picked_up", "delivering", "delivered"];

const orderQuery = (orderId: string) =>
  queryOptions({
    queryKey: ["order", orderId],
    queryFn: () => getOrder({ data: { orderId } }),
  });

export const Route = createFileRoute("/_authenticated/orders/$orderId")({
  head: () => ({
    meta: [
      { title: "Detalhe da encomenda — SysTech" },
      { name: "description", content: "Acompanhe a entrega, consulte o recibo e avalie a loja." },
      { property: "og:title", content: "Detalhe da encomenda — SysTech" },
      { property: "og:description", content: "Acompanhe a entrega, consulte o recibo e avalie a loja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context, params }) => {
    const order = await context.queryClient.ensureQueryData(orderQuery(params.orderId));
    if (!order) throw notFound();
    return null;
  },
  component: OrderDetailPage,
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-sm text-destructive">
      {error.message}
    </p>
  ),
  notFoundComponent: () => (
    <div className="p-6">
      <p>Encomenda não encontrada.</p>
      <Button className="mt-4" variant="marketOutline" asChild>
        <Link to="/orders">Voltar às encomendas</Link>
      </Button>
    </div>
  ),
});

function OrderDetailPage() {
  const { orderId } = Route.useParams();
  const { data: order } = useSuspenseQuery(orderQuery(orderId));
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(order?.review?.rating ?? 5);
  const [comment, setComment] = useState(order?.review?.comment ?? "");

  const reviewMutation = useMutation({
    mutationFn: () =>
      submitReview({ data: { orderId, merchantId: order!.merchantId, rating, comment } }),
    onSuccess: () => {
      toast.success("Obrigado pela avaliação.");
      void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!order) return null;

  const currentStep = Math.max(steps.indexOf(order.status), 0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Link to="/orders" className="text-sm text-muted-foreground hover:underline">
          ← Encomendas
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold">{order.merchantName}</h1>
          <span className="rounded-md bg-accent/20 px-2 py-1 text-xs font-bold">
            {statusLabels[order.status] ?? order.status}
          </span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {new Date(order.createdAt).toLocaleString("pt-AO")} · {order.deliveryAddress}
        </p>

        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-bold">Acompanhar entrega</h2>
          <div className="map-grid relative mt-4 h-48 rounded-xl border border-border bg-secondary">
            <div className="absolute left-8 top-8 grid size-9 place-items-center rounded-full bg-accent text-accent-foreground">
              <Store className="size-4" />
            </div>
            <div className="absolute bottom-8 right-8 grid size-9 place-items-center rounded-full bg-foreground text-background">
              <House className="size-4" />
            </div>
            <div className="absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-primary text-primary-foreground">
              <Bike className="size-4" />
            </div>
          </div>
          <ol className="mt-6 space-y-4 border-l-2 border-primary pl-5">
            {steps.map((step, index) => (
              <li key={step} className={index <= currentStep ? "" : "opacity-40"}>
                <p className="font-semibold">{statusLabels[step]}</p>
                <p className="text-xs text-muted-foreground">
                  {index < currentStep ? "Concluído" : index === currentStep ? "Agora" : "Em espera"}
                </p>
              </li>
            ))}
          </ol>
          <div className="mt-6 rounded-xl bg-secondary p-4">
            <p className="text-sm text-muted-foreground">Código de entrega</p>
            <p className="font-display text-2xl font-bold">{order.confirmationCode}</p>
            <p className="mt-1 text-xs text-muted-foreground">Mostre este código ao estafeta ao receber.</p>
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-bold">Recibo</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span>{money(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{money(order.subtotal)}</span>
            </div>
            <div className="mt-2 flex justify-between">
              <span>Entrega</span>
              <span>{money(order.deliveryFee)}</span>
            </div>
            <div className="mt-3 flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{money(order.total)}</span>
            </div>
            <p className="mt-3 text-muted-foreground">
              {paymentLabels[order.paymentMethod] ?? order.paymentMethod} ·{" "}
              {order.paymentStatus === "paid" ? "Pago" : "Pagamento pendente"}
            </p>
            <p className="text-muted-foreground">Telefone: {order.customerPhone}</p>
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-bold">Avaliar a loja</h2>
          {order.status === "delivered" ? (
            <>
              <div className="mt-4 flex gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} estrelas`}
                    onClick={() => setRating(value)}
                    className="p-1"
                  >
                    <Star className={value <= rating ? "size-6 fill-current text-primary" : "size-6 text-muted-foreground"} />
                  </button>
                ))}
              </div>
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={3}
                placeholder="Como foi a sua experiência?"
                className="mt-4 w-full rounded-lg border border-input bg-background p-3 outline-none focus:ring-2 focus:ring-ring"
              />
              <Button
                className="mt-4"
                variant="market"
                disabled={reviewMutation.isPending}
                onClick={() => reviewMutation.mutate()}
              >
                {order.review ? "Atualizar avaliação" : "Enviar avaliação"}
              </Button>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Poderá avaliar a loja depois de a encomenda ser entregue.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
