-- Device Health & Error Logging (B3) - Serial Number variant

-- 1) Update public.devices
ALTER TABLE public.devices
ADD COLUMN IF NOT EXISTS serial_number text UNIQUE,
ADD COLUMN IF NOT EXISTS last_seen timestamp with time zone;

ALTER TABLE public.devices
DROP COLUMN IF EXISTS internal_id;

-- 2) Create enums
DO $$
BEGIN
	CREATE TYPE public.device_status AS ENUM ('online', 'offline');
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
	CREATE TYPE public.app_source AS ENUM ('kiosk', 'pos', 'kitchen_display');
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;

-- 3) Create device_health
CREATE TABLE IF NOT EXISTS public.device_health (
	id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	device_id bigint NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
	location_id bigint REFERENCES public.locations(location_id),
	status public.device_status NOT NULL,
	created_at timestamp with time zone DEFAULT now()
);

-- 4) Create device_errors
CREATE TABLE IF NOT EXISTS public.device_errors (
	id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	device_id bigint NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
	location_id bigint REFERENCES public.locations(location_id),
	app_source public.app_source NOT NULL,
	app_version text NOT NULL,
	error_message text NOT NULL,
	payload jsonb NOT NULL,
	created_at timestamp with time zone DEFAULT now()
);

-- 5) Enable RLS and policy for device_errors inserts
ALTER TABLE public.device_errors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Devices can insert their own errors" ON public.device_errors;
CREATE POLICY "Devices can insert their own errors"
ON public.device_errors
FOR INSERT
WITH CHECK (
	device_id::text = current_setting('request.headers', true)::json->>'x-zorgo-device-id'
);

ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Devices can update their last_seen" ON public.devices;
CREATE POLICY "Devices can update their last_seen"
ON public.devices
FOR UPDATE
WITH CHECK (
	device_id::text = current_setting('request.headers', true)::json->>'x-zorgo-device-id'
);

-- 6) mark_offline_devices() and pg_cron schedule (Passive Check)
-- Enable pg_cron in Supabase Dashboard before running this.
CREATE OR REPLACE FUNCTION public.mark_offline_devices()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
	INSERT INTO public.device_health (device_id, location_id, status, created_at)
	SELECT
		d.device_id,
		d.location_id,
		'offline'::public.device_status,
		now()
	FROM public.devices d
	WHERE d.last_seen IS NULL
		OR d.last_seen < now() - interval '10 minutes';
END;
$$;

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('*/5 * * * *', 'SELECT mark_offline_devices()');
