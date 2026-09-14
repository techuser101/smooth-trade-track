import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, MapPin, Package, ShoppingBag, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { money } from "@/lib/merchant-images";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";

export function SiteHeader({ onOpenCart }: { onOpenCart?: () => void }) {
  const { count, subtotal } = useCart();
  const { user } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 lg:px-6">
        <Link to="/" className="flex items-center gap-2 font-display font-bold">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">S</span>
          <span>SysTech</span>
        </Link>
        <div className="ml-auto hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
          <MapPin className="size-4" />
          Luanda
        </div>
        {user ? (
          <>
            <Button variant="ghost" size="icon" aria-label="Encomendas" title="Encomendas" asChild>
              <Link to="/orders">
                <Package />
              </Link>
            </Button>
            <Button variant="ghost" size="icon" aria-label="Perfil" title="Perfil" asChild>
              <Link to="/account">
                <UserRound />
              </Link>
            </Button>
            <Button variant="ghost" size="icon" aria-label="Sair" title="Sair" onClick={signOut}>
              <LogOut />
            </Button>
          </>
        ) : (
          <Button variant="marketOutline" asChild>
            <Link to="/auth">Entrar</Link>
          </Button>
        )}
        {onOpenCart ? (
          <Button variant="market" onClick={onOpenCart}>
            <ShoppingBag /> {count ? `${count} · ${money(subtotal)}` : "Carrinho"}
          </Button>
        ) : (
          <Button variant="market" asChild>
            <Link to="/">
              <ShoppingBag /> {count ? `${count} · ${money(subtotal)}` : "Carrinho"}
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}
