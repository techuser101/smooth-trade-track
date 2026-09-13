CREATE OR REPLACE FUNCTION public.place_order(
  _merchant_id uuid,
  _address_id uuid,
  _delivery_address text,
  _customer_phone text,
  _payment_method text,
  _items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _order_id uuid;
  _subtotal numeric := 0;
  _fee numeric := 0;
  _item jsonb;
  _product public.products;
  _qty integer;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF _payment_method NOT IN ('multicaixa_express', 'cash_on_delivery') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  IF _items IS NULL OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'Order has no items';
  END IF;

  SELECT delivery_fee INTO _fee FROM public.merchants WHERE id = _merchant_id AND is_approved;
  IF _fee IS NULL THEN
    RAISE EXCEPTION 'Merchant not available';
  END IF;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (_item->>'quantity')::int;
    IF _qty IS NULL OR _qty < 1 THEN
      RAISE EXCEPTION 'Invalid quantity';
    END IF;

    SELECT * INTO _product FROM public.products
    WHERE id = (_item->>'product_id')::uuid AND merchant_id = _merchant_id
    FOR UPDATE;

    IF _product.id IS NULL OR NOT _product.is_available THEN
      RAISE EXCEPTION 'Product not available';
    END IF;
    IF _product.stock_quantity < _qty THEN
      RAISE EXCEPTION 'Insufficient stock for %', _product.name;
    END IF;

    _subtotal := _subtotal + (_product.price * _qty);
  END LOOP;

  INSERT INTO public.orders (
    user_id, merchant_id, address_id, delivery_address, customer_phone,
    payment_method, payment_status, status, subtotal, delivery_fee, total
  ) VALUES (
    _user_id, _merchant_id, _address_id, _delivery_address, _customer_phone,
    _payment_method, 'pending', 'placed', _subtotal, _fee, _subtotal + _fee
  ) RETURNING id INTO _order_id;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (_item->>'quantity')::int;

    SELECT * INTO _product FROM public.products WHERE id = (_item->>'product_id')::uuid;

    INSERT INTO public.order_items (order_id, product_id, product_name, quantity, unit_price, line_total)
    VALUES (_order_id, _product.id, _product.name, _qty, _product.price, _product.price * _qty);

    UPDATE public.products
    SET stock_quantity = stock_quantity - _qty
    WHERE id = _product.id;
  END LOOP;

  RETURN _order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.place_order(uuid, uuid, text, text, text, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.place_order(uuid, uuid, text, text, text, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.refresh_merchant_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _merchant uuid := COALESCE(NEW.merchant_id, OLD.merchant_id);
BEGIN
  UPDATE public.merchants m
  SET rating = COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.reviews r WHERE r.merchant_id = _merchant), 0),
      review_count = (SELECT count(*) FROM public.reviews r WHERE r.merchant_id = _merchant)
  WHERE m.id = _merchant;
  RETURN NULL;
END;
$$;

CREATE TRIGGER reviews_refresh_merchant_rating
AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.refresh_merchant_rating();