REVOKE ALL ON FUNCTION public.refresh_merchant_rating() FROM public;
REVOKE ALL ON FUNCTION public.refresh_merchant_rating() FROM anon;
REVOKE ALL ON FUNCTION public.refresh_merchant_rating() FROM authenticated;
REVOKE ALL ON FUNCTION public.place_order(uuid, uuid, text, text, text, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM public;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM anon;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM authenticated;