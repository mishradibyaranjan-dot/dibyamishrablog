CREATE OR REPLACE FUNCTION public.reject_blocked_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.email IS NOT NULL
     AND (public.is_blocked_email(NEW.email) OR public.is_disposable_email(NEW.email)) THEN
    RAISE EXCEPTION 'Email domain is not allowed' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.reject_blocked_email() FROM PUBLIC, anon, authenticated;