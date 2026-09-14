import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useSession } from "@/hooks/useSession";
import { SiteHeader } from "@/components/site-header";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar na SysTech — conta de cliente" },
      { name: "description", content: "Entre ou crie a sua conta SysTech para encomendar em lojas de Luanda." },
      { property: "og:title", content: "Entrar na SysTech — conta de cliente" },
      { property: "og:description", content: "Entre ou crie a sua conta SysTech para encomendar em lojas de Luanda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate({ to: "/", replace: true });
  }, [user, navigate]);

  async function submit() {
    setBusy(true);
    setMessage("");
    const result =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: window.location.origin },
          });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === "signup" && !result.data.session) setMessage("Confirme o link enviado para o seu email.");
  }

  async function googleLogin() {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) setMessage(result.error.message);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 py-12">
        <h1 className="font-display text-3xl font-bold">A sua conta</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Entre para guardar as suas moradas, encomendar e acompanhar as entregas.
        </p>

        <div className="mt-8 rounded-xl border border-border bg-card p-5">
          <div className="mb-5 grid grid-cols-2 gap-2">
            <Button variant={mode === "login" ? "market" : "marketOutline"} onClick={() => setMode("login")}>
              Entrar
            </Button>
            <Button variant={mode === "signup" ? "market" : "marketOutline"} onClick={() => setMode("signup")}>
              Criar conta
            </Button>
          </div>
          <label className="text-sm font-medium">
            Email
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              autoComplete="email"
              className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Palavra-passe
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="mt-1 h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          {message && <p className="mt-3 text-sm text-destructive">{message}</p>}
          <Button className="mt-5 w-full" size="market" variant="market" disabled={busy} onClick={submit}>
            {mode === "login" ? "Entrar" : "Criar conta"}
          </Button>
          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            OU
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button className="w-full" size="market" variant="marketOutline" onClick={googleLogin}>
            Continuar com Google
          </Button>
        </div>
      </main>
    </div>
  );
}
