import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { deleteAddress, getAccount, saveAddress, saveProfile, type Address } from "@/lib/customer.functions";

const accountQuery = queryOptions({
  queryKey: ["account"],
  queryFn: () => getAccount(),
});

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Perfil e moradas — SysTech" },
      { name: "description", content: "Guarde o seu nome, telefone e moradas de entrega em Luanda." },
      { property: "og:title", content: "Perfil e moradas — SysTech" },
      { property: "og:description", content: "Guarde o seu nome, telefone e moradas de entrega em Luanda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountPage,
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-sm text-destructive">
      {error.message}
    </p>
  ),
  notFoundComponent: () => <p className="p-6">Perfil não encontrado.</p>,
});

const emptyAddress = { label: "Casa", street: "", municipality: "", city: "Luanda", isDefault: true };

function AccountPage() {
  const { data } = useSuspenseQuery(accountQuery);
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(data.profile.fullName);
  const [phone, setPhone] = useState(data.profile.phone);
  const [form, setForm] = useState<typeof emptyAddress & { id?: string }>(emptyAddress);
  const [showForm, setShowForm] = useState(data.addresses.length === 0);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["account"] });

  const profileMutation = useMutation({
    mutationFn: () => saveProfile({ data: { fullName, phone } }),
    onSuccess: () => {
      toast.success("Perfil guardado.");
      void refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const addressMutation = useMutation({
    mutationFn: () => saveAddress({ data: form }),
    onSuccess: () => {
      toast.success("Morada guardada.");
      setForm(emptyAddress);
      setShowForm(false);
      void refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteAddress({ data: { id } }),
    onSuccess: () => {
      toast.success("Morada removida.");
      void refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function edit(address: Address) {
    setForm({
      id: address.id,
      label: address.label,
      street: address.street,
      municipality: address.municipality,
      city: address.city,
      isDefault: address.isDefault,
    });
    setShowForm(true);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl font-bold">Perfil e moradas</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O nome e o telefone são usados pelo estafeta. É preciso uma morada para encomendar.
        </p>

        <section className="mt-8 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-bold">Os seus dados</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Nome completo
              <input
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="text-sm font-medium">
              Telefone
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="tel"
                placeholder="+244 9xx xxx xxx"
                className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </div>
          <Button
            className="mt-5"
            variant="market"
            disabled={profileMutation.isPending}
            onClick={() => profileMutation.mutate()}
          >
            Guardar dados
          </Button>
        </section>

        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Moradas de entrega</h2>
            <Button
              variant="marketOutline"
              size="sm"
              onClick={() => {
                setForm(emptyAddress);
                setShowForm(true);
              }}
            >
              <Plus /> Nova morada
            </Button>
          </div>

          <ul className="mt-4 space-y-3">
            {data.addresses.map((address) => (
              <li key={address.id} className="flex items-center gap-3 rounded-lg bg-secondary p-3">
                <div className="flex-1">
                  <p className="font-semibold">
                    {address.label}
                    {address.isDefault && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded bg-accent/20 px-2 py-0.5 text-xs font-bold">
                        <Check className="size-3" /> Predefinida
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {address.street}, {address.municipality}, {address.city}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => edit(address)}>
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remover morada"
                  onClick={() => removeMutation.mutate(address.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
            {data.addresses.length === 0 && (
              <li className="text-sm text-muted-foreground">Ainda não tem moradas guardadas.</li>
            )}
          </ul>

          {showForm && (
            <div className="mt-5 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Nome da morada
                <input
                  value={form.label}
                  onChange={(event) => setForm({ ...form, label: event.target.value })}
                  className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="text-sm font-medium">
                Rua e número
                <input
                  value={form.street}
                  onChange={(event) => setForm({ ...form, street: event.target.value })}
                  className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="text-sm font-medium">
                Município
                <input
                  value={form.municipality}
                  onChange={(event) => setForm({ ...form, municipality: event.target.value })}
                  className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="text-sm font-medium">
                Cidade
                <input
                  value={form.city}
                  onChange={(event) => setForm({ ...form, city: event.target.value })}
                  className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
                  className="size-4"
                />
                Usar como morada predefinida
              </label>
              <div className="flex items-end gap-2">
                <Button variant="market" disabled={addressMutation.isPending} onClick={() => addressMutation.mutate()}>
                  Guardar morada
                </Button>
                <Button variant="ghost" onClick={() => setShowForm(false)}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
