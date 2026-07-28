

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "acquisition";


ALTER SCHEMA "acquisition" OWNER TO "postgres";


CREATE SCHEMA IF NOT EXISTS "app_auth";


ALTER SCHEMA "app_auth" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "pg_cron" WITH SCHEMA "pg_catalog";






CREATE SCHEMA IF NOT EXISTS "pgboss";


ALTER SCHEMA "pgboss" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "pgsodium";








ALTER SCHEMA "public" OWNER TO "postgres";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE SCHEMA IF NOT EXISTS "staging";


ALTER SCHEMA "staging" OWNER TO "postgres";


CREATE SCHEMA IF NOT EXISTS "transition";


ALTER SCHEMA "transition" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "moddatetime" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "postgis" WITH SCHEMA "public";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";






CREATE EXTENSION IF NOT EXISTS "wrappers" WITH SCHEMA "extensions";






CREATE TYPE "pgboss"."job_state" AS ENUM (
    'created',
    'retry',
    'active',
    'completed',
    'cancelled',
    'failed'
);


ALTER TYPE "pgboss"."job_state" OWNER TO "postgres";


CREATE TYPE "public"."app_source" AS ENUM (
    'kiosk',
    'pos',
    'kitchen_display'
);


ALTER TYPE "public"."app_source" OWNER TO "postgres";


CREATE TYPE "public"."device_status" AS ENUM (
    'online',
    'offline',
    'unhealthy',
    'degraded'
);


ALTER TYPE "public"."device_status" OWNER TO "postgres";


CREATE TYPE "public"."location_status" AS ENUM (
    'active',
    'temporarily_closed',
    'permanently_closed'
);


ALTER TYPE "public"."location_status" OWNER TO "postgres";


CREATE TYPE "public"."measurement_types" AS ENUM (
    'weight',
    'count'
);


ALTER TYPE "public"."measurement_types" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "app_auth"."current_uid"() RETURNS "uuid"
    LANGUAGE "sql" STABLE
    AS $$
  SELECT auth.uid()
$$;


ALTER FUNCTION "app_auth"."current_uid"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "pgboss"."create_queue"("queue_name" "text", "options" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $_$
        DECLARE
          tablename varchar := CASE WHEN options->>'partition' = 'true'
                                THEN 'j' || encode(sha224(queue_name::bytea), 'hex')
                                ELSE 'job_common'
                                END;
          queue_created_on timestamptz;
        BEGIN

          WITH q as (
            INSERT INTO pgboss.queue (
              name,
              policy,
              retry_limit,
              retry_delay,
              retry_backoff,
              retry_delay_max,
              expire_seconds,
              retention_seconds,
              deletion_seconds,
              warning_queued,
              dead_letter,
              partition,
              table_name,
              heartbeat_seconds
            )
            VALUES (
              queue_name,
              options->>'policy',
              COALESCE((options->>'retryLimit')::int, 2),
              COALESCE((options->>'retryDelay')::int, 0),
              COALESCE((options->>'retryBackoff')::bool, false),
              (options->>'retryDelayMax')::int,
              COALESCE((options->>'expireInSeconds')::int, 900),
              COALESCE((options->>'retentionSeconds')::int, 1209600),
              COALESCE((options->>'deleteAfterSeconds')::int, 604800),
              COALESCE((options->>'warningQueueSize')::int, 0),
              options->>'deadLetter',
              COALESCE((options->>'partition')::bool, false),
              tablename,
              (options->>'heartbeatSeconds')::int
            )
            ON CONFLICT DO NOTHING
            RETURNING created_on
          )
          SELECT created_on into queue_created_on from q;

          IF queue_created_on IS NULL OR options->>'partition' IS DISTINCT FROM 'true' THEN
            RETURN;
          END IF;

          EXECUTE format('CREATE TABLE pgboss.%I (LIKE pgboss.job INCLUDING DEFAULTS)', tablename);

          EXECUTE pgboss.job_table_format($cmd$ALTER TABLE pgboss.job ADD PRIMARY KEY (name, id)$cmd$, tablename);
          EXECUTE pgboss.job_table_format($cmd$ALTER TABLE pgboss.job ADD CONSTRAINT q_fkey FOREIGN KEY (name) REFERENCES pgboss.queue (name) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED$cmd$, tablename);
          EXECUTE pgboss.job_table_format($cmd$ALTER TABLE pgboss.job ADD CONSTRAINT dlq_fkey FOREIGN KEY (dead_letter) REFERENCES pgboss.queue (name) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED$cmd$, tablename);

          EXECUTE pgboss.job_table_format($cmd$CREATE INDEX job_i5 ON pgboss.job (name, start_after) INCLUDE (priority, created_on, id) WHERE state < 'active'$cmd$, tablename);
          EXECUTE pgboss.job_table_format($cmd$CREATE UNIQUE INDEX job_i4 ON pgboss.job (name, singleton_on, COALESCE(singleton_key, '')) WHERE state <> 'cancelled' AND singleton_on IS NOT NULL$cmd$, tablename);
          EXECUTE pgboss.job_table_format($cmd$CREATE INDEX job_i7 ON pgboss.job (name, group_id) WHERE state = 'active' AND group_id IS NOT NULL$cmd$, tablename);

          IF options->>'policy' = 'short' THEN
            EXECUTE pgboss.job_table_format($cmd$CREATE UNIQUE INDEX job_i1 ON pgboss.job (name, COALESCE(singleton_key, '')) WHERE state = 'created' AND policy = 'short'$cmd$, tablename);
          ELSIF options->>'policy' = 'singleton' THEN
            EXECUTE pgboss.job_table_format($cmd$CREATE UNIQUE INDEX job_i2 ON pgboss.job (name, COALESCE(singleton_key, '')) WHERE state = 'active' AND policy = 'singleton'$cmd$, tablename);
          ELSIF options->>'policy' = 'stately' THEN
            EXECUTE pgboss.job_table_format($cmd$CREATE UNIQUE INDEX job_i3 ON pgboss.job (name, state, COALESCE(singleton_key, '')) WHERE state <= 'active' AND policy = 'stately'$cmd$, tablename);
          ELSIF options->>'policy' = 'exclusive' THEN
            EXECUTE pgboss.job_table_format($cmd$CREATE UNIQUE INDEX job_i6 ON pgboss.job (name, COALESCE(singleton_key, '')) WHERE state <= 'active' AND policy = 'exclusive'$cmd$, tablename);
          ELSIF options->>'policy' = 'key_strict_fifo' THEN
            EXECUTE pgboss.job_table_format($cmd$CREATE UNIQUE INDEX job_i8 ON pgboss.job (name, singleton_key) WHERE state IN ('active', 'retry', 'failed') AND policy = 'key_strict_fifo'$cmd$, tablename);
            EXECUTE pgboss.job_table_format($cmd$ALTER TABLE pgboss.job ADD CONSTRAINT job_key_strict_fifo_singleton_key_check CHECK (NOT (policy = 'key_strict_fifo' AND singleton_key IS NULL))$cmd$, tablename);
          END IF;

          EXECUTE format('ALTER TABLE pgboss.%I ADD CONSTRAINT cjc CHECK (name=%L)', tablename, queue_name);
          EXECUTE format('ALTER TABLE pgboss.job ATTACH PARTITION pgboss.%I FOR VALUES IN (%L)', tablename, queue_name);
        END;
        $_$;


ALTER FUNCTION "pgboss"."create_queue"("queue_name" "text", "options" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "pgboss"."delete_queue"("queue_name" "text") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
    DECLARE
      v_table varchar;
      v_partition bool;
    BEGIN
      SELECT table_name, partition
      FROM pgboss.queue
      WHERE name = queue_name
      INTO v_table, v_partition;

      IF v_partition THEN
        EXECUTE format('DROP TABLE IF EXISTS pgboss.%I', v_table);
      ELSE
        EXECUTE format('DELETE FROM pgboss.%I WHERE name = %L', v_table, queue_name);
      END IF;

      DELETE FROM pgboss.queue WHERE name = queue_name;
    END;
    $$;


ALTER FUNCTION "pgboss"."delete_queue"("queue_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "pgboss"."job_table_format"("command" "text", "table_name" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE
    AS $_$
      SELECT format(
        replace(
          replace(command, '.job', '.%1$I'),
          'job_i', '%1$s_i'
        ),
        table_name
      );
    $_$;


ALTER FUNCTION "pgboss"."job_table_format"("command" "text", "table_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "pgboss"."job_table_run"("command" "text", "tbl_name" "text" DEFAULT NULL::"text", "queue_name" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
    DECLARE
      tbl RECORD;
    BEGIN
      IF queue_name IS NOT NULL THEN
        SELECT table_name INTO tbl_name FROM pgboss.queue WHERE name = queue_name;
      END IF;

      IF tbl_name IS NOT NULL THEN
        EXECUTE pgboss.job_table_format(command, tbl_name);
        RETURN;
      END IF;

      EXECUTE pgboss.job_table_format(command, 'job_common');

      FOR tbl IN SELECT table_name FROM pgboss.queue WHERE partition = true
      LOOP
        EXECUTE pgboss.job_table_format(command, tbl.table_name);
      END LOOP;
    END;
    $$;


ALTER FUNCTION "pgboss"."job_table_run"("command" "text", "tbl_name" "text", "queue_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "pgboss"."job_table_run_async"("command_name" "text", "version" integer, "command" "text", "tbl_name" "text" DEFAULT NULL::"text", "queue_name" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
    BEGIN
      IF queue_name IS NOT NULL THEN
        SELECT table_name INTO tbl_name FROM pgboss.queue WHERE name = queue_name;
      END IF;

      IF tbl_name IS NOT NULL THEN
        INSERT INTO pgboss.bam (name, version, status, queue, table_name, command)
        VALUES (
          command_name,
          version,
          'pending',
          queue_name,
          tbl_name,
          pgboss.job_table_format(command, tbl_name)
        );
        RETURN;
      END IF;

      INSERT INTO pgboss.bam (name, version, status, queue, table_name, command)
      SELECT
        command_name,
        version,
        'pending',
        NULL,
        'job_common',
        pgboss.job_table_format(command, 'job_common')
      UNION ALL
      SELECT
        command_name,
        version,
        'pending',
        queue.name,
        queue.table_name,
        pgboss.job_table_format(command, queue.table_name)
      FROM pgboss.queue
      WHERE partition = true;
    END;
    $$;


ALTER FUNCTION "pgboss"."job_table_run_async"("command_name" "text", "version" integer, "command" "text", "tbl_name" "text", "queue_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) RETURNS "public"."vector"
    LANGUAGE "plpgsql" IMMUTABLE STRICT SECURITY DEFINER
    AS $$
DECLARE
  v float8[] := ARRAY[
        COALESCE(p_like_count ,0)::float8,
        COALESCE(p_dislike_count,0)::float8,
        COALESCE(p_order_count ,0)::float8
     ];
BEGIN
  RETURN (v || array_fill(0::float8, ARRAY[13]))::vector;
END;
$$;


ALTER FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_access"("lookup_franchise_id" integer DEFAULT NULL::integer, "lookup_location_id" integer DEFAULT NULL::integer) RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    AS $$
begin
  -- 1. If no IDs are provided, deny access immediately (fail safe)
  if lookup_franchise_id is null and lookup_location_id is null then
    return false;
  end if;

  return exists (
    select 1
    from permissions
    where permissions.user_id = auth.uid()
    and (
      -- Match Franchise Access
      (lookup_franchise_id is not null and permissions.franchise_id = lookup_franchise_id)
      OR
      -- Match Location Access
      (lookup_location_id is not null and permissions.location_id = lookup_location_id)
    )
  );
end;
$$;


ALTER FUNCTION "public"."check_access"("lookup_franchise_id" integer, "lookup_location_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_access"("lookup_franchise_id" "uuid" DEFAULT NULL::"uuid", "lookup_location_id" "uuid" DEFAULT NULL::"uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    AS $$
begin
  -- 1. If no IDs are provided, deny access immediately (fail safe)
  if lookup_franchise_id is null and lookup_location_id is null then
    return false;
  end if;

  return exists (
    select 1
    from permissions
    where permissions.user_id = auth.uid()
    and (
      -- Match Franchise Access
      (lookup_franchise_id is not null and permissions.franchise_id = lookup_franchise_id)
      OR
      -- Match Location Access
      (lookup_location_id is not null and permissions.location_id = lookup_location_id)
    )
  );
end;
$$;


ALTER FUNCTION "public"."check_access"("lookup_franchise_id" "uuid", "lookup_location_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_sms_log"("blast_id" "uuid", "customer_id" integer, "franchise_id" integer, "phone_number" "text", "promotion_id" integer, "order_id" integer, "cart_data" "jsonb", "expires_at" timestamp without time zone, "slug" "text", "sent_at" timestamp without time zone, "dry_run" boolean) RETURNS TABLE("shortened_url_id" "uuid", "sent_message_log_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$DECLARE
  url_id UUID;
  log_id UUID;
BEGIN
  -- Create the shortened URL record
  INSERT INTO shortened_urls (
    slug,
    blast_id,
    franchise_id,
    customer_id,
    promotion_id,
    order_id,
    cart_data,
    expires_at
  ) VALUES (
    slug,
    blast_id,
    franchise_id,
    customer_id,
    promotion_id,
    order_id,
    cart_data,
    expires_at
  )
  RETURNING id INTO url_id;

  -- Create the sent message log record
  INSERT INTO sent_messages_log (
    blast_id,
    customer_id,
    franchise_id,
    phone_number,
    shortened_url_id,
    sent_at,
    status
  ) VALUES (
    blast_id,
    customer_id,
    franchise_id,
    phone_number,
    url_id,
    sent_at,
    CASE WHEN dry_run THEN 'dry_run' ELSE 'sent' END
  )
  RETURNING id INTO log_id;

  RETURN QUERY SELECT url_id, log_id;
END;$$;


ALTER FUNCTION "public"."create_sms_log"("blast_id" "uuid", "customer_id" integer, "franchise_id" integer, "phone_number" "text", "promotion_id" integer, "order_id" integer, "cart_data" "jsonb", "expires_at" timestamp without time zone, "slug" "text", "sent_at" timestamp without time zone, "dry_run" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_api_key"() RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  chars text[] := '{0,1,2,3,4,5,6,7,8,9,a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z,A,B,C,D,E,F,G,H,I,J,K,L,M,N,O,P,Q,R,S,T,U,V,W,X,Y,Z}';
  result text := 'pk_live_';
  i integer := 0;
BEGIN
  FOR i IN 1..32 LOOP
    result := result || chars[1+random()*(array_length(chars, 1)-1)];
  END LOOP;
  RETURN result;
END;
$$;


ALTER FUNCTION "public"."generate_api_key"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_revenue_timeseries"("start_date" timestamp with time zone, "end_date" timestamp with time zone, "franchise_id" bigint, "location_ids" integer[] DEFAULT NULL::integer[]) RETURNS TABLE("period" timestamp with time zone, "total_revenue" bigint, "location_id" bigint)
    LANGUAGE "plpgsql"
    AS $$BEGIN
  RETURN QUERY
  SELECT
  DATE_TRUNC('hour', o.time_placed) AS period,
  SUM(oi.price_at_order)::bigint AS total_revenue,
  CASE
    WHEN location_ids IS NULL OR array_length(location_ids, 1) = 0
      THEN NULL::bigint
    ELSE o.location_id::bigint
  END AS location_id
FROM order_items oi
JOIN orders o ON oi.order_id = o.order_id
JOIN locations l ON o.location_id = l.location_id
WHERE l.franchise_id = franchise_id
  AND (
        location_ids IS NULL
        OR array_length(location_ids, 1) = 0
        OR o.location_id = ANY(location_ids)
      )
  AND o.time_placed >= start_date
  AND o.time_placed < end_date
GROUP BY
  DATE_TRUNC('hour', o.time_placed),
  CASE
    WHEN location_ids IS NULL OR array_length(location_ids, 1) = 0
      THEN NULL::bigint
    ELSE o.location_id::bigint
  END
ORDER BY period;

END;$$;


ALTER FUNCTION "public"."get_revenue_timeseries"("start_date" timestamp with time zone, "end_date" timestamp with time zone, "franchise_id" bigint, "location_ids" integer[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_revenue_timeseries"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_franchise_id" bigint, "p_location_ids" bigint[] DEFAULT NULL::bigint[]) RETURNS TABLE("period" timestamp with time zone, "total_revenue" bigint, "location_id" bigint)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    DATE_TRUNC('hour', o.time_placed) AS period,
    SUM(oi.price_at_order)::bigint AS total_revenue,
    CASE
      WHEN p_location_ids IS NULL OR array_length(p_location_ids, 1) = 0
        THEN NULL::bigint
      ELSE o.location_id::bigint
    END AS location_id
  FROM order_items oi
  JOIN orders o ON oi.order_id = o.order_id
  JOIN locations l ON o.location_id = l.location_id
  WHERE l.franchise_id = p_franchise_id
    AND (
         p_location_ids IS NULL
         OR array_length(p_location_ids, 1) = 0
         OR o.location_id = ANY(p_location_ids)
        )
    AND o.time_placed >= p_start_date
    AND o.time_placed < p_end_date
  GROUP BY 1, 3
  ORDER BY 1;
END;
$$;


ALTER FUNCTION "public"."get_revenue_timeseries"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_franchise_id" bigint, "p_location_ids" bigint[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_total_revenue"("p_franchise_id" integer, "p_start_time" timestamp with time zone, "p_end_time" timestamp with time zone, "p_location_id" integer DEFAULT NULL::integer) RETURNS numeric
    LANGUAGE "plpgsql" STABLE
    AS $$
BEGIN
  RETURN (
    SELECT COALESCE(SUM(oi.order_revenue), 0)
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.order_id
    JOIN locations l ON o.location_id = l.location_id
    WHERE l.franchise_id = p_franchise_id
      AND (p_location_id IS NULL OR o.location_id = p_location_id)
      AND o.time_placed >= p_start_time
      AND o.time_placed < p_end_time
  );
END;
$$;


ALTER FUNCTION "public"."get_total_revenue"("p_franchise_id" integer, "p_start_time" timestamp with time zone, "p_end_time" timestamp with time zone, "p_location_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_id_by_email"("user_email" "text") RETURNS "uuid"
    LANGUAGE "sql" SECURITY DEFINER
    AS $$
  SELECT id FROM auth.users WHERE email = user_email LIMIT 1;
$$;


ALTER FUNCTION "public"."get_user_id_by_email"("user_email" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_authenticated"("p_franchise_id" bigint DEFAULT NULL::bigint, "p_location_id" bigint DEFAULT NULL::bigint) RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Not signed in
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  -- Location-scoped check (POS devices, per-location users, franchise-wide users)
  IF p_location_id IS NOT NULL THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.permissions p
      WHERE p.user_id = auth.uid()
        AND (
          p.location_id = p_location_id
          OR (
            p.location_id IS NULL
            AND p.franchise_id = (
              SELECT l.franchise_id
              FROM public.locations l
              WHERE l.location_id = p_location_id
            )
          )
        )
    );
  END IF;

  -- Franchise-scoped check (any permission row on that franchise)
  IF p_franchise_id IS NOT NULL THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.permissions p
      WHERE p.user_id = auth.uid()
        AND p.franchise_id = p_franchise_id
    );
  END IF;

  RETURN false;
END;
$$;


ALTER FUNCTION "public"."is_authenticated"("p_franchise_id" bigint, "p_location_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_franchise_owner"("lookup_franchise_id" bigint) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
	select exists (
		select 1 from public.permissions
		where user_id = auth.uid()
			and franchise_id = lookup_franchise_id
			and location_id is null
			and role in ('owner', 'admin')
	);
$$;


ALTER FUNCTION "public"."is_franchise_owner"("lookup_franchise_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_portal_user"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.permissions
    WHERE user_id = auth.uid()
    AND portal_role IS NOT NULL
  )
$$;


ALTER FUNCTION "public"."is_portal_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."jwt_franchise_ids"() RETURNS integer[]
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  SELECT COALESCE(
    ARRAY(
      SELECT jsonb_array_elements_text(auth.jwt() -> 'franchise_ids')::integer
    ),
    '{}'::integer[]
  )
$$;


ALTER FUNCTION "public"."jwt_franchise_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."jwt_location_ids"() RETURNS integer[]
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  SELECT COALESCE(
    ARRAY(
      SELECT jsonb_array_elements_text(auth.jwt() -> 'location_ids')::integer
    ),
    '{}'::integer[]
  )
$$;


ALTER FUNCTION "public"."jwt_location_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."mark_offline_devices"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO device_health (device_id, location_id, status, failure_reason)
  SELECT d.device_id, d.location_id, 'offline', 'Server has not heard from tablet'
  FROM devices d
  WHERE d.active = true
    AND (d.last_seen IS NULL OR d.last_seen < now() - interval '5 minutes');
END;
$$;


ALTER FUNCTION "public"."mark_offline_devices"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."portal_role"() RETURNS "text"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  SELECT portal_role FROM public.permissions
  WHERE user_id = auth.uid()
  AND portal_role IS NOT NULL
  LIMIT 1
$$;


ALTER FUNCTION "public"."portal_role"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."refresh_customer_behavior_traits"("p_customer_id" integer, "p_location_id" bigint, "p_order_method" integer, "p_order_timestamp" timestamp with time zone) RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
begin
	-- Compatibility shim for legacy triggers that still invoke this signature.
	return;
end;
$$;


ALTER FUNCTION "public"."refresh_customer_behavior_traits"("p_customer_id" integer, "p_location_id" bigint, "p_order_method" integer, "p_order_timestamp" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_order_item_lineage_defaults"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
	if nullif(btrim(new.lineage_code), '') is null then
		new.lineage_code := gen_random_uuid()::text;
	end if;

	if new.version_code is null then
		new.version_code := 1;
	end if;

	if nullif(btrim(new.change_type), '') is null then
		new.change_type := 'unchanged';
	end if;

	return new;
end;
$$;


ALTER FUNCTION "public"."set_order_item_lineage_defaults"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_franchise_requests_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
  BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
  END;
  $$;


ALTER FUNCTION "public"."update_franchise_requests_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) RETURNS double precision
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$
    SELECT (string_to_array(trim(both '[]' FROM v::text), ','))[idx]::double precision;
$$;


ALTER FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    z_id INT;
    i_id INT;
BEGIN
    SELECT id INTO z_id
    FROM   staging.zorgo_ingredients
    WHERE  lower(name)=lower(ing_name) LIMIT 1;

    IF z_id IS NULL THEN
        INSERT INTO staging.zorgo_ingredients(name)
        VALUES (ing_name) RETURNING id INTO z_id;
    END IF;

    SELECT id INTO i_id
    FROM   staging.ingredients
    WHERE  franchise_id = fr_id
      AND  zorgo_ingredient_id = z_id
    LIMIT 1;

    IF i_id IS NULL THEN
        INSERT INTO staging.ingredients(franchise_id,zorgo_ingredient_id,is_processed)
        VALUES (fr_id,z_id,FALSE) RETURNING id INTO i_id;
    END IF;

    RETURN i_id;
END;
$$;


ALTER FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    ingredient_record RECORD;
    location_ingredient_id_val INT;
    location_component_id_val INT;
BEGIN
    -- Decrement raw ingredients
    FOR ingredient_record IN 
        SELECT ingredient_id, grams_per_serving 
        FROM staging.component_ingredients 
        WHERE component_id = p_component_id
    LOOP
        SELECT location_ingredient_id INTO location_ingredient_id_val 
        FROM staging.location_ingredients 
        WHERE location_id = p_location_id AND ingredient_id = ingredient_record.ingredient_id;

        -- This will throw an error if not enough stock, which is desired behavior
        UPDATE staging.location_ingredients
        SET current_quantity = current_quantity - (ingredient_record.grams_per_serving * p_servings_to_prepare)
        WHERE location_ingredient_id = location_ingredient_id_val;
    END LOOP;

    -- Increment prepared component stock
    SELECT location_component_id INTO location_component_id_val 
    FROM staging.location_components 
    WHERE location_id = p_location_id AND component_id = p_component_id;

    UPDATE staging.location_components
    SET current_quantity = current_quantity + p_servings_to_prepare
    WHERE location_component_id = location_component_id_val;
END;
$$;


ALTER FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_component"("p_component_id" integer) RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$BEGIN
    IF EXISTS (
        SELECT 1 FROM staging.item_components WHERE component_id = p_component_id
    ) OR EXISTS (
        SELECT 1 FROM staging.item_rule_options WHERE component_id = p_component_id
    ) THEN
        RETURN 'Error: Component is in use in a menu item or rule.';
    END IF;

    DELETE FROM staging.component_ingredients WHERE component_id = p_component_id;
    DELETE FROM staging.component_containers WHERE component_id = p_component_id;
    DELETE FROM staging.location_components WHERE component_id = p_component_id;

    DELETE FROM staging.components WHERE id = p_component_id;

    RETURN 'Component deleted successfully.';
END;$$;


ALTER FUNCTION "staging"."delete_component"("p_component_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$BEGIN
    IF EXISTS (SELECT 1 FROM staging.component_ingredients WHERE ingredient_id = p_ingredient_id) THEN
        RETURN 'Error: Ingredient is used in a component recipe.';
    ELSE
        DELETE FROM staging.location_ingredients WHERE ingredient_id = p_ingredient_id;
        DELETE FROM staging.ingredient_constituents WHERE processed_ingredient_id = p_ingredient_id OR constituent_ingredient_id = p_ingredient_id;
        DELETE FROM staging.ingredients WHERE id = p_ingredient_id;
        RETURN 'Ingredient deleted successfully.';
    END IF;
END;$$;


ALTER FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_item"("p_base_item_id" integer) RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM staging.order_items WHERE item_id IN (SELECT item_id FROM staging.items WHERE base_item_id = p_base_item_id)) THEN
        -- Item has been ordered, perform a soft delete (archive)
        UPDATE staging.base_items SET status_id = (SELECT id FROM staging.order_statuses WHERE status_name = 'Archived') WHERE base_item_id = p_base_item_id;
        UPDATE staging.items SET status_id = (SELECT id FROM staging.order_statuses WHERE status_name = 'Archived') WHERE base_item_id = p_base_item_id;
        RETURN 'Item has been ordered and was archived.';
    ELSE
        -- Item has not been ordered, perform a hard delete
        -- The CASCADE constraints in the DB will handle child records.
        DELETE FROM staging.base_items WHERE base_item_id = p_base_item_id;
        RETURN 'Item permanently deleted.';
    END IF;
END;
$$;


ALTER FUNCTION "staging"."delete_item"("p_base_item_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$BEGIN
    DELETE FROM staging.suppliers
    WHERE id = (p_supplier_data->>'id')::INT;

    RETURN (p_supplier_data->>'id')::INT;
END;$$;


ALTER FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) RETURNS TABLE("customer_id" integer, "phone_number" "text", "last_order_date" timestamp with time zone)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        c.customer_id,
        c.phone_number::text,
        MAX(o.time_placed) as last_order_date
    FROM
        staging.customers c
    JOIN
        staging.orders o ON c.customer_id = o.customer_id
    WHERE
        c.phone_number IS NOT NULL AND c.phone_number::text != ''
        AND o.time_placed >= NOW() - (days_since_last_order || ' days')::interval
    GROUP BY
        c.customer_id, c.phone_number;
END;
$$;


ALTER FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) RETURNS TABLE("item_id" bigint, "similarity_score" double precision)
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    user_vec public.vector(64);
BEGIN
    SELECT taste_vector INTO user_vec
    FROM staging.user_taste_vectors
    WHERE user_taste_vectors.user_id = p_user_id;

    IF user_vec IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        fv.item_id,
        (1 - (user_vec <=> fv.flavor_vector))::FLOAT AS similarity_score
    FROM staging.item_flavor_vectors fv
    ORDER BY user_vec <=> fv.flavor_vector
    LIMIT p_limit;
END;
$$;


ALTER FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_1"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (1, 1, 'Carne Asada Taco', CURRENT_TIMESTAMP, 3, 6),
    (2, 1, 'Chicken Taco', CURRENT_TIMESTAMP, 3, 6),
    (3, 1, 'Breakfast Burrito #1', CURRENT_TIMESTAMP, 3, 1),
    (4, 1, 'Breakfast Burrito #2', CURRENT_TIMESTAMP, 3, 1),
    (5, 1, 'Breakfast Burrito #3', CURRENT_TIMESTAMP, 3, 1),
    (6, 1, 'Huevos Rancheros', CURRENT_TIMESTAMP, 3, 1),
    (7, 1, 'California Burrito', CURRENT_TIMESTAMP, 3, 2),
    (8, 1, 'Chicken Fajitas Burrito', CURRENT_TIMESTAMP, 3, 2),
    (9, 1, 'Carne Asada Burrito', CURRENT_TIMESTAMP, 3, 2),
    (10, 1, 'Grilled Vegetables Burrito', CURRENT_TIMESTAMP, 3, 2);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_1"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_2"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (11, 1, 'Beef and Cheese Burrito', CURRENT_TIMESTAMP, 3, 2),
    (12, 1, 'California Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (13, 1, 'Chicken Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (14, 1, 'BBQ Chicken Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (15, 1, 'Carne Asada Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (16, 1, 'Shrimp Quesadilla', CURRENT_TIMESTAMP, 3, 3),
    (17, 1, 'Grilled Chicken Bowl', CURRENT_TIMESTAMP, 3, 4),
    (18, 1, 'Grilled Vegetables Bowl', CURRENT_TIMESTAMP, 3, 4),
    (19, 1, 'Chicken Mole Bowl', CURRENT_TIMESTAMP, 3, 4),
    (20, 1, 'Carne Asada Bowl', CURRENT_TIMESTAMP, 3, 4);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_2"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_3"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (21, 1, 'Chicken Fajitas Bowl', CURRENT_TIMESTAMP, 3, 4),
    (22, 1, 'Taco Salad Bowl', CURRENT_TIMESTAMP, 3, 4),
    (23, 1, 'Meatlovers Taco', CURRENT_TIMESTAMP, 3, 5),
    (24, 1, 'Taco Ranchero', CURRENT_TIMESTAMP, 3, 5),
    (25, 1, 'Quesadilla Ranchera', CURRENT_TIMESTAMP, 3, 5),
    (26, 1, 'Taco Loco', CURRENT_TIMESTAMP, 3, 5),
    (27, 1, 'Taco Campechano', CURRENT_TIMESTAMP, 3, 5),
    (28, 1, 'Veggie Taco', CURRENT_TIMESTAMP, 3, 5),
    (29, 1, 'Ground Beef Taco', CURRENT_TIMESTAMP, 3, 6),
    (30, 1, 'Al Pastor Taco', CURRENT_TIMESTAMP, 3, 6);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_3"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_4"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (31, 1, 'Carnitas Taco', CURRENT_TIMESTAMP, 3, 6),
    (32, 1, 'Suadero Taco', CURRENT_TIMESTAMP, 3, 6),
    (33, 1, 'Chorizo Taco', CURRENT_TIMESTAMP, 3, 6),
    (34, 1, 'Shrimp Tostada', CURRENT_TIMESTAMP, 3, 7),
    (35, 1, 'Shrimp Tacos', CURRENT_TIMESTAMP, 3, 7),
    (36, 1, 'Birria Tacos', CURRENT_TIMESTAMP, 3, 7),
    (37, 1, 'Nacho Supreme', CURRENT_TIMESTAMP, 3, 7),
    (38, 1, 'Crunch Wrap', CURRENT_TIMESTAMP, 3, 7),
    (39, 1, 'Crunch Birria', CURRENT_TIMESTAMP, 3, 7),
    (40, 1, 'Birria Taco Dinner', CURRENT_TIMESTAMP, 3, 7);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_4"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_5"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (41, 1, 'Quesabirria Dinner', CURRENT_TIMESTAMP, 3, 7),
    (42, 1, 'Chicken Tostada', CURRENT_TIMESTAMP, 3, 7),
    (43, 1, 'Asada Fries ', CURRENT_TIMESTAMP, 3, 7),
    (44, 1, 'Chicken Enchiladas', CURRENT_TIMESTAMP, 3, 7),
    (45, 1, 'Combo Dinner', CURRENT_TIMESTAMP, 3, 7),
    (46, 1, 'Tamales Dinner', CURRENT_TIMESTAMP, 3, 7),
    (47, 1, 'Taco Dinner', CURRENT_TIMESTAMP, 3, 7),
    (48, 1, 'Chips & Guacamole', CURRENT_TIMESTAMP, 3, 8),
    (49, 1, 'Chips & Queso', CURRENT_TIMESTAMP, 3, 8),
    (50, 1, 'Choriqueso & Chips', CURRENT_TIMESTAMP, 3, 8);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_5"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_6"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (51, 1, '8 oz Chips & Guacamole', CURRENT_TIMESTAMP, 3, 8),
    (52, 1, '8 oz Chips & Queso', CURRENT_TIMESTAMP, 3, 8),
    (53, 1, '12 oz Chips & Guacamole', CURRENT_TIMESTAMP, 3, 8),
    (54, 1, '12 oz Chips & Queso', CURRENT_TIMESTAMP, 3, 8),
    (55, 1, 'Chips & Salsa', CURRENT_TIMESTAMP, 3, 8),
    (56, 1, 'Side Rice', CURRENT_TIMESTAMP, 3, 8),
    (57, 1, 'Side Beans', CURRENT_TIMESTAMP, 3, 8),
    (58, 1, 'Tres Leches Cake', CURRENT_TIMESTAMP, 3, 9),
    (59, 1, 'Mini Chocolate Cake', CURRENT_TIMESTAMP, 3, 9),
    (60, 1, 'Cheese Cake', CURRENT_TIMESTAMP, 3, 9);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_6"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_7"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (61, 1, 'Tiramisu Cake', CURRENT_TIMESTAMP, 3, 9),
    (62, 1, 'Carrot Cake', CURRENT_TIMESTAMP, 3, 9),
    (63, 1, 'Churros (Soft)', CURRENT_TIMESTAMP, 3, 9),
    (64, 1, 'Rice Pudding', CURRENT_TIMESTAMP, 3, 9),
    (65, 1, 'Street Corn', CURRENT_TIMESTAMP, 3, 9),
    (66, 1, 'Spicy Street Corn', CURRENT_TIMESTAMP, 3, 9),
    (67, 1, 'Mangonada', CURRENT_TIMESTAMP, 3, 9),
    (68, 1, 'Chicken Tamale', CURRENT_TIMESTAMP, 3, 8),
    (69, 1, 'Wings and Fries', CURRENT_TIMESTAMP, 3, 7),
    (70, 1, 'Can Drink', CURRENT_TIMESTAMP, 3, 9);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_7"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."insert_base_items_batch_8"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.base_items (base_item_id, franchise_id, name, created_at, status_id, category_id)
  VALUES
    (71, 1, 'Bottle Soda', CURRENT_TIMESTAMP, 3, 9),
    (72, 1, 'Mexican Coca Cola', CURRENT_TIMESTAMP, 3, 9),
    (73, 1, 'Jarritos', CURRENT_TIMESTAMP, 3, 9),
    (74, 1, 'Pork Tamale ', CURRENT_TIMESTAMP, 3, 8),
    (75, 1, 'Small Horchata', CURRENT_TIMESTAMP, 3, 9),
    (76, 1, 'Large Horchata', CURRENT_TIMESTAMP, 3, 9),
    (77, 1, 'Chicken Fajitas', CURRENT_TIMESTAMP, 3, 7);
END;
$$;


ALTER FUNCTION "staging"."insert_base_items_batch_8"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text" DEFAULT NULL::"text") RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    transaction_id INT;
    location_item_id INT;
BEGIN
    IF p_item_type = 'ingredient' THEN
        SELECT location_ingredient_id INTO location_item_id FROM staging.location_ingredients WHERE location_id = p_location_id AND ingredient_id = p_item_id;
        UPDATE staging.location_ingredients SET current_quantity = current_quantity + p_quantity_change WHERE location_ingredient_id = location_item_id;
        INSERT INTO staging.inventory_transactions (location_ingredient_id, quantity_grams_change, transaction_type_id, notes)
        VALUES (location_item_id, p_quantity_change, p_transaction_type_id, p_notes) RETURNING id INTO transaction_id;
    ELSIF p_item_type = 'component' THEN
        SELECT location_component_id INTO location_item_id FROM staging.location_components WHERE location_id = p_location_id AND component_id = p_item_id;
        UPDATE staging.location_components SET current_quantity = current_quantity + p_quantity_change WHERE location_component_id = location_item_id;
        INSERT INTO staging.component_transactions (location_component_id, quantity_servings_changed, transaction_type_id, notes)
        VALUES (location_item_id, p_quantity_change, p_transaction_type_id, p_notes) RETURNING id INTO transaction_id;
    END IF;
    
    RETURN transaction_id;
END;
$$;


ALTER FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."queue_user_vector"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  insert into staging.vector_generation_queue(entity_type, entity_id)
  values ('user', new.customer_id)
  on conflict do nothing;   -- avoid duplicates
  return new;
end $$;


ALTER FUNCTION "staging"."queue_user_vector"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    item_record RECORD;
BEGIN
    UPDATE staging.supplier_orders SET status_id = (SELECT id FROM staging.order_statuses WHERE status_name = 'Received') WHERE id = p_supplier_order_id;

    FOR item_record IN 
        SELECT ingredient_id, (grams_per_package * quantity) as total_grams
        FROM staging.supplier_order_items 
        WHERE order_id = p_supplier_order_id
    LOOP
        PERFORM staging.inventory_transaction(
            p_location_id, 
            item_record.ingredient_id, 
            'ingredient', 
            item_record.total_grams,
            (SELECT id FROM staging.component_types WHERE type_name = 'Stock Received'),
            'Received from supplier order ' || p_supplier_order_id
        );
    END LOOP;
END;
$$;


ALTER FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."touch_ingredient_metadata"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at := now();
  return new;
end $$;


ALTER FUNCTION "staging"."touch_ingredient_metadata"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "staging"."touch_ingredient_vectors"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
   new.updated_at := now();
   return new;
end $$;


ALTER FUNCTION "staging"."touch_ingredient_vectors"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_item_rule_options_batch_1"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.item_rule_options (option_id, rule_id, component_id, upcharge_price)
  VALUES
    (1, 1, NULL, 50),
    (2, 2, NULL, 30),
    (3, 3, NULL, 10),
    (4, 4, NULL, 0),
    (5, 5, NULL, 50),
    (6, 6, NULL, 25),
    (7, 7, NULL, 25),
    (8, 8, NULL, 25),
    (9, 9, NULL, 25),
    (10, 10, NULL, 25);
END;
$$;


ALTER FUNCTION "transition"."insert_item_rule_options_batch_1"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_item_rule_options_batch_2"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.item_rule_options (option_id, rule_id, component_id, upcharge_price)
  VALUES
    (11, 11, NULL, 25),
    (12, 12, NULL, 25),
    (13, 13, NULL, 25),
    (14, 14, NULL, 25),
    (15, 15, NULL, 25),
    (16, 16, NULL, 25),
    (17, 17, NULL, 0),
    (18, 18, NULL, 25);
END;
$$;


ALTER FUNCTION "transition"."insert_item_rule_options_batch_2"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_item_rules_batch_1"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.item_rules (rule_id, category_id, item_id, group_name, min_selection, max_selection, included_quantity)
  VALUES
    (1, 2, NULL, 'Add Beans', 0, 1, 0),
    (2, 3, NULL, 'Add Sour Cream', 0, 1, 0),
    (3, 3, NULL, 'Extra Crispy', 0, 1, 0),
    (4, 6, NULL, 'Corn Tortilla', 0, 1, 0),
    (5, 6, NULL, 'Flour Tortilla ', 0, 1, 0),
    (6, 6, NULL, 'Extra Onion', 0, 1, 0),
    (7, 6, NULL, 'Extra Cilantro ', 0, 1, 0),
    (8, 6, NULL, 'Extra Limes', 0, 1, 0),
    (9, 6, NULL, 'Add Cheese', 0, 1, 0),
    (10, 6, NULL, 'Add Lettuce ', 0, 1, 0);
END;
$$;


ALTER FUNCTION "transition"."insert_item_rules_batch_1"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_item_rules_batch_2"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.item_rules (rule_id, category_id, item_id, group_name, min_selection, max_selection, included_quantity)
  VALUES
    (11, 6, NULL, 'Add Pico', 0, 1, 0),
    (12, 6, NULL, 'Add Tomato ', 0, 1, 0),
    (13, 6, NULL, 'Add Jalapeno', 0, 1, 0),
    (14, 6, NULL, 'Extra Salsa Roja', 0, 1, 0),
    (15, 6, NULL, 'Extra Salsa Verde', 0, 1, 0),
    (16, 6, NULL, 'Add Sour Cream', 0, 1, 0),
    (17, 5, NULL, 'Corn Tortilla ', 0, 1, 0),
    (18, 5, NULL, 'Flour Tortilla ', 0, 1, 0);
END;
$$;


ALTER FUNCTION "transition"."insert_item_rules_batch_2"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_1"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (1, 1, 'Carne Asada Taco', 300, CURRENT_TIMESTAMP, 3),
    (2, 2, 'Chicken Taco', 300, CURRENT_TIMESTAMP, 3),
    (3, 3, 'Breakfast Burrito #1', 700, CURRENT_TIMESTAMP, 3),
    (4, 4, 'Breakfast Burrito #2', 700, CURRENT_TIMESTAMP, 3),
    (5, 5, 'Breakfast Burrito #3', 700, CURRENT_TIMESTAMP, 3),
    (6, 6, 'Huevos Rancheros', 700, CURRENT_TIMESTAMP, 3),
    (7, 7, 'California Burrito', 1100, CURRENT_TIMESTAMP, 3),
    (8, 8, 'Chicken Fajitas Burrito', 1200, CURRENT_TIMESTAMP, 3),
    (9, 9, 'Carne Asada Burrito', 1100, CURRENT_TIMESTAMP, 3),
    (10, 10, 'Grilled Vegetables Burrito', 1100, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_1"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_2"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (11, 11, 'Beef and Cheese Burrito', 1100, CURRENT_TIMESTAMP, 3),
    (12, 12, 'California Quesadilla', 1200, CURRENT_TIMESTAMP, 3),
    (13, 13, 'Chicken Quesadilla', 1100, CURRENT_TIMESTAMP, 3),
    (14, 14, 'BBQ Chicken Quesadilla', 1100, CURRENT_TIMESTAMP, 3),
    (15, 15, 'Carne Asada Quesadilla', 1200, CURRENT_TIMESTAMP, 3),
    (16, 16, 'Shrimp Quesadilla', 1300, CURRENT_TIMESTAMP, 3),
    (17, 17, 'Grilled Chicken Bowl', 1200, CURRENT_TIMESTAMP, 3),
    (18, 18, 'Grilled Vegetables Bowl', 1200, CURRENT_TIMESTAMP, 3),
    (19, 19, 'Chicken Mole Bowl', 1200, CURRENT_TIMESTAMP, 3),
    (20, 20, 'Carne Asada Bowl', 1200, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_2"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_3"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (21, 21, 'Chicken Fajitas Bowl', 1200, CURRENT_TIMESTAMP, 3),
    (22, 22, 'Taco Salad Bowl', 1200, CURRENT_TIMESTAMP, 3),
    (23, 23, 'Meatlovers Taco', 395, CURRENT_TIMESTAMP, 3),
    (24, 24, 'Taco Ranchero', 395, CURRENT_TIMESTAMP, 3),
    (25, 25, 'Quesadilla Ranchera', 395, CURRENT_TIMESTAMP, 3),
    (26, 26, 'Taco Loco', 395, CURRENT_TIMESTAMP, 3),
    (27, 27, 'Taco Campechano', 395, CURRENT_TIMESTAMP, 3),
    (28, 28, 'Veggie Taco', 395, CURRENT_TIMESTAMP, 3),
    (29, 29, 'Ground Beef Taco', 300, CURRENT_TIMESTAMP, 3),
    (30, 30, 'Al Pastor Taco', 300, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_3"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_4"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (31, 31, 'Carnitas Taco', 300, CURRENT_TIMESTAMP, 3),
    (32, 32, 'Suadero Taco', 300, CURRENT_TIMESTAMP, 3),
    (33, 33, 'Chorizo Taco', 300, CURRENT_TIMESTAMP, 3),
    (34, 34, 'Shrimp Tostada', 425, CURRENT_TIMESTAMP, 3),
    (35, 35, 'Shrimp Tacos', 1400, CURRENT_TIMESTAMP, 3),
    (36, 36, 'Birria Tacos', 1400, CURRENT_TIMESTAMP, 3),
    (37, 37, 'Nacho Supreme', 1400, CURRENT_TIMESTAMP, 3),
    (38, 38, 'Crunch Wrap', 1400, CURRENT_TIMESTAMP, 3),
    (39, 39, 'Crunch Birria', 1100, CURRENT_TIMESTAMP, 3),
    (40, 40, 'Birria Taco Dinner', 1600, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_4"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_5"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (41, 41, 'Quesabirria Dinner', 1800, CURRENT_TIMESTAMP, 3),
    (42, 42, 'Chicken Tostada', 400, CURRENT_TIMESTAMP, 3),
    (43, 43, 'Asada Fries ', 1350, CURRENT_TIMESTAMP, 3),
    (44, 44, 'Chicken Enchiladas', 1400, CURRENT_TIMESTAMP, 3),
    (45, 45, 'Combo Dinner', 1400, CURRENT_TIMESTAMP, 3),
    (46, 46, 'Tamales Dinner', 1400, CURRENT_TIMESTAMP, 3),
    (47, 47, 'Taco Dinner', 1400, CURRENT_TIMESTAMP, 3),
    (48, 48, 'Chips & Guacamole', 550, CURRENT_TIMESTAMP, 3),
    (49, 49, 'Chips & Queso', 500, CURRENT_TIMESTAMP, 3),
    (50, 50, 'Choriqueso & Chips', 1000, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_5"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_6"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (51, 51, '8 oz Chips & Guacamole', 875, CURRENT_TIMESTAMP, 3),
    (52, 52, '8 oz Chips & Queso', 800, CURRENT_TIMESTAMP, 3),
    (53, 53, '12 oz Chips & Guacamole', 1000, CURRENT_TIMESTAMP, 3),
    (54, 54, '12 oz Chips & Queso', 950, CURRENT_TIMESTAMP, 3),
    (55, 55, 'Chips & Salsa', 350, CURRENT_TIMESTAMP, 3),
    (56, 56, 'Side Rice', 375, CURRENT_TIMESTAMP, 3),
    (57, 57, 'Side Beans', 375, CURRENT_TIMESTAMP, 3),
    (58, 58, 'Tres Leches Cake', 550, CURRENT_TIMESTAMP, 3),
    (59, 59, 'Mini Chocolate Cake', 525, CURRENT_TIMESTAMP, 3),
    (60, 60, 'Cheese Cake', 550, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_6"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_7"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (61, 61, 'Tiramisu Cake', 475, CURRENT_TIMESTAMP, 3),
    (62, 62, 'Carrot Cake', 475, CURRENT_TIMESTAMP, 3),
    (63, 63, 'Churros (Soft)', 250, CURRENT_TIMESTAMP, 3),
    (64, 64, 'Rice Pudding', 400, CURRENT_TIMESTAMP, 3),
    (65, 65, 'Street Corn', 475, CURRENT_TIMESTAMP, 3),
    (66, 66, 'Spicy Street Corn', 550, CURRENT_TIMESTAMP, 3),
    (67, 67, 'Mangonada', 575, CURRENT_TIMESTAMP, 3),
    (68, 68, 'Chicken Tamale', 250, CURRENT_TIMESTAMP, 3),
    (69, 69, 'Wings and Fries', 1000, CURRENT_TIMESTAMP, 3),
    (70, 70, 'Can Drink', 100, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_7"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "transition"."insert_items_batch_8"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  INSERT INTO rework.items (item_id, base_item_id, name, price, created_at, status_id)
  VALUES
    (71, 71, 'Bottle Soda', 200, CURRENT_TIMESTAMP, 3),
    (72, 72, 'Mexican Coca Cola', 300, CURRENT_TIMESTAMP, 3),
    (73, 73, 'Jarritos', 300, CURRENT_TIMESTAMP, 3),
    (74, 74, 'Pork Tamale ', 250, CURRENT_TIMESTAMP, 3),
    (75, 75, 'Small Horchata', 375, CURRENT_TIMESTAMP, 3),
    (76, 76, 'Large Horchata', 550, CURRENT_TIMESTAMP, 3),
    (77, 77, 'Chicken Fajitas', 1500, CURRENT_TIMESTAMP, 3);
END;
$$;


ALTER FUNCTION "transition"."insert_items_batch_8"() OWNER TO "postgres";


CREATE FOREIGN DATA WRAPPER "userspace_128_d_fdw" HANDLER "extensions"."s3_vectors_fdw_handler" VALIDATOR "extensions"."s3_vectors_fdw_validator";




CREATE SERVER "userspace_128_d_fdw_server" FOREIGN DATA WRAPPER "userspace_128_d_fdw" OPTIONS (
    "aws_region" 'us-east-1',
    "endpoint_url" 'https://dhnpoxorllfdobwftkyb.storage.supabase.co/storage/v1/vector',
    "vault_access_key_id" 'cc4a1943-1d9f-4211-8c0a-6677ca3917bc',
    "vault_secret_access_key" 'c8f60f23-dcb7-4b04-99d8-6804b2ff9f8d'
);


ALTER SERVER "userspace_128_d_fdw_server" OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "acquisition"."franchise_eligibility_queries" (
    "id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "franchise_name" "text",
    "eligibility" smallint,
    "metadata" "jsonb",
    "place_id" "text",
    "status" "text" DEFAULT 'researched'::"text" NOT NULL,
    "meeting_at" timestamp with time zone,
    "drive_seconds" integer,
    CONSTRAINT "franchise_eligibility_queries_status_check" CHECK (("status" = ANY (ARRAY['researched'::"text", 'reached_out'::"text", 'meeting_scheduled'::"text", 'declined'::"text"])))
);


ALTER TABLE "acquisition"."franchise_eligibility_queries" OWNER TO "postgres";


ALTER TABLE "acquisition"."franchise_eligibility_queries" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "acquisition"."franchise_eligibility_queries_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "pgboss"."bam" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "version" integer NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "queue" "text",
    "table_name" "text" NOT NULL,
    "command" "text" NOT NULL,
    "error" "text",
    "created_on" timestamp with time zone DEFAULT "now"() NOT NULL,
    "started_on" timestamp with time zone,
    "completed_on" timestamp with time zone
);


ALTER TABLE "pgboss"."bam" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "pgboss"."job" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "priority" integer DEFAULT 0 NOT NULL,
    "data" "jsonb",
    "state" "pgboss"."job_state" DEFAULT 'created'::"pgboss"."job_state" NOT NULL,
    "retry_limit" integer DEFAULT 2 NOT NULL,
    "retry_count" integer DEFAULT 0 NOT NULL,
    "retry_delay" integer DEFAULT 0 NOT NULL,
    "retry_backoff" boolean DEFAULT false NOT NULL,
    "retry_delay_max" integer,
    "expire_seconds" integer DEFAULT 900 NOT NULL,
    "deletion_seconds" integer DEFAULT 604800 NOT NULL,
    "singleton_key" "text",
    "singleton_on" timestamp without time zone,
    "group_id" "text",
    "group_tier" "text",
    "start_after" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_on" timestamp with time zone DEFAULT "now"() NOT NULL,
    "started_on" timestamp with time zone,
    "completed_on" timestamp with time zone,
    "keep_until" timestamp with time zone DEFAULT ("now"() + '336:00:00'::interval) NOT NULL,
    "output" "jsonb",
    "dead_letter" "text",
    "policy" "text",
    "heartbeat_on" timestamp with time zone,
    "heartbeat_seconds" integer
)
PARTITION BY LIST ("name");


ALTER TABLE "pgboss"."job" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "pgboss"."job_common" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "priority" integer DEFAULT 0 NOT NULL,
    "data" "jsonb",
    "state" "pgboss"."job_state" DEFAULT 'created'::"pgboss"."job_state" NOT NULL,
    "retry_limit" integer DEFAULT 2 NOT NULL,
    "retry_count" integer DEFAULT 0 NOT NULL,
    "retry_delay" integer DEFAULT 0 NOT NULL,
    "retry_backoff" boolean DEFAULT false NOT NULL,
    "retry_delay_max" integer,
    "expire_seconds" integer DEFAULT 900 NOT NULL,
    "deletion_seconds" integer DEFAULT 604800 NOT NULL,
    "singleton_key" "text",
    "singleton_on" timestamp without time zone,
    "group_id" "text",
    "group_tier" "text",
    "start_after" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_on" timestamp with time zone DEFAULT "now"() NOT NULL,
    "started_on" timestamp with time zone,
    "completed_on" timestamp with time zone,
    "keep_until" timestamp with time zone DEFAULT ("now"() + '336:00:00'::interval) NOT NULL,
    "output" "jsonb",
    "dead_letter" "text",
    "policy" "text",
    "heartbeat_on" timestamp with time zone,
    "heartbeat_seconds" integer,
    CONSTRAINT "job_key_strict_fifo_singleton_key_check" CHECK ((NOT (("policy" = 'key_strict_fifo'::"text") AND ("singleton_key" IS NULL))))
);


ALTER TABLE "pgboss"."job_common" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "pgboss"."queue" (
    "name" "text" NOT NULL,
    "policy" "text" NOT NULL,
    "retry_limit" integer NOT NULL,
    "retry_delay" integer NOT NULL,
    "retry_backoff" boolean NOT NULL,
    "retry_delay_max" integer,
    "expire_seconds" integer NOT NULL,
    "retention_seconds" integer NOT NULL,
    "deletion_seconds" integer NOT NULL,
    "dead_letter" "text",
    "partition" boolean NOT NULL,
    "table_name" "text" NOT NULL,
    "deferred_count" integer DEFAULT 0 NOT NULL,
    "queued_count" integer DEFAULT 0 NOT NULL,
    "warning_queued" integer DEFAULT 0 NOT NULL,
    "active_count" integer DEFAULT 0 NOT NULL,
    "total_count" integer DEFAULT 0 NOT NULL,
    "singletons_active" "text"[],
    "monitor_on" timestamp with time zone,
    "maintain_on" timestamp with time zone,
    "created_on" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_on" timestamp with time zone DEFAULT "now"() NOT NULL,
    "heartbeat_seconds" integer,
    CONSTRAINT "queue_check" CHECK (("dead_letter" IS DISTINCT FROM "name"))
);


ALTER TABLE "pgboss"."queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "pgboss"."schedule" (
    "name" "text" NOT NULL,
    "key" "text" DEFAULT ''::"text" NOT NULL,
    "cron" "text" NOT NULL,
    "timezone" "text",
    "data" "jsonb",
    "options" "jsonb",
    "created_on" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_on" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "pgboss"."schedule" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "pgboss"."subscription" (
    "event" "text" NOT NULL,
    "name" "text" NOT NULL,
    "created_on" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_on" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "pgboss"."subscription" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "pgboss"."version" (
    "version" integer NOT NULL,
    "cron_on" timestamp with time zone,
    "bam_on" timestamp with time zone
);


ALTER TABLE "pgboss"."version" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "pgboss"."warning" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "type" "text" NOT NULL,
    "message" "text" NOT NULL,
    "data" "jsonb",
    "created_on" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "pgboss"."warning" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_alerts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "franchise_id" integer,
    "location_id" integer,
    "skill_id" "text" NOT NULL,
    "channel" "text" NOT NULL,
    "severity" "text" NOT NULL,
    "alert_page" "jsonb" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "skill_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "user_id" "uuid",
    CONSTRAINT "agent_alerts_channel_check" CHECK (("channel" = ANY (ARRAY['tech'::"text", 'pos'::"text", 'both'::"text", 'dev_portal'::"text"]))),
    CONSTRAINT "agent_alerts_severity_check" CHECK (("severity" = ANY (ARRAY['info'::"text", 'warning'::"text", 'critical'::"text"]))),
    CONSTRAINT "agent_alerts_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'seen'::"text", 'responded'::"text", 'expired'::"text", 'dismissed'::"text"])))
);


ALTER TABLE "public"."agent_alerts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."agent_skill_config" (
    "franchise_id" integer NOT NULL,
    "skill_id" "text" NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."agent_skill_config" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."api_keys" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "franchise_id" bigint NOT NULL,
    "key_value" "text" NOT NULL,
    "allowed_domains" "text"[],
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."api_keys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."base_items" (
    "base_item_id" integer NOT NULL,
    "franchise_id" bigint NOT NULL,
    "name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone,
    "status_id" bigint,
    "category_id" bigint,
    "per_person" boolean,
    "image_path" "text",
    "description" "text"
);


ALTER TABLE "public"."base_items" OWNER TO "postgres";


ALTER TABLE "public"."base_items" ALTER COLUMN "base_item_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."base_items_base_item_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."categories" (
    "category_id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "name" "text",
    "is_catering" boolean
);


ALTER TABLE "public"."categories" OWNER TO "postgres";


ALTER TABLE "public"."categories" ALTER COLUMN "category_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."categories_category_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."charge_statuses" (
    "id" smallint NOT NULL,
    "name" "text"
);


ALTER TABLE "public"."charge_statuses" OWNER TO "postgres";


COMMENT ON TABLE "public"."charge_statuses" IS 'a lookup table for different statuses of charges.';



ALTER TABLE "public"."charge_statuses" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."charge_statuses_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."charges" (
    "id" bigint NOT NULL,
    "total" integer NOT NULL,
    "subtotal" integer NOT NULL,
    "tax" integer,
    "discount" integer,
    "service_fee" integer,
    "tip" integer,
    "charge_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "order_id" integer NOT NULL,
    "payment_method" "text",
    "refund_amount" integer,
    "refunded_at" timestamp with time zone,
    "refund_id" "text",
    "charge_status" smallint,
    "drawer_session_id" bigint,
    "version_code" integer DEFAULT 1 NOT NULL,
    "stripe_customer_id" "text",
    "stripe_payment_method_id" "text",
    "setup_intent_id" "text",
    CONSTRAINT "charges_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['cash'::"text", 'card'::"text"]))),
    CONSTRAINT "charges_refund_amount_check" CHECK (("refund_amount" >= 0))
);


ALTER TABLE "public"."charges" OWNER TO "postgres";


COMMENT ON COLUMN "public"."charges"."refund_amount" IS 'Amount refunded in cents (null = no refund, partial or full)';



COMMENT ON COLUMN "public"."charges"."refunded_at" IS 'Timestamp when refund was processed in Stripe';



COMMENT ON COLUMN "public"."charges"."refund_id" IS 'Stripe refund ID (re_XXXXX) for tracking';



COMMENT ON COLUMN "public"."charges"."stripe_payment_method_id" IS 'used for logging stripe payments mostly for setup intents';



COMMENT ON COLUMN "public"."charges"."setup_intent_id" IS 'only used for pending charges';



ALTER TABLE "public"."charges" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."charges_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."component_containers" (
    "component_id" integer NOT NULL,
    "container_id" bigint NOT NULL,
    "servings_per_container" numeric(10,2) NOT NULL,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "public"."component_containers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."component_ingredients" (
    "component_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_serving" numeric(10,2) NOT NULL
);


ALTER TABLE "public"."component_ingredients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."component_preparation" (
    "component_preparation_event_id" bigint NOT NULL,
    "location_id" integer,
    "component_id" integer,
    "prepared_at" timestamp with time zone,
    "amount_prepared" double precision,
    "unit" "text",
    "source" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."component_preparation" OWNER TO "postgres";


ALTER TABLE "public"."component_preparation" ALTER COLUMN "component_preparation_event_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."component_preparation_component_preparation_event_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."component_quantity_behaviors" (
    "id" integer NOT NULL,
    "headcount_threshold" integer DEFAULT 0 NOT NULL,
    "starting_amount" numeric DEFAULT 0 NOT NULL,
    "step_size" numeric NOT NULL,
    "step_interval" numeric DEFAULT 1 NOT NULL,
    "maximum" numeric
);


ALTER TABLE "public"."component_quantity_behaviors" OWNER TO "postgres";


ALTER TABLE "public"."component_quantity_behaviors" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."component_quantity_behaviors_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."component_types" (
    "id" integer NOT NULL,
    "type_name" character varying(50) NOT NULL
);


ALTER TABLE "public"."component_types" OWNER TO "postgres";


ALTER TABLE "public"."component_types" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."component_types_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."components" (
    "id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "component_type_id" integer NOT NULL,
    "serving_weight" numeric,
    "in_container" boolean,
    "prep_ahead" boolean DEFAULT true NOT NULL,
    "component_foodspace_vector" "jsonb",
    "display_unit" "text",
    "measurement_type" "text",
    "description" "text"
);


ALTER TABLE "public"."components" OWNER TO "postgres";


COMMENT ON COLUMN "public"."components"."serving_weight" IS 'Display-only. Not used in any deduction or prediction calculations.';



ALTER TABLE "public"."components" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."components_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."container_types" (
    "id" integer NOT NULL,
    "type_name" character varying
);


ALTER TABLE "public"."container_types" OWNER TO "postgres";


ALTER TABLE "public"."container_types" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."container_types_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."containers" (
    "id" bigint NOT NULL,
    "location_id" integer,
    "name" character varying,
    "notes" "text",
    "weight_grams" bigint,
    "container_type_id" integer NOT NULL
);


ALTER TABLE "public"."containers" OWNER TO "postgres";


ALTER TABLE "public"."containers" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."containers_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."customer_behavior_traits" (
    "franchise_id" integer NOT NULL,
    "customer_id" integer NOT NULL,
    "order_count" integer DEFAULT 0 NOT NULL,
    "last_order_at" timestamp with time zone,
    "avg_order_value_cents" numeric(12,4) DEFAULT 0 NOT NULL,
    "order_hour_histogram" integer[] DEFAULT "array_fill"(0, ARRAY[168]) NOT NULL,
    "total_observations" integer DEFAULT 0 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."customer_behavior_traits" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."customers" (
    "customer_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text",
    "email" "text",
    "phone_number" bigint NOT NULL,
    "allow_marketing" boolean DEFAULT false
);


ALTER TABLE "public"."customers" OWNER TO "postgres";


COMMENT ON COLUMN "public"."customers"."allow_marketing" IS 'Whether they should be included in SMS marketing efforts.';



ALTER TABLE "public"."customers" ALTER COLUMN "customer_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."customers_customer_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."dashboard_layouts" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone NOT NULL,
    "updated_at" timestamp with time zone NOT NULL,
    "layout_config" "jsonb" NOT NULL
);


ALTER TABLE "public"."dashboard_layouts" OWNER TO "postgres";


ALTER TABLE "public"."dashboard_layouts" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."dashboard_layouts_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."dashboard_widgets" (
    "id" integer NOT NULL,
    "created_at" timestamp with time zone NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "width" integer NOT NULL,
    "height" integer NOT NULL,
    "component_key" "text" NOT NULL,
    "default_config" "jsonb" NOT NULL
);


ALTER TABLE "public"."dashboard_widgets" OWNER TO "postgres";


ALTER TABLE "public"."dashboard_widgets" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."dashboard_widgets_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."device_activation_requests" (
    "request_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "activation_code" "text" NOT NULL,
    "android_id" "text" NOT NULL,
    "app_source" "text" NOT NULL,
    "device_secret_hash" "text" NOT NULL,
    "device_name" "text",
    "status" "text" NOT NULL,
    "location_id" bigint,
    "device_id" bigint,
    "approved_by_user_id" "uuid",
    "expires_at" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "device_activation_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text", 'claimed'::"text"])))
);


ALTER TABLE "public"."device_activation_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."device_errors" (
    "id" bigint NOT NULL,
    "device_id" bigint NOT NULL,
    "location_id" bigint,
    "app_source" "public"."app_source" NOT NULL,
    "app_version" "text" NOT NULL,
    "error_message" "text" NOT NULL,
    "payload" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "critical" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."device_errors" OWNER TO "postgres";


ALTER TABLE "public"."device_errors" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."device_errors_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."device_health" (
    "id" bigint NOT NULL,
    "device_id" bigint NOT NULL,
    "location_id" bigint,
    "status" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "failure_reason" "text"
);


ALTER TABLE "public"."device_health" OWNER TO "postgres";


ALTER TABLE "public"."device_health" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."device_health_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."device_locations" (
    "device_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."device_locations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."device_settings" (
    "device_id" integer NOT NULL,
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."device_settings" OWNER TO "postgres";


COMMENT ON TABLE "public"."device_settings" IS 'Sparse JSONB diffs keyed by platform (kitchen_display, pos, kiosk); merged at read time via deviceSettingsSchemas.';



CREATE TABLE IF NOT EXISTS "public"."device_types" (
    "device_type_id" bigint NOT NULL,
    "device_type_name" "text" NOT NULL
);


ALTER TABLE "public"."device_types" OWNER TO "postgres";


ALTER TABLE "public"."device_types" ALTER COLUMN "device_type_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."device_types_device_type_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."devices" (
    "device_id" bigint NOT NULL,
    "device_type" bigint NOT NULL,
    "location_id" bigint NOT NULL,
    "device_name" "text",
    "active" boolean NOT NULL,
    "android_id" "text",
    "last_seen" timestamp with time zone,
    "auth_secret_hash" "text",
    "auth_user_id" "uuid",
    "app_source" "text",
    "uuid" "uuid" DEFAULT "gen_random_uuid"() NOT NULL
);


ALTER TABLE "public"."devices" OWNER TO "postgres";


ALTER TABLE "public"."devices" ALTER COLUMN "device_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."devices_device_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."diagnostic_commands" (
    "command_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "diagnostic_run_id" "uuid" NOT NULL,
    "device_id" bigint NOT NULL,
    "command_type" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "result" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "started_at" timestamp with time zone,
    "completed_at" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "diagnostic_commands_command_type_check" CHECK (("command_type" = ANY (ARRAY['send_test_order'::"text", 'test_print_order'::"text", 'test_reader_connectivity'::"text", 'open_cash_drawer'::"text"]))),
    CONSTRAINT "diagnostic_commands_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'in_progress'::"text", 'completed'::"text", 'failed'::"text", 'timed_out'::"text"])))
);


ALTER TABLE "public"."diagnostic_commands" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."diagnostic_orders" (
    "order_id" bigint NOT NULL,
    "diagnostic_run_id" "uuid" NOT NULL,
    "diagnostic_command_id" "uuid" NOT NULL,
    "device_id" bigint NOT NULL,
    "order_tag" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."diagnostic_orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."diagnostic_runs" (
    "run_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "device_id" bigint NOT NULL,
    "location_id" bigint,
    "franchise_id" bigint,
    "initiated_by_user_id" "uuid",
    "run_type" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "overall_outcome" "text" DEFAULT 'pending'::"text" NOT NULL,
    "requested_commands" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "report" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "diagnostic_runs_overall_outcome_check" CHECK (("overall_outcome" = ANY (ARRAY['pending'::"text", 'running'::"text", 'pass'::"text", 'fail'::"text", 'timeout'::"text"]))),
    CONSTRAINT "diagnostic_runs_run_type_check" CHECK (("run_type" = ANY (ARRAY['guided_full'::"text", 'single'::"text"]))),
    CONSTRAINT "diagnostic_runs_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'running'::"text", 'completed'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."diagnostic_runs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."drawer_sessions" (
    "id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "opened_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "closed_at" timestamp with time zone,
    "starting_cash_amount" integer NOT NULL,
    "expected_cash_amount" integer,
    "actual_cash_amount" integer,
    "variance_amount" integer,
    "status" "text" DEFAULT 'open'::"text" NOT NULL,
    CONSTRAINT "drawer_sessions_starting_cash_amount_check" CHECK (("starting_cash_amount" >= 0)),
    CONSTRAINT "drawer_sessions_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'closed'::"text"])))
);


ALTER TABLE "public"."drawer_sessions" OWNER TO "postgres";


ALTER TABLE "public"."drawer_sessions" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."drawer_sessions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."drawer_transactions" (
    "id" bigint NOT NULL,
    "session_id" bigint NOT NULL,
    "amount" bigint NOT NULL,
    "type" "text" NOT NULL,
    "note" "text",
    "created_at" timestamp with time zone
);


ALTER TABLE "public"."drawer_transactions" OWNER TO "postgres";


COMMENT ON TABLE "public"."drawer_transactions" IS 'for what goes in and out of each drawer';



ALTER TABLE "public"."drawer_transactions" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."drawer_transactions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."employee_timeclock" (
    "id" bigint NOT NULL,
    "employee_id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "action" "text" NOT NULL,
    "timestamp" timestamp with time zone NOT NULL,
    "is_planned" boolean NOT NULL
);


ALTER TABLE "public"."employee_timeclock" OWNER TO "postgres";


COMMENT ON TABLE "public"."employee_timeclock" IS 'logs when employees log in or log out via pos terminal';



ALTER TABLE "public"."employee_timeclock" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."employee_timeclock_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."employees" (
    "employee_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "phone_number" bigint NOT NULL,
    "pin" smallint NOT NULL,
    "display_name" "text" NOT NULL,
    "franchise_id" smallint NOT NULL,
    "email" "text" NOT NULL,
    "config" "jsonb",
    "user_id" "uuid",
    "pay_rate" bigint
);


ALTER TABLE "public"."employees" OWNER TO "postgres";


COMMENT ON COLUMN "public"."employees"."config" IS 'config choices for which locations the employee works at (fk to locations table), primary franchise, or other important data';



ALTER TABLE "public"."employees" ALTER COLUMN "employee_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."employees_employee_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."events" (
    "id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "severity" "text" NOT NULL,
    "event_name" "text" NOT NULL,
    "source" "text" NOT NULL,
    "device_id" bigint,
    "session_id" "text",
    "franchise_id" bigint,
    "location_id" bigint,
    "user_id" "uuid",
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "stack_trace" "text",
    "request_id" "uuid",
    "anonymous_id" "text",
    "customer_id" bigint,
    "service" "text",
    "order_id" bigint,
    CONSTRAINT "events_severity_check" CHECK (("severity" = ANY (ARRAY['debug'::"text", 'info'::"text", 'warn'::"text", 'error'::"text"])))
);


ALTER TABLE "public"."events" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."events_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."events_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."events_id_seq" OWNED BY "public"."events"."id";



CREATE TABLE IF NOT EXISTS "public"."fndds_ingredients" (
    "id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "food_code" bigint,
    "main_food_description" "text",
    "wweia_category_number" integer,
    "wweia_category_description" "text",
    "seq_num" integer,
    "ingredient_code" bigint,
    "ingredient_description" "text",
    "ingredient_weight" double precision,
    "retention_code" "text",
    "moisture_change" double precision,
    "dataset_label" "text",
    "source_url" "text"
);


ALTER TABLE "public"."fndds_ingredients" OWNER TO "postgres";


ALTER TABLE "public"."fndds_ingredients" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."fndds_ingredients_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."franchise_branding" (
    "design_id" integer NOT NULL,
    "franchise_id" bigint NOT NULL,
    "primary" "text" DEFAULT '#9943E9'::"text",
    "accent" "text" DEFAULT '#6636BF'::"text",
    "backgroundBase" "text" DEFAULT '#EBEBEB'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "logo_url" "text",
    "fontFamily" "text" DEFAULT 'Inter'::"text"
);


ALTER TABLE "public"."franchise_branding" OWNER TO "postgres";


COMMENT ON TABLE "public"."franchise_branding" IS 'Franchise-specific brand colors and styling for POS/Kiosk devices';



COMMENT ON COLUMN "public"."franchise_branding"."primary" IS 'Primary brand color for POS/Kiosk UI (hex format)';



COMMENT ON COLUMN "public"."franchise_branding"."accent" IS 'Accent/secondary brand color (hex format)';



COMMENT ON COLUMN "public"."franchise_branding"."backgroundBase" IS 'Background color for device UI (hex format)';



COMMENT ON COLUMN "public"."franchise_branding"."logo_url" IS 'Url to the bucket in which the logo of the franchise is stored';



ALTER TABLE "public"."franchise_branding" ALTER COLUMN "design_id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."franchise_designs_design_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."franchise_feature_config" (
    "id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "feature" "text" NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."franchise_feature_config" OWNER TO "postgres";


ALTER TABLE "public"."franchise_feature_config" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."franchise_feature_config_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."franchise_info" (
    "franchise_id" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "twilio_phone_number" "text",
    "twilio_sid" "text",
    "phone_renewal_date" "date",
    "next_payment_date" "date",
    "subscription_status" "text" DEFAULT 'active'::"text",
    "timezone" "text" DEFAULT 'America/New_York'::"text",
    "notes" "text",
    CONSTRAINT "franchise_info_subscription_status_check" CHECK (("subscription_status" = ANY (ARRAY['active'::"text", 'past_due'::"text", 'canceled'::"text", 'trial'::"text"])))
);


ALTER TABLE "public"."franchise_info" OWNER TO "postgres";


COMMENT ON TABLE "public"."franchise_info" IS 'Extended franchise data: Twilio, billing, and operational settings';



CREATE TABLE IF NOT EXISTS "public"."franchise_marketing" (
    "franchise_id" integer NOT NULL,
    "personal_marketer" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."franchise_marketing" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."franchise_requests" (
    "id" integer NOT NULL,
    "email" character varying(255) NOT NULL,
    "franchise_name" character varying(255) NOT NULL,
    "products" "text" NOT NULL,
    "referral_source" character varying(100),
    "location" character varying(255) NOT NULL,
    "status" character varying(50) DEFAULT 'pending'::character varying,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "notes" "text",
    CONSTRAINT "franchise_requests_status_check" CHECK ((("status")::"text" = ANY (ARRAY[('pending'::character varying)::"text", ('approved'::character varying)::"text", ('rejected'::character varying)::"text"])))
);


ALTER TABLE "public"."franchise_requests" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."franchise_requests_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."franchise_requests_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."franchise_requests_id_seq" OWNED BY "public"."franchise_requests"."id";



CREATE TABLE IF NOT EXISTS "public"."franchises" (
    "franchise_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "manager_id" "uuid",
    "primary_color" "text" DEFAULT '#6636BF'::"text",
    "accent_color" "text" DEFAULT '#9943E9'::"text",
    "background_color" "text" DEFAULT '#FFFFFF'::"text",
    "text_color" "text" DEFAULT '#1F2937'::"text",
    "design_id" integer,
    "site_url" "text"
);


ALTER TABLE "public"."franchises" OWNER TO "postgres";


COMMENT ON COLUMN "public"."franchises"."primary_color" IS 'Primary brand color for POS/Kiosk UI (hex format)';



COMMENT ON COLUMN "public"."franchises"."accent_color" IS 'Accent/secondary brand color (hex format)';



COMMENT ON COLUMN "public"."franchises"."background_color" IS 'Background color for device UI (hex format)';



COMMENT ON COLUMN "public"."franchises"."text_color" IS 'Primary text color (hex format)';



COMMENT ON COLUMN "public"."franchises"."design_id" IS 'Reference to franchise-specific design/branding';



ALTER TABLE "public"."franchises" ALTER COLUMN "franchise_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."franchises_franchise_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."gpu_corrections" (
    "id" bigint NOT NULL,
    "unit_kind" "text" NOT NULL,
    "unit_id" bigint NOT NULL,
    "unit_name" "text" NOT NULL,
    "prior_grams_per_unit" double precision NOT NULL,
    "implied_grams_per_unit" double precision NOT NULL,
    "applied_grams_per_unit" double precision NOT NULL,
    "num_units" numeric NOT NULL,
    "delta_grams" numeric NOT NULL,
    "restock_transaction_id" bigint NOT NULL,
    "correction_transaction_id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "gpu_corrections_unit_kind_check" CHECK (("unit_kind" = ANY (ARRAY['ingredient'::"text", 'component'::"text"])))
);


ALTER TABLE "public"."gpu_corrections" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."gpu_corrections_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."gpu_corrections_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."gpu_corrections_id_seq" OWNED BY "public"."gpu_corrections"."id";



CREATE TABLE IF NOT EXISTS "public"."health" (
    "device_id" bigint NOT NULL,
    "platform" "text" NOT NULL,
    "status" "text" NOT NULL,
    "last_heartbeat_at" timestamp with time zone,
    "checks" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "franchise_id" bigint,
    "location_id" bigint,
    "check_overrides" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "health_platform_check" CHECK (("platform" = ANY (ARRAY['pos'::"text", 'kiosk'::"text", 'kitchen_display'::"text"]))),
    CONSTRAINT "health_status_check" CHECK (("status" = ANY (ARRAY['healthy'::"text", 'degraded'::"text", 'unhealthy'::"text", 'offline'::"text"])))
);


ALTER TABLE "public"."health" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ingredient_categories" (
    "category_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "is_edible" boolean NOT NULL
);


ALTER TABLE "public"."ingredient_categories" OWNER TO "postgres";


ALTER TABLE "public"."ingredient_categories" ALTER COLUMN "category_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."ingredient_categories_category_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."ingredients" (
    "id" integer NOT NULL,
    "franchise_id" bigint NOT NULL,
    "zorgo_ingredient_id" integer NOT NULL,
    "is_processed" boolean NOT NULL
);


ALTER TABLE "public"."ingredients" OWNER TO "postgres";


ALTER TABLE "public"."ingredients" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."ingredients_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."integration_connections" (
    "id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "provider" "text" NOT NULL,
    "external_merchant_id" "text",
    "access_token" "text",
    "refresh_token" "text",
    "token_expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "integration_connections_provider_check" CHECK (("provider" = 'square'::"text"))
);


ALTER TABLE "public"."integration_connections" OWNER TO "postgres";


ALTER TABLE "public"."integration_connections" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."integration_connections_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."integration_orders" (
    "id" integer NOT NULL,
    "order_id" bigint NOT NULL,
    "provider" "text" NOT NULL,
    "external_order_id" "text" NOT NULL,
    "external_version" integer,
    "sync_status" "text" DEFAULT 'synced'::"text" NOT NULL,
    "synced_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "integration_orders_provider_check" CHECK (("provider" = 'square'::"text")),
    CONSTRAINT "integration_orders_sync_status_check" CHECK (("sync_status" = ANY (ARRAY['synced'::"text", 'canceled'::"text"])))
);


ALTER TABLE "public"."integration_orders" OWNER TO "postgres";


ALTER TABLE "public"."integration_orders" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."integration_orders_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."interactions" (
    "event_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "timestamp" timestamp with time zone NOT NULL,
    "event_name" character varying(255) NOT NULL,
    "project_id" character varying(100) NOT NULL,
    "device_id" character varying(255),
    "anonymous_id" character varying(255),
    "session_id" character varying(255) NOT NULL,
    "customer_id" character varying(255),
    "properties" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "franchise_id" "text",
    "location_id" "text"
);


ALTER TABLE "public"."interactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inventory_observations" (
    "inventory_observation_id" bigint NOT NULL,
    "location_id" bigint,
    "ingredient_id" bigint,
    "observed_at" timestamp with time zone,
    "quantity_on_hand" double precision,
    "unit" "text",
    "confidence" "text",
    "source" "text",
    "created_at" timestamp with time zone
);


ALTER TABLE "public"."inventory_observations" OWNER TO "postgres";


ALTER TABLE "public"."inventory_observations" ALTER COLUMN "inventory_observation_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."inventory_observations_inventory_observation_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."inventory_transactions" (
    "id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "franchise_id" bigint NOT NULL,
    "reference_type" "text" NOT NULL,
    "reference_id" integer NOT NULL,
    "reference_name" "text" NOT NULL,
    "transaction_type" "text" NOT NULL,
    "quantity_change" numeric NOT NULL,
    "current_stock" numeric NOT NULL,
    "display_unit" "text",
    "order_id" integer,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "component_id" integer,
    "component_name" "text",
    "confidence_score" real,
    "quantity_units" numeric,
    CONSTRAINT "inventory_transactions_reference_type_check" CHECK (("reference_type" = ANY (ARRAY['ingredient'::"text", 'component'::"text", 'misc'::"text"]))),
    CONSTRAINT "inventory_transactions_transaction_type_check" CHECK (("transaction_type" = ANY (ARRAY['order_deduction'::"text", 'supplier_delivery'::"text", 'manual_restock'::"text", 'manual_correction'::"text", 'waste'::"text", 'batch_prep'::"text"])))
);


ALTER TABLE "public"."inventory_transactions" OWNER TO "postgres";


ALTER TABLE "public"."inventory_transactions" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."inventory_transactions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."item_components" (
    "item_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "servings_per_item" numeric(10,2) NOT NULL,
    "id" integer NOT NULL,
    "behavior_id" integer
);


ALTER TABLE "public"."item_components" OWNER TO "postgres";


ALTER TABLE "public"."item_components" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."item_components_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."item_rules" (
    "rule_id" integer NOT NULL,
    "category_id" bigint,
    "item_id" integer,
    "group_name" "text" NOT NULL,
    "min_selection" smallint NOT NULL,
    "max_selection" smallint,
    "included_quantity" smallint NOT NULL,
    "base_item_id" integer
);


ALTER TABLE "public"."item_rules" OWNER TO "postgres";


ALTER TABLE "public"."item_rules" ALTER COLUMN "rule_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."item_rules_duplicate_rule_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."item_servings_transactions" (
    "id" bigint NOT NULL,
    "item_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "estimated_servings" numeric NOT NULL,
    "previous_servings" numeric,
    "period_count" integer,
    "source" "text" DEFAULT 'algorithmic'::"text" NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."item_servings_transactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."item_servings_transactions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."item_servings_transactions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."item_servings_transactions_id_seq" OWNED BY "public"."item_servings_transactions"."id";



CREATE TABLE IF NOT EXISTS "public"."item_statuses" (
    "status_id" bigint NOT NULL,
    "status" "text" NOT NULL
);


ALTER TABLE "public"."item_statuses" OWNER TO "postgres";


ALTER TABLE "public"."item_statuses" ALTER COLUMN "status_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."item_statuses_status_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."items" (
    "item_id" integer NOT NULL,
    "base_item_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "price" integer,
    "created_at" timestamp with time zone,
    "status_id" bigint,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "item_foodspace_vector" "jsonb",
    "description" "text"
);


ALTER TABLE "public"."items" OWNER TO "postgres";


ALTER TABLE "public"."items" ALTER COLUMN "item_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."items_item_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."leads" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "place_id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "address" "text" DEFAULT ''::"text" NOT NULL,
    "pipeline_stage" "text" DEFAULT 'new'::"text" NOT NULL,
    "assigned_rep" "uuid",
    "run_status" "text",
    "score" integer,
    "metadata" "jsonb",
    "researched_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "lat" double precision,
    "lng" double precision,
    "block_id" "text",
    "franchise_id" integer,
    "batch_id" "uuid" NOT NULL,
    CONSTRAINT "leads_pipeline_stage_check" CHECK (("pipeline_stage" = ANY (ARRAY['new'::"text", 'contacted'::"text", 'demoing'::"text", 'won'::"text", 'lost'::"text"]))),
    CONSTRAINT "leads_run_status_check" CHECK (("run_status" = ANY (ARRAY['queued'::"text", 'processing'::"text", 'completed'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."leads" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."live_component_ingredient_covariance_entries" (
    "component_ingredient_covariance_entry_id" bigint NOT NULL,
    "component_ingredient_covariance_matrix_id" bigint,
    "row_component_id" bigint,
    "column_component_id" bigint,
    "covariance" double precision
);


ALTER TABLE "public"."live_component_ingredient_covariance_entries" OWNER TO "postgres";


ALTER TABLE "public"."live_component_ingredient_covariance_entries" ALTER COLUMN "component_ingredient_covariance_entry_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."live_component_ingredient_cov_component_ingredient_covaria_seq1"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."live_component_ingredient_covariance_matrices" (
    "component_ingredient_covariance_matrix_id" bigint NOT NULL,
    "location_id" bigint,
    "ingredient_id" bigint,
    "observation_count" bigint,
    "last_updated_at" timestamp with time zone
);


ALTER TABLE "public"."live_component_ingredient_covariance_matrices" OWNER TO "postgres";


ALTER TABLE "public"."live_component_ingredient_covariance_matrices" ALTER COLUMN "component_ingredient_covariance_matrix_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."live_component_ingredient_cov_component_ingredient_covarian_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."live_component_ingredients" (
    "component_ingredient_id" bigint NOT NULL,
    "location_id" bigint,
    "component_id" bigint,
    "ingredient_id" bigint,
    "posterior_mean_amount" double precision,
    "posterior_variance" double precision,
    "prior_mean_amount" double precision,
    "prior_variance" double precision,
    "unit" "text",
    "canonical_posterior_mean_amount" double precision,
    "canonical_posterior_variance" double precision,
    "observation_count" bigint,
    "last_updated_at" timestamp with time zone,
    "confidence" "text"
);


ALTER TABLE "public"."live_component_ingredients" OWNER TO "postgres";


ALTER TABLE "public"."live_component_ingredients" ALTER COLUMN "component_ingredient_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."live_component_ingredients_component_ingredient_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."live_item_components" (
    "item_component_id" bigint NOT NULL,
    "location_id" bigint,
    "item_id" bigint,
    "component_id" bigint,
    "posterior_mean_amount" double precision,
    "posterior_variance" double precision,
    "prior_mean_amount" double precision,
    "prior_variance" double precision,
    "unit" "text",
    "canonical_posterior_mean_amount" double precision,
    "canonical_posterior_variance" double precision,
    "observation_count" bigint,
    "last_updated_at" timestamp with time zone,
    "confidence" "text"
);


ALTER TABLE "public"."live_item_components" OWNER TO "postgres";


ALTER TABLE "public"."live_item_components" ALTER COLUMN "item_component_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."live_item_components_item_component_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."location_closures" (
    "id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "location_id" integer,
    "orders_closed" boolean NOT NULL,
    "catering_closed" boolean NOT NULL,
    "date" timestamp with time zone NOT NULL
);


ALTER TABLE "public"."location_closures" OWNER TO "postgres";


ALTER TABLE "public"."location_closures" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."location_closures_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."location_component_units" (
    "id" bigint NOT NULL,
    "location_component_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "grams_per_unit" double precision NOT NULL,
    "is_default" boolean DEFAULT false NOT NULL,
    "source" "text" DEFAULT 'manual'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "location_component_units_grams_per_unit_check" CHECK (("grams_per_unit" > (0)::double precision)),
    CONSTRAINT "location_component_units_source_check" CHECK (("source" = ANY (ARRAY['manual'::"text", 'ai_suggested'::"text"])))
);


ALTER TABLE "public"."location_component_units" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."location_component_units_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."location_component_units_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."location_component_units_id_seq" OWNED BY "public"."location_component_units"."id";



CREATE TABLE IF NOT EXISTS "public"."location_components" (
    "location_component_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "current_quantity_grams" numeric,
    "low_threshold" bigint,
    "preferred_display_unit" "text",
    "grams_per_unit" double precision
);


ALTER TABLE "public"."location_components" OWNER TO "postgres";


COMMENT ON COLUMN "public"."location_components"."preferred_display_unit" IS 'Human label for stock counts (container, batch, pan, etc.)';



COMMENT ON COLUMN "public"."location_components"."grams_per_unit" IS 'Grams in one display unit; null means UI shows raw grams until set';



ALTER TABLE "public"."location_components" ALTER COLUMN "location_component_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."location_components_location_component_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."location_ingredient_units" (
    "id" bigint NOT NULL,
    "location_ingredient_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "grams_per_unit" double precision NOT NULL,
    "is_default" boolean DEFAULT false NOT NULL,
    "source" "text" DEFAULT 'manual'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "canonical_unit" "text",
    "canonical_quantity_per_unit" double precision,
    CONSTRAINT "location_ingredient_units_grams_per_unit_check" CHECK (("grams_per_unit" > (0)::double precision)),
    CONSTRAINT "location_ingredient_units_source_check" CHECK (("source" = ANY (ARRAY['manual'::"text", 'ai_suggested'::"text"])))
);


ALTER TABLE "public"."location_ingredient_units" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."location_ingredient_units_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."location_ingredient_units_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."location_ingredient_units_id_seq" OWNED BY "public"."location_ingredient_units"."id";



CREATE TABLE IF NOT EXISTS "public"."location_ingredients" (
    "location_ingredient_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "current_quantity" numeric NOT NULL,
    "low_threshold" numeric(10,2) NOT NULL,
    "preferred_display_unit" "text",
    "grams_per_unit" numeric
);


ALTER TABLE "public"."location_ingredients" OWNER TO "postgres";


ALTER TABLE "public"."location_ingredients" ALTER COLUMN "location_ingredient_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."location_ingredients_location_ingredient_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."location_integrations" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "provider" "text" NOT NULL,
    "connection_id" integer NOT NULL,
    "external_location_id" "text" NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "location_integrations_provider_check" CHECK (("provider" = 'square'::"text"))
);


ALTER TABLE "public"."location_integrations" OWNER TO "postgres";


ALTER TABLE "public"."location_integrations" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."location_integrations_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."location_tables" (
    "location_id" integer NOT NULL,
    "table_number" integer NOT NULL,
    "label" "text",
    "capacity" integer NOT NULL,
    "shape" "text" NOT NULL,
    "reservable" boolean DEFAULT false NOT NULL,
    "x" numeric NOT NULL,
    "y" numeric NOT NULL,
    "w" numeric NOT NULL,
    "h" numeric NOT NULL,
    CONSTRAINT "location_tables_shape_check" CHECK (("shape" = ANY (ARRAY['rect'::"text", 'round'::"text"])))
);


ALTER TABLE "public"."location_tables" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."locations" (
    "location_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "address" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "franchise_id" bigint,
    "stripe_account_id" "text",
    "user_id" "uuid",
    "stripe_location_id" "text",
    "force_close" boolean,
    "monday_open" time with time zone,
    "monday_close" time with time zone,
    "tuesday_open" time with time zone,
    "tuesday_close" time with time zone,
    "wednesday_open" time with time zone,
    "wednesday_close" time with time zone,
    "thursday_open" time with time zone,
    "thursday_close" time with time zone,
    "friday_open" time with time zone,
    "friday_close" time with time zone,
    "saturday_open" time with time zone,
    "saturday_close" time with time zone,
    "sunday_open" time with time zone,
    "sunday_close" time with time zone,
    "status" "public"."location_status" DEFAULT 'active'::"public"."location_status",
    "lat" double precision,
    "lng" double precision,
    "measurement_system" "text"
);


ALTER TABLE "public"."locations" OWNER TO "postgres";


COMMENT ON COLUMN "public"."locations"."measurement_system" IS 'Canonical inventory unit system chosen during setup: metric or imperial.';



ALTER TABLE "public"."locations" ALTER COLUMN "location_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."locations_location_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."marketing_consent" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "franchise_id" integer NOT NULL,
    "customer_id" integer NOT NULL,
    "channel" "text" NOT NULL,
    "status" "text" NOT NULL,
    "consent_source" "text" NOT NULL,
    "consented_at" timestamp with time zone,
    "revoked_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "marketing_consent_channel_check" CHECK (("channel" = ANY (ARRAY['sms'::"text", 'email'::"text"]))),
    CONSTRAINT "marketing_consent_status_check" CHECK (("status" = ANY (ARRAY['subscribed'::"text", 'unsubscribed'::"text"]))),
    CONSTRAINT "marketing_consent_timestamp_check" CHECK (((("status" = 'subscribed'::"text") AND ("consented_at" IS NOT NULL)) OR (("status" = 'unsubscribed'::"text") AND ("revoked_at" IS NOT NULL))))
);


ALTER TABLE "public"."marketing_consent" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."metrics" (
    "metric_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "sql_query" "text",
    "metric_type" smallint NOT NULL
);


ALTER TABLE "public"."metrics" OWNER TO "postgres";


ALTER TABLE "public"."metrics" ALTER COLUMN "metric_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."metrics_metric_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."permissions" (
    "id" bigint NOT NULL,
    "user_id" "uuid" NOT NULL,
    "franchise_id" bigint,
    "location_id" integer,
    "role" "text",
    "portal_role" "text",
    "overrides" "jsonb",
    CONSTRAINT "permissions_portal_role_check" CHECK (("portal_role" = ANY (ARRAY['admin'::"text", 'rep'::"text"])))
);


ALTER TABLE "public"."permissions" OWNER TO "postgres";


ALTER TABLE "public"."permissions" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."my_permissions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."order_item_components" (
    "id" bigint NOT NULL,
    "order_item_id" bigint NOT NULL,
    "component_id" integer,
    "quantity_servings" numeric,
    "is_base" boolean
);


ALTER TABLE "public"."order_item_components" OWNER TO "postgres";


ALTER TABLE "public"."order_item_components" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."order_item_details_detail_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."order_item_selected_components" (
    "id" bigint NOT NULL,
    "order_item_id" integer NOT NULL,
    "rule_id" integer,
    "component_id" integer,
    "quantity" integer,
    "upcharge_price" integer,
    "serving_price" integer
);


ALTER TABLE "public"."order_item_selected_components" OWNER TO "postgres";


ALTER TABLE "public"."order_item_selected_components" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."order_item_selected_components_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."order_item_selected_items" (
    "id" integer NOT NULL,
    "order_item_id" integer NOT NULL,
    "rule_id" integer NOT NULL,
    "item_id" integer NOT NULL,
    "quantity" smallint NOT NULL,
    "upcharge_price" integer,
    "serving_price" integer
);


ALTER TABLE "public"."order_item_selected_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."order_item_selected_items_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."order_item_selected_items_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."order_item_selected_items_id_seq" OWNED BY "public"."order_item_selected_items"."id";



CREATE TABLE IF NOT EXISTS "public"."order_items" (
    "order_item_id" integer NOT NULL,
    "order_id" integer NOT NULL,
    "item_id" integer NOT NULL,
    "quantity" smallint,
    "price_at_order" integer,
    "comments" "text",
    "version_code" integer DEFAULT 1 NOT NULL,
    "lineage_code" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
    "change_type" "text" DEFAULT 'unchanged'::"text" NOT NULL,
    "status" "text",
    "applied_promo_id" integer,
    "discount_amount" integer DEFAULT 0 NOT NULL,
    CONSTRAINT "order_items_change_type_check" CHECK (("change_type" = ANY (ARRAY['unchanged'::"text", 'added'::"text", 'removed'::"text"]))),
    CONSTRAINT "order_items_status_check" CHECK ((("status" IS NULL) OR ("status" = 'removed'::"text")))
);


ALTER TABLE "public"."order_items" OWNER TO "postgres";


ALTER TABLE "public"."order_items" ALTER COLUMN "order_item_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."order_items_order_item_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."order_methods" (
    "method_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."order_methods" OWNER TO "postgres";


ALTER TABLE "public"."order_methods" ALTER COLUMN "method_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."order_methods_method_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."order_statuses" (
    "id" integer NOT NULL,
    "status_name" character varying(50) NOT NULL
);


ALTER TABLE "public"."order_statuses" OWNER TO "postgres";


ALTER TABLE "public"."order_statuses" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."order_statuses_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."order_types" (
    "order_type_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."order_types" OWNER TO "postgres";


ALTER TABLE "public"."order_types" ALTER COLUMN "order_type_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."order_types_order_type_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."orders" (
    "order_id" integer NOT NULL,
    "customer_id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "order_type_id" bigint,
    "order_method" bigint,
    "time_placed" timestamp with time zone,
    "time_requested" timestamp with time zone,
    "order_status" integer,
    "subtotal" integer,
    "promo_code" "text",
    "total" integer,
    "tax" integer,
    "service_fee" integer,
    "discount" integer,
    "delivery_address" "text",
    "is_catering" boolean,
    "revision" integer DEFAULT 1 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "version_code" integer DEFAULT 1 NOT NULL,
    "server_id" integer,
    "inventory_deducted_at" timestamp with time zone,
    "expired_at" timestamp with time zone,
    "table_number" integer,
    "meta" "jsonb",
    "order_code" "text"
);


ALTER TABLE "public"."orders" OWNER TO "postgres";


COMMENT ON COLUMN "public"."orders"."order_code" IS 'A restaurant-readable code referring to the specific order. Three characters.';



ALTER TABLE "public"."orders" ALTER COLUMN "order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."orders_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."outbound_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "run_id" "uuid" NOT NULL,
    "franchise_id" integer NOT NULL,
    "customer_id" integer NOT NULL,
    "channel" "text" NOT NULL,
    "status" "text" DEFAULT 'created'::"text" NOT NULL,
    "strategy_id" "text" NOT NULL,
    "strategy_variant_id" "text",
    "used_fallback" boolean DEFAULT false,
    "scheduled_for" timestamp with time zone,
    "sent_at" timestamp with time zone,
    "recipient_address" "text",
    "provider_message_id" "text",
    "shortened_url_id" "uuid",
    "rendered_text" "text",
    "rendered_subject" "text",
    "recommendation_metadata" "jsonb",
    "error_message" "text",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "location_id" bigint,
    CONSTRAINT "outbound_messages_channel_check" CHECK (("channel" = ANY (ARRAY['sms'::"text", 'email'::"text"]))),
    CONSTRAINT "outbound_messages_status_check" CHECK (("status" = ANY (ARRAY['created'::"text", 'scheduled'::"text", 'dry_run'::"text", 'sent'::"text", 'skipped_opted_out'::"text", 'skipped_cooldown'::"text", 'failed'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."outbound_messages" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."permissions_scoped" WITH ("security_invoker"='true') AS
 SELECT "id",
    "user_id",
        CASE
            WHEN ("portal_role" IS NOT NULL) THEN 'portal'::"text"
            WHEN ("role" = ANY (ARRAY['owner'::"text", 'manager'::"text", 'staff'::"text", 'admin'::"text"])) THEN 'franchise'::"text"
            ELSE NULL::"text"
        END AS "scope",
    ("jsonb_strip_nulls"("jsonb_build_object"('role',
        CASE
            WHEN ("portal_role" IS NOT NULL) THEN "portal_role"
            WHEN ("role" = 'admin'::"text") THEN 'owner'::"text"
            WHEN ("role" = ANY (ARRAY['owner'::"text", 'manager'::"text", 'staff'::"text"])) THEN "role"
            ELSE NULL::"text"
        END, 'franchise_ids',
        CASE
            WHEN ("franchise_id" IS NOT NULL) THEN "jsonb_build_array"("franchise_id")
            ELSE NULL::"jsonb"
        END, 'location_ids',
        CASE
            WHEN ("location_id" IS NOT NULL) THEN "jsonb_build_array"("location_id")
            ELSE NULL::"jsonb"
        END)) || COALESCE("overrides", '{}'::"jsonb")) AS "scope_info"
   FROM "public"."permissions";


ALTER VIEW "public"."permissions_scoped" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."personal_marketer_runs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "franchise_id" integer NOT NULL,
    "source" "text" NOT NULL,
    "status" "text" DEFAULT 'created'::"text" NOT NULL,
    "requested_strategy_id" "text",
    "requested_override" "jsonb",
    "promotion_id" integer,
    "dry_run" boolean DEFAULT true NOT NULL,
    "requested_by_user_id" "uuid",
    "summary" "jsonb",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "personal_marketer_runs_source_check" CHECK (("source" = ANY (ARRAY['agent'::"text", 'manual'::"text", 'blast'::"text"]))),
    CONSTRAINT "personal_marketer_runs_status_check" CHECK (("status" = ANY (ARRAY['created'::"text", 'queued'::"text", 'fanout_running'::"text", 'fanout_completed'::"text", 'completed'::"text", 'failed'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."personal_marketer_runs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."print_jobs" (
    "print_job_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "template_id" integer,
    "payload" "jsonb" NOT NULL,
    "status" character varying(20) NOT NULL,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "public"."print_jobs" OWNER TO "postgres";


ALTER TABLE "public"."print_jobs" ALTER COLUMN "print_job_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."print_jobs_print_job_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."printer_specs" (
    "printer_id" bigint NOT NULL,
    "brand_id" bigint,
    "series_name" "text" NOT NULL,
    "dpmm" bigint NOT NULL,
    "max_width_mm" bigint NOT NULL
);


ALTER TABLE "public"."printer_specs" OWNER TO "postgres";


ALTER TABLE "public"."printer_specs" ALTER COLUMN "printer_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."printer_specs_printer_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."promotion_types" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."promotion_types" OWNER TO "postgres";


ALTER TABLE "public"."promotion_types" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."promotion_types_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."promotions" (
    "id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "discount_value" double precision NOT NULL,
    "promotion_type_id" bigint NOT NULL,
    "franchise_id" integer,
    "location_id" integer,
    "customer_group_id" integer,
    "is_automatic" boolean NOT NULL,
    "promo_code" "text",
    "start_date" timestamp with time zone,
    "end_date" timestamp with time zone,
    "schedule_details_json" "jsonb",
    "min_purchase_amount" double precision,
    "min_purchase_quantity" integer,
    "discount_target_type" "text",
    "discount_target_ids" integer[],
    "is_active" boolean NOT NULL,
    "max_purchase_amount" double precision,
    "platforms" "text"[],
    "is_catering_only" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."promotions" OWNER TO "postgres";


ALTER TABLE "public"."promotions" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."promotions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."receipt_components" (
    "component_id" integer NOT NULL,
    "component_type" character varying(50) NOT NULL,
    "name" character varying(255) NOT NULL,
    "default_properties" "jsonb" NOT NULL,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "public"."receipt_components" OWNER TO "postgres";


ALTER TABLE "public"."receipt_components" ALTER COLUMN "component_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."receipt_components_component_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."receipt_layout" (
    "layout_id" integer NOT NULL,
    "template_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "display_order" integer NOT NULL,
    "properties" "jsonb" NOT NULL
);


ALTER TABLE "public"."receipt_layout" OWNER TO "postgres";


ALTER TABLE "public"."receipt_layout" ALTER COLUMN "layout_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."receipt_layout_layout_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."receipt_templates" (
    "template_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "purpose" character varying(50) NOT NULL,
    "template_name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "public"."receipt_templates" OWNER TO "postgres";


ALTER TABLE "public"."receipt_templates" ALTER COLUMN "template_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."receipt_templates_template_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."receipts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "franchise_id" bigint NOT NULL,
    "type" character varying(50) NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."receipts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "franchise_name" "text" NOT NULL,
    "number_of_locations" integer NOT NULL,
    "phone" "text",
    "email" "text",
    "status" "text",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "requests_number_of_locations_check" CHECK (("number_of_locations" > 0)),
    CONSTRAINT "requests_status_check" CHECK (("status" = ANY (ARRAY['requested_access'::"text", 'action_required'::"text", 'pending_approval'::"text"])))
);


ALTER TABLE "public"."requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rule_components" (
    "option_id" integer NOT NULL,
    "rule_id" integer,
    "component_id" integer NOT NULL,
    "upcharge_price" bigint,
    "behavior_id" integer
);


ALTER TABLE "public"."rule_components" OWNER TO "postgres";


ALTER TABLE "public"."rule_components" ALTER COLUMN "option_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."rule_components_duplicate_option_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."rule_items" (
    "option_id" integer NOT NULL,
    "rule_id" integer,
    "item_id" integer NOT NULL,
    "upcharge_price" bigint,
    "behavior_id" integer
);


ALTER TABLE "public"."rule_items" OWNER TO "postgres";


ALTER TABLE "public"."rule_items" ALTER COLUMN "option_id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."rule_items_option_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."sales_blocks" (
    "id" "text" NOT NULL,
    "status" "text",
    "researched_at" timestamp with time zone,
    "filter_version" integer,
    "batch_id" "uuid" NOT NULL
);


ALTER TABLE "public"."sales_blocks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."serving_size_transactions" (
    "id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "estimated_grams" numeric NOT NULL,
    "confidence_score" numeric,
    "source" "text" DEFAULT 'ai_init'::"text" NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "verified" boolean DEFAULT false NOT NULL,
    CONSTRAINT "serving_size_transactions_source_check" CHECK (("source" = ANY (ARRAY['ai_init'::"text", 'pos_feedback'::"text", 'manual_override'::"text", 'algorithmic'::"text"])))
);


ALTER TABLE "public"."serving_size_transactions" OWNER TO "postgres";


ALTER TABLE "public"."serving_size_transactions" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."serving_size_transactions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."shift_statuses" (
    "shift_status_id" smallint NOT NULL,
    "status_name" "text" NOT NULL,
    "is_absent" boolean,
    "is_payable" boolean
);


ALTER TABLE "public"."shift_statuses" OWNER TO "postgres";


ALTER TABLE "public"."shift_statuses" ALTER COLUMN "shift_status_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."shift_statuses_shift_status_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."shifts" (
    "shift_id" bigint NOT NULL,
    "work_period_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "start_time" timestamp with time zone NOT NULL,
    "end_time" timestamp with time zone NOT NULL,
    "role_id" smallint NOT NULL,
    "is_published" boolean NOT NULL,
    "notes" "text"
);


ALTER TABLE "public"."shifts" OWNER TO "postgres";


ALTER TABLE "public"."shifts" ALTER COLUMN "shift_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."shifts_shift_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."shortened_urls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text" NOT NULL,
    "order_id" integer,
    "cart_data" "jsonb",
    "promotion_id" bigint,
    "expires_at" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_active" boolean DEFAULT true,
    "metadata" "jsonb",
    "franchise_id" bigint,
    "customer_id" bigint,
    "run_id" "uuid",
    "outbound_message_id" "uuid"
);


ALTER TABLE "public"."shortened_urls" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."site_secrets" (
    "id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "secret_hash" "text" NOT NULL,
    "allowed_domains" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."site_secrets" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."site_secrets_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."site_secrets_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."site_secrets_id_seq" OWNED BY "public"."site_secrets"."id";



CREATE TABLE IF NOT EXISTS "public"."supplier_order_items" (
    "id" integer NOT NULL,
    "order_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_package" integer NOT NULL,
    "price_per_package" integer NOT NULL,
    "quantity" integer,
    "supplier_order_id" bigint,
    "ordered_quantity" double precision,
    "ordered_unit" "text",
    "received_quantity" double precision,
    "received_unit" "text"
);


ALTER TABLE "public"."supplier_order_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."supplier_order_statuses" (
    "order_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."supplier_order_statuses" OWNER TO "postgres";


ALTER TABLE "public"."supplier_order_statuses" ALTER COLUMN "order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."supplier_order_statuses_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."supplier_orders" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "supplier_id" integer NOT NULL,
    "status_id" bigint NOT NULL,
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "ordered_at" timestamp with time zone,
    "received_at" timestamp with time zone,
    "status" "text",
    "invoice_id" bigint,
    "source" "text"
);


ALTER TABLE "public"."supplier_orders" OWNER TO "postgres";


ALTER TABLE "public"."supplier_orders" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."supplier_orders_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."suppliers" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "email" character varying(255),
    "phone_number" character varying(50),
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "categories" "text"[] NOT NULL,
    "location" "text" NOT NULL
);


ALTER TABLE "public"."suppliers" OWNER TO "postgres";


ALTER TABLE "public"."suppliers" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."suppliers_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."usage_vectors" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "reference_type" "text" NOT NULL,
    "reference_id" integer NOT NULL,
    "vector" real[] DEFAULT "array_fill"((0)::real, ARRAY[336]) NOT NULL,
    "sample_counts" integer[] DEFAULT "array_fill"(0, ARRAY[336]) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "usage_vectors_reference_type_check" CHECK (("reference_type" = ANY (ARRAY['ingredient'::"text", 'component'::"text"])))
);


ALTER TABLE "public"."usage_vectors" OWNER TO "postgres";


ALTER TABLE "public"."usage_vectors" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."usage_vectors_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."user_settings" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "settings" "jsonb" NOT NULL,
    "created_at" timestamp with time zone NOT NULL,
    "updated_at" timestamp with time zone NOT NULL
);


ALTER TABLE "public"."user_settings" OWNER TO "postgres";


ALTER TABLE "public"."user_settings" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."user_settings_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."visibility_condition_group_assignments" (
    "id" bigint NOT NULL,
    "visibility_condition_group_id" bigint NOT NULL,
    "category_id" bigint,
    "base_item_id" integer,
    "item_id" bigint,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "effect" "text" DEFAULT 'exclude'::"text" NOT NULL,
    CONSTRAINT "visibility_condition_group_assignments_effect_chk" CHECK (("effect" = ANY (ARRAY['include'::"text", 'exclude'::"text"]))),
    CONSTRAINT "visibility_condition_group_assignments_one_target_chk" CHECK (((((("category_id" IS NOT NULL))::integer + (("base_item_id" IS NOT NULL))::integer) + (("item_id" IS NOT NULL))::integer) = 1))
);


ALTER TABLE "public"."visibility_condition_group_assignments" OWNER TO "postgres";


ALTER TABLE "public"."visibility_condition_group_assignments" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."visibility_condition_group_assignments_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."visibility_condition_groups" (
    "id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "platform" "text" NOT NULL,
    "condition" "jsonb" NOT NULL,
    "display_label" "text",
    "condition_version" integer DEFAULT 1 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "visibility_condition_groups_platform_check" CHECK (("platform" = ANY (ARRAY['website'::"text", 'kiosk'::"text", 'pos'::"text"])))
);


ALTER TABLE "public"."visibility_condition_groups" OWNER TO "postgres";


ALTER TABLE "public"."visibility_condition_groups" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."visibility_condition_groups_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."wastage" (
    "wastage_event_id" bigint NOT NULL,
    "location_id" bigint,
    "ingredient_id" bigint,
    "wasted_at" timestamp with time zone,
    "description" "text",
    "unit" "text",
    "amount_wasted" double precision
);


ALTER TABLE "public"."wastage" OWNER TO "postgres";


ALTER TABLE "public"."wastage" ALTER COLUMN "wastage_event_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."wastage_wastage_event_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."work_periods" (
    "work_period_id" integer NOT NULL,
    "start_date" timestamp with time zone NOT NULL,
    "end_date" timestamp with time zone NOT NULL,
    "location_id" integer,
    "is_published" boolean
);


ALTER TABLE "public"."work_periods" OWNER TO "postgres";


ALTER TABLE "public"."work_periods" ALTER COLUMN "work_period_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."work_periods_work_period_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."zorgo_ingredients" (
    "id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "fndds_ingredient_code" bigint
);


ALTER TABLE "public"."zorgo_ingredients" OWNER TO "postgres";


ALTER TABLE "public"."zorgo_ingredients" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."zorgo_ingredients_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."base_items" (
    "base_item_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "status_id" bigint,
    "category_id" bigint
);


ALTER TABLE "staging"."base_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."base_items_base_item_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."base_items_base_item_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."base_items_base_item_id_seq" OWNED BY "staging"."base_items"."base_item_id";



CREATE TABLE IF NOT EXISTS "staging"."categories" (
    "category_id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "name" "text"
);


ALTER TABLE "staging"."categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_categories" (
    "category_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "is_edible" boolean NOT NULL
);


ALTER TABLE "staging"."ingredient_categories" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."categories_category_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."categories_category_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."categories_category_id_seq" OWNED BY "staging"."ingredient_categories"."category_id";



ALTER TABLE "staging"."categories" ALTER COLUMN "category_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."categories_category_id_seq1"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."component_containers" (
    "component_id" integer NOT NULL,
    "container_id" bigint NOT NULL,
    "servings_per_container" numeric(10,2) NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "staging"."component_containers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."component_ingredients" (
    "component_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_serving" numeric(10,2) NOT NULL
);


ALTER TABLE "staging"."component_ingredients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."component_transactions" (
    "id" integer NOT NULL,
    "location_component_id" integer NOT NULL,
    "quantity_servings_changed" numeric(10,2) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "staging"."component_transactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."component_transactions_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."component_transactions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."component_transactions_id_seq" OWNED BY "staging"."component_transactions"."id";



CREATE TABLE IF NOT EXISTS "staging"."component_types" (
    "id" integer NOT NULL,
    "type_name" character varying(50) NOT NULL
);


ALTER TABLE "staging"."component_types" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."component_types_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."component_types_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."component_types_id_seq" OWNED BY "staging"."component_types"."id";



CREATE TABLE IF NOT EXISTS "staging"."components" (
    "id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "component_type_id" integer NOT NULL,
    "serving_weight" numeric NOT NULL,
    "in_container" boolean NOT NULL
);


ALTER TABLE "staging"."components" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."components_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."components_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."components_id_seq" OWNED BY "staging"."components"."id";



CREATE TABLE IF NOT EXISTS "staging"."container_types" (
    "id" integer NOT NULL,
    "type_name" character varying
);


ALTER TABLE "staging"."container_types" OWNER TO "postgres";


ALTER TABLE "staging"."container_types" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."container_types_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."containers" (
    "id" bigint NOT NULL,
    "location_id" integer,
    "name" character varying,
    "notes" "text",
    "weight_grams" bigint,
    "container_type_id" integer NOT NULL
);


ALTER TABLE "staging"."containers" OWNER TO "postgres";


ALTER TABLE "staging"."containers" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."containers_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."customers" (
    "customer_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "email" "text",
    "phone_number" bigint
);


ALTER TABLE "staging"."customers" OWNER TO "postgres";


ALTER TABLE "staging"."customers" ALTER COLUMN "customer_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."customers_customer_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."dashboard_layouts" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "layout_config" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL
);


ALTER TABLE "staging"."dashboard_layouts" OWNER TO "postgres";


ALTER TABLE "staging"."dashboard_layouts" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."dashboard_layouts_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."dashboard_widgets" (
    "id" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "width" integer NOT NULL,
    "height" integer NOT NULL,
    "component_key" "text" NOT NULL,
    "default_config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "staging"."dashboard_widgets" OWNER TO "postgres";


ALTER TABLE "staging"."dashboard_widgets" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."dashboard_widgets_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."employee_roles" (
    "role_id" smallint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "role_name" "text" NOT NULL
);


ALTER TABLE "staging"."employee_roles" OWNER TO "postgres";


ALTER TABLE "staging"."employee_roles" ALTER COLUMN "role_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."employee_roles_role_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."employee_shifts" (
    "employee_shift_id" bigint NOT NULL,
    "employee_id" bigint NOT NULL,
    "shift_id" bigint,
    "shift_status_id" smallint,
    "is_active" boolean NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "staging"."employee_shifts" OWNER TO "postgres";


ALTER TABLE "staging"."employee_shifts" ALTER COLUMN "employee_shift_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."employee_shifts_employee_shift_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."employees" (
    "employee_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "phone_number" bigint,
    "location_id" integer NOT NULL,
    "pin" smallint,
    "user_id" "uuid",
    "display_name" "text",
    "pay_rate" smallint
);


ALTER TABLE "staging"."employees" OWNER TO "postgres";


ALTER TABLE "staging"."employees" ALTER COLUMN "employee_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."employees_employee_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."franchises" (
    "franchise_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "manager_id" "uuid"
);


ALTER TABLE "staging"."franchises" OWNER TO "postgres";


ALTER TABLE "staging"."franchises" ALTER COLUMN "franchise_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."franchise_franchise_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE OR REPLACE VIEW "staging"."franchise_order_details_view" AS
 SELECT NULL::bigint AS "order_id",
    NULL::timestamp with time zone AS "time_placed",
    NULL::bigint AS "location_id",
    NULL::"text" AS "location_name",
    NULL::bigint AS "franchise_id",
    NULL::"text" AS "franchise_name",
    NULL::bigint AS "item_id",
    NULL::"text" AS "item_name",
    NULL::numeric AS "item_total_value";


ALTER VIEW "staging"."franchise_order_details_view" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_constituents" (
    "processed_ingredient_id" integer NOT NULL,
    "constituent_ingredient_id" integer NOT NULL,
    "percentage" numeric(5,2) NOT NULL,
    CONSTRAINT "ingredient_constituents_percentage_check" CHECK ((("percentage" > (0)::numeric) AND ("percentage" <= (100)::numeric)))
);


ALTER TABLE "staging"."ingredient_constituents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_metadata" (
    "ingredient_name" "text" NOT NULL,
    "popularity_score" double precision DEFAULT 0.0 NOT NULL,
    "order_count" bigint DEFAULT 0 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "ingredient_id" bigint,
    "price_score" double precision,
    "health_score" double precision,
    "supply_level" double precision,
    "recent_trend" double precision,
    "seasonality_score" double precision,
    "cog_score" double precision,
    "allergy_flag" smallint,
    "vegan_flag" smallint,
    "carbon_intensity" double precision,
    "avg_prep_time" double precision,
    "wastage_rate" double precision,
    "gluten_free_flag" real,
    "like_count" integer DEFAULT 0,
    "dislike_count" integer DEFAULT 0,
    "likes_count" integer GENERATED ALWAYS AS ("like_count") STORED,
    "dislikes_count" integer GENERATED ALWAYS AS ("dislike_count") STORED
);


ALTER TABLE "staging"."ingredient_metadata" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_transactions" (
    "inventory_transaction_id" bigint NOT NULL,
    "ingredient_id" integer NOT NULL,
    "quantity_grams_change" numeric NOT NULL,
    "notes" "text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "staging"."ingredient_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredient_vectors" (
    "ingredient_name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ingredient_id" bigint,
    "updated_at" timestamp with time zone
);


ALTER TABLE "staging"."ingredient_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."ingredients" (
    "id" integer NOT NULL,
    "franchise_id" bigint NOT NULL,
    "zorgo_ingredient_id" integer NOT NULL,
    "is_processed" boolean NOT NULL
);


ALTER TABLE "staging"."ingredients" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."ingredients_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."ingredients_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."ingredients_id_seq" OWNED BY "staging"."ingredients"."id";



CREATE TABLE IF NOT EXISTS "staging"."inventory_transaction_types" (
    "transaction_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."inventory_transaction_types" OWNER TO "postgres";


ALTER TABLE "staging"."inventory_transaction_types" ALTER COLUMN "transaction_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."inventory_transaction_types_transaction_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."inventory_transactions" (
    "id" integer NOT NULL,
    "location_ingredient_id" integer NOT NULL,
    "quantity_grams_change" numeric(10,2) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "transaction_type_id" bigint
);


ALTER TABLE "staging"."inventory_transactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."inventory_transactions_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."inventory_transactions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."inventory_transactions_id_seq" OWNED BY "staging"."inventory_transactions"."id";



ALTER TABLE "staging"."ingredient_transactions" ALTER COLUMN "inventory_transaction_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."inventory_transactions_inventory_transaction_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."item_components" (
    "item_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "servings_per_item" numeric(10,2) NOT NULL
);


ALTER TABLE "staging"."item_components" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."item_flavor_vectors" (
    "item_id" bigint NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "franchise_id" bigint
);


ALTER TABLE "staging"."item_flavor_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."rule_components" (
    "option_id" integer NOT NULL,
    "rule_id" integer,
    "component_id" integer NOT NULL,
    "upcharge_price" bigint
);


ALTER TABLE "staging"."rule_components" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."item_rule_options_option_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."item_rule_options_option_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."item_rule_options_option_id_seq" OWNED BY "staging"."rule_components"."option_id";



CREATE TABLE IF NOT EXISTS "staging"."item_rules" (
    "rule_id" integer NOT NULL,
    "category_id" bigint,
    "item_id" integer,
    "group_name" "text" NOT NULL,
    "min_selection" smallint NOT NULL,
    "max_selection" smallint NOT NULL,
    "included_quantity" smallint NOT NULL
);


ALTER TABLE "staging"."item_rules" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."item_rules_rule_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."item_rules_rule_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."item_rules_rule_id_seq" OWNED BY "staging"."item_rules"."rule_id";



CREATE TABLE IF NOT EXISTS "staging"."item_statuses" (
    "status_id" bigint NOT NULL,
    "status" "text" NOT NULL
);


ALTER TABLE "staging"."item_statuses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."items" (
    "item_id" integer NOT NULL,
    "base_item_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "price" integer,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "status_id" bigint
);


ALTER TABLE "staging"."items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."items_item_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."items_item_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."items_item_id_seq" OWNED BY "staging"."items"."item_id";



CREATE TABLE IF NOT EXISTS "staging"."location_components" (
    "location_component_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "current_quantity_grams" bigint,
    "low_threshold" bigint
);


ALTER TABLE "staging"."location_components" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."location_components_location_component_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."location_components_location_component_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."location_components_location_component_id_seq" OWNED BY "staging"."location_components"."location_component_id";



CREATE TABLE IF NOT EXISTS "staging"."location_ingredients" (
    "location_ingredient_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "current_quantity" numeric NOT NULL,
    "low_threshold" numeric(10,2) DEFAULT 0.00 NOT NULL
);


ALTER TABLE "staging"."location_ingredients" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."location_ingredients_location_ingredient_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" OWNED BY "staging"."location_ingredients"."location_ingredient_id";



CREATE TABLE IF NOT EXISTS "staging"."locations" (
    "location_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "address" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "franchise_id" bigint,
    "stripe_account_id" "text",
    "user_id" "uuid",
    "stripe_location_id" "text",
    "force_close" boolean
);


ALTER TABLE "staging"."locations" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."locations_location_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."locations_location_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."locations_location_id_seq" OWNED BY "staging"."locations"."location_id";



CREATE TABLE IF NOT EXISTS "staging"."order_item_components" (
    "detail_id" integer NOT NULL,
    "order_item_id" bigint NOT NULL,
    "component_id" integer,
    "quantity_servings" smallint,
    "price_per_serving_at_order" smallint,
    "is_base_component" boolean,
    "upcharge_at_order" integer
);


ALTER TABLE "staging"."order_item_components" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."order_item_details_order_component_modification_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" OWNED BY "staging"."order_item_components"."detail_id";



CREATE TABLE IF NOT EXISTS "staging"."order_items" (
    "order_item_id" integer NOT NULL,
    "order_id" integer NOT NULL,
    "item_id" integer NOT NULL,
    "quantity" smallint,
    "price_at_order" integer,
    "comments" "text"
);


ALTER TABLE "staging"."order_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."order_items_order_item_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."order_items_order_item_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."order_items_order_item_id_seq" OWNED BY "staging"."order_items"."order_item_id";



CREATE TABLE IF NOT EXISTS "staging"."order_methods" (
    "method_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."order_methods" OWNER TO "postgres";


ALTER TABLE "staging"."order_methods" ALTER COLUMN "method_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."order_methods_method_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."order_statuses" (
    "id" integer NOT NULL,
    "status_name" character varying(50) NOT NULL
);


ALTER TABLE "staging"."order_statuses" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."order_statuses_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."order_statuses_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."order_statuses_id_seq" OWNED BY "staging"."order_statuses"."id";



CREATE TABLE IF NOT EXISTS "staging"."order_types" (
    "order_type_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."order_types" OWNER TO "postgres";


ALTER TABLE "staging"."order_types" ALTER COLUMN "order_type_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."order_types_order_type_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."orders" (
    "order_id" integer NOT NULL,
    "customer_id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "order_type_id" bigint,
    "order_method" bigint,
    "time_placed" timestamp with time zone,
    "time_requested" timestamp with time zone,
    "order_status" integer
);


ALTER TABLE "staging"."orders" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."orders_order_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."orders_order_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."orders_order_id_seq" OWNED BY "staging"."orders"."order_id";



CREATE TABLE IF NOT EXISTS "staging"."print_jobs" (
    "print_job_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "template_id" integer,
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "status" character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "print_jobs_status_check" CHECK ((("status")::"text" = ANY (ARRAY[('pending'::character varying)::"text", ('sent'::character varying)::"text", ('confirmed_print'::character varying)::"text", ('failed'::character varying)::"text"])))
);


ALTER TABLE "staging"."print_jobs" OWNER TO "postgres";


COMMENT ON TABLE "staging"."print_jobs" IS 'Manages the queue and status of print requests for all printers.';



COMMENT ON COLUMN "staging"."print_jobs"."payload" IS 'The live data for the print job (e.g., order items, totals) to be merged with the template.';



COMMENT ON COLUMN "staging"."print_jobs"."status" IS 'The current status of the print job queue.';



CREATE SEQUENCE IF NOT EXISTS "staging"."print_jobs_print_job_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."print_jobs_print_job_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."print_jobs_print_job_id_seq" OWNED BY "staging"."print_jobs"."print_job_id";



CREATE TABLE IF NOT EXISTS "staging"."promotion_types" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."promotion_types" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."promotions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."promotions_id_seq" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."promotions" (
    "id" bigint DEFAULT "nextval"('"staging"."promotions_id_seq"'::"regclass") NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "discount_value" double precision NOT NULL,
    "promotion_type_id" bigint NOT NULL,
    "franchise_id" integer,
    "location_id" integer,
    "customer_group_id" integer,
    "is_automatic" boolean DEFAULT false NOT NULL,
    "promo_code" "text",
    "start_date" timestamp with time zone,
    "end_date" timestamp with time zone,
    "schedule_details_json" "jsonb",
    "min_purchase_amount" double precision,
    "min_purchase_quantity" integer,
    "discount_target_type" "text" NOT NULL,
    "discount_target_ids" integer[],
    "is_active" boolean DEFAULT true NOT NULL,
    "max_purchase_amount" double precision,
    CONSTRAINT "positive_discount_value" CHECK (("discount_value" >= (0)::double precision)),
    CONSTRAINT "promo_code_logic" CHECK ((("is_automatic" AND ("promo_code" IS NULL)) OR ((NOT "is_automatic") AND ("promo_code" IS NOT NULL))))
);


ALTER TABLE "staging"."promotions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."receipt_components" (
    "component_id" integer NOT NULL,
    "component_type" character varying(50) NOT NULL,
    "name" character varying(255) NOT NULL,
    "default_properties" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "staging"."receipt_components" OWNER TO "postgres";


COMMENT ON TABLE "staging"."receipt_components" IS 'Global library of available receipt component types (e.g., Logo, Item List, QR Code).';



COMMENT ON COLUMN "staging"."receipt_components"."component_type" IS 'A machine-readable type used by the UI to know how to render the component.';



COMMENT ON COLUMN "staging"."receipt_components"."default_properties" IS 'A JSON object containing the component''s default blueprint of properties.';



CREATE SEQUENCE IF NOT EXISTS "staging"."receipt_components_component_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."receipt_components_component_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."receipt_components_component_id_seq" OWNED BY "staging"."receipt_components"."component_id";



CREATE TABLE IF NOT EXISTS "staging"."receipt_layout" (
    "layout_id" integer NOT NULL,
    "template_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "properties" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "staging"."receipt_layout" OWNER TO "postgres";


COMMENT ON TABLE "staging"."receipt_layout" IS 'The core table that arranges components on templates and stores their custom properties.';



COMMENT ON COLUMN "staging"."receipt_layout"."display_order" IS 'Controls the vertical stacking order of the component on the receipt.';



COMMENT ON COLUMN "staging"."receipt_layout"."properties" IS 'The customization engine. A JSON object holding all instance-specific data that overrides component defaults.';



CREATE SEQUENCE IF NOT EXISTS "staging"."receipt_layout_layout_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."receipt_layout_layout_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."receipt_layout_layout_id_seq" OWNED BY "staging"."receipt_layout"."layout_id";



CREATE TABLE IF NOT EXISTS "staging"."receipt_templates" (
    "template_id" integer NOT NULL,
    "franchise_id" integer NOT NULL,
    "purpose" character varying(50) NOT NULL,
    "template_name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "staging"."receipt_templates" OWNER TO "postgres";


COMMENT ON TABLE "staging"."receipt_templates" IS 'Defines high-level receipt designs (e.g., Customer Sale, Kitchen Order).';



COMMENT ON COLUMN "staging"."receipt_templates"."purpose" IS 'Machine-readable context (e.g., CUSTOMER_SALE) used by the POS to automatically select the correct template.';



CREATE SEQUENCE IF NOT EXISTS "staging"."receipt_templates_template_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."receipt_templates_template_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."receipt_templates_template_id_seq" OWNED BY "staging"."receipt_templates"."template_id";



CREATE TABLE IF NOT EXISTS "staging"."recommendation_computation_queue" (
    "id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "customer_id" bigint
);


ALTER TABLE "staging"."recommendation_computation_queue" OWNER TO "postgres";


ALTER TABLE "staging"."recommendation_computation_queue" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."recommendation_computation_queue_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."rule_items" (
    "option_id" integer DEFAULT "nextval"('"staging"."item_rule_options_option_id_seq"'::"regclass") NOT NULL,
    "rule_id" integer,
    "item_id" integer NOT NULL,
    "upcharge_price" bigint
);


ALTER TABLE "staging"."rule_items" OWNER TO "postgres";


COMMENT ON TABLE "staging"."rule_items" IS 'Where items associated with rules are located';



CREATE TABLE IF NOT EXISTS "staging"."work_periods" (
    "work_period_id" bigint NOT NULL,
    "start_date" timestamp with time zone NOT NULL,
    "end_date" timestamp with time zone,
    "location_id" smallint,
    "is_published" boolean
);


ALTER TABLE "staging"."work_periods" OWNER TO "postgres";


ALTER TABLE "staging"."work_periods" ALTER COLUMN "work_period_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."shift_blocks_block_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."shift_statuses" (
    "shift_status_id" smallint NOT NULL,
    "status_name" "text" NOT NULL,
    "is_absent" boolean,
    "is_payable" boolean
);


ALTER TABLE "staging"."shift_statuses" OWNER TO "postgres";


ALTER TABLE "staging"."shift_statuses" ALTER COLUMN "shift_status_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."shift_statuses_shift_status_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."shifts" (
    "shift_id" bigint NOT NULL,
    "work_period_id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "start_time" timestamp with time zone NOT NULL,
    "end_time" timestamp with time zone NOT NULL,
    "role_id" smallint NOT NULL,
    "is_published" boolean NOT NULL,
    "notes" "text"
);


ALTER TABLE "staging"."shifts" OWNER TO "postgres";


ALTER TABLE "staging"."shifts" ALTER COLUMN "shift_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."shifts_shift_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."spatial_ref_sys" (
    "srid" integer NOT NULL,
    "auth_name" character varying(256),
    "auth_srid" integer,
    "srtext" character varying(2048),
    "proj4text" character varying(2048),
    CONSTRAINT "spatial_ref_sys_srid_check" CHECK ((("srid" > 0) AND ("srid" <= 998999)))
);


ALTER TABLE "staging"."spatial_ref_sys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."supplier_order_items" (
    "id" integer NOT NULL,
    "order_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_package" integer NOT NULL,
    "price_per_package" integer NOT NULL,
    "quantity" integer
);


ALTER TABLE "staging"."supplier_order_items" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."supplier_order_items_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."supplier_order_items_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."supplier_order_items_id_seq" OWNED BY "staging"."supplier_order_items"."id";



CREATE TABLE IF NOT EXISTS "staging"."supplier_order_statuses" (
    "order_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "staging"."supplier_order_statuses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."supplier_orders" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "supplier_id" integer NOT NULL,
    "status_id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "staging"."supplier_orders" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."supplier_orders_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."supplier_orders_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."supplier_orders_id_seq" OWNED BY "staging"."supplier_orders"."id";



ALTER TABLE "staging"."supplier_order_statuses" ALTER COLUMN "order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."supplier_status_supplier_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."suppliers" (
    "id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "email" character varying(255),
    "phone_number" character varying(50),
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "categories" "text"[] NOT NULL,
    "location" "text" NOT NULL
);


ALTER TABLE "staging"."suppliers" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."suppliers_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."suppliers_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."suppliers_id_seq" OWNED BY "staging"."suppliers"."id";



CREATE TABLE IF NOT EXISTS "staging"."temporary_orders" (
    "cart" "jsonb" NOT NULL,
    "time_created" timestamp with time zone DEFAULT "now"(),
    "time_requested" integer,
    "location_id" integer,
    "temporary_order_id" integer NOT NULL,
    "promotion_id" bigint,
    "first_name" "text",
    "last_name" "text",
    "phone" "text",
    "email" "text"
);


ALTER TABLE "staging"."temporary_orders" OWNER TO "postgres";


COMMENT ON COLUMN "staging"."temporary_orders"."time_requested" IS 'the time is measured in minutes after the temporary order is created';



ALTER TABLE "staging"."temporary_orders" ALTER COLUMN "temporary_order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."temporary_orders_temporary_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."user_interactions" (
    "id" bigint NOT NULL,
    "item_id" integer NOT NULL,
    "customer_id" bigint,
    "interaction_type" "text" NOT NULL,
    "quantity" integer DEFAULT 1,
    "context" "text",
    "rating" double precision,
    "vector_weight" double precision DEFAULT 1.0,
    "interaction_timestamp" timestamp without time zone DEFAULT "now"(),
    "created_at" timestamp without time zone DEFAULT "now"(),
    "cloud_id" bigint
);


ALTER TABLE "staging"."user_interactions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."user_interactions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."user_interactions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."user_interactions_id_seq" OWNED BY "staging"."user_interactions"."id";



CREATE TABLE IF NOT EXISTS "staging"."user_settings" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "staging"."user_settings" OWNER TO "postgres";


ALTER TABLE "staging"."user_settings" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "staging"."user_settings_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "staging"."user_taste_clouds" (
    "cloud_id" bigint NOT NULL,
    "interaction_ct" integer DEFAULT 0,
    "label" "text" DEFAULT 'auto'::"text",
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "customer_id" bigint
);


ALTER TABLE "staging"."user_taste_clouds" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."user_taste_clouds_cloud_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" OWNED BY "staging"."user_taste_clouds"."cloud_id";



CREATE TABLE IF NOT EXISTS "staging"."user_taste_personalities" (
    "id" bigint NOT NULL,
    "personality_name" "text" NOT NULL,
    "description" "text",
    "user_count" integer DEFAULT 0,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "staging"."user_taste_personalities" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."user_taste_personalities_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."user_taste_personalities_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."user_taste_personalities_id_seq" OWNED BY "staging"."user_taste_personalities"."id";



CREATE TABLE IF NOT EXISTS "staging"."user_taste_vectors" (
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "customer_id" bigint NOT NULL
);


ALTER TABLE "staging"."user_taste_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."vector_generation_queue" (
    "entity_id" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "staging"."vector_generation_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "staging"."vector_similarity_cache" (
    "id" bigint NOT NULL,
    "user_id" "text" NOT NULL,
    "item_id" integer NOT NULL,
    "molecular_similarity" double precision,
    "semantic_similarity" double precision,
    "contextual_similarity" double precision,
    "unified_similarity" double precision,
    "context_hash" "text" DEFAULT 'default'::"text",
    "computed_at" timestamp without time zone DEFAULT "now"(),
    "expires_at" timestamp without time zone DEFAULT ("now"() + '00:30:00'::interval)
);


ALTER TABLE "staging"."vector_similarity_cache" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."vector_similarity_cache_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."vector_similarity_cache_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."vector_similarity_cache_id_seq" OWNED BY "staging"."vector_similarity_cache"."id";



CREATE TABLE IF NOT EXISTS "staging"."zorgo_ingredients" (
    "id" integer NOT NULL,
    "name" character varying(255) NOT NULL
);


ALTER TABLE "staging"."zorgo_ingredients" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "staging"."zorgo_ingredients_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "staging"."zorgo_ingredients_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "staging"."zorgo_ingredients_id_seq" OWNED BY "staging"."zorgo_ingredients"."id";



CREATE TABLE IF NOT EXISTS "transition"."base_items" (
    "base_item_id" integer DEFAULT "nextval"('"staging"."base_items_base_item_id_seq"'::"regclass") NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "status_id" bigint,
    "category_id" bigint
);


ALTER TABLE "transition"."base_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."bundled_items" (
    "bundle_id" bigint NOT NULL,
    "included_item_id" integer NOT NULL,
    "quantity" smallint NOT NULL,
    "id" bigint NOT NULL
);


ALTER TABLE "transition"."bundled_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."bundles" (
    "bundle_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "price" bigint
);


ALTER TABLE "transition"."bundles" OWNER TO "postgres";


ALTER TABLE "transition"."bundles" ALTER COLUMN "bundle_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."bundles_bundle_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."categories" (
    "category_id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "name" "text"
);


ALTER TABLE "transition"."categories" OWNER TO "postgres";


ALTER TABLE "transition"."categories" ALTER COLUMN "category_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."categories_category_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."component_containers" (
    "component_id" integer NOT NULL,
    "container_id" bigint NOT NULL,
    "servings_per_container" numeric(10,2) NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "transition"."component_containers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."component_ingredients" (
    "component_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_serving" numeric(10,2) NOT NULL
);


ALTER TABLE "transition"."component_ingredients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."component_transactions" (
    "id" integer DEFAULT "nextval"('"staging"."component_transactions_id_seq"'::"regclass") NOT NULL,
    "location_component_id" integer NOT NULL,
    "quantity_servings_changed" numeric(10,2) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "transition"."component_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."component_types" (
    "id" integer DEFAULT "nextval"('"staging"."component_types_id_seq"'::"regclass") NOT NULL,
    "type_name" character varying(50) NOT NULL
);


ALTER TABLE "transition"."component_types" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."components" (
    "id" integer DEFAULT "nextval"('"staging"."components_id_seq"'::"regclass") NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "component_type_id" integer NOT NULL,
    "serving_weight" numeric NOT NULL,
    "in_container" boolean NOT NULL
);


ALTER TABLE "transition"."components" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."container_types" (
    "id" integer NOT NULL,
    "type_name" character varying
);


ALTER TABLE "transition"."container_types" OWNER TO "postgres";


ALTER TABLE "transition"."container_types" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."container_types_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."containers" (
    "id" bigint NOT NULL,
    "location_id" integer,
    "name" character varying,
    "notes" "text",
    "weight_grams" bigint,
    "container_type_id" integer NOT NULL
);


ALTER TABLE "transition"."containers" OWNER TO "postgres";


ALTER TABLE "transition"."containers" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."containers_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."contextual_update_queue" (
    "id" bigint NOT NULL,
    "user_id" "uuid" NOT NULL,
    "item_id" integer NOT NULL,
    "interaction_context" "jsonb" NOT NULL,
    "liked" boolean NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "transition"."contextual_update_queue" OWNER TO "postgres";


ALTER TABLE "transition"."contextual_update_queue" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."contextual_update_queue_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."customers" (
    "customer_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "email" "text",
    "phone_number" bigint
);


ALTER TABLE "transition"."customers" OWNER TO "postgres";


ALTER TABLE "transition"."customers" ALTER COLUMN "customer_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."customers_customer_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."dashboard_layouts" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "layout_config" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL
);


ALTER TABLE "transition"."dashboard_layouts" OWNER TO "postgres";


ALTER TABLE "transition"."dashboard_layouts" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."dashboard_layouts_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."dashboard_widgets" (
    "id" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "width" integer NOT NULL,
    "height" integer NOT NULL,
    "component_key" "text" NOT NULL,
    "default_config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "transition"."dashboard_widgets" OWNER TO "postgres";


ALTER TABLE "transition"."dashboard_widgets" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."dashboard_widgets_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."employee_role_assignments" (
    "assignment_id" bigint NOT NULL,
    "employee_id" bigint NOT NULL,
    "role_id" smallint NOT NULL,
    "is_primary" boolean NOT NULL,
    "notes" "text"
);


ALTER TABLE "transition"."employee_role_assignments" OWNER TO "postgres";


ALTER TABLE "transition"."employee_role_assignments" ALTER COLUMN "assignment_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."employee_role_assignments_assignment_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."employee_roles" (
    "role_id" smallint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "role_name" "text" NOT NULL
);


ALTER TABLE "transition"."employee_roles" OWNER TO "postgres";


ALTER TABLE "transition"."employee_roles" ALTER COLUMN "role_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."employee_roles_role_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."employee_shifts" (
    "employee_shift_id" bigint NOT NULL,
    "employee_id" bigint NOT NULL,
    "shift_id" bigint,
    "shift_status_id" smallint,
    "is_active" boolean NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone
);


ALTER TABLE "transition"."employee_shifts" OWNER TO "postgres";


ALTER TABLE "transition"."employee_shifts" ALTER COLUMN "employee_shift_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."employee_shifts_employee_shift_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."employees" (
    "employee_id" bigint NOT NULL,
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "phone_number" bigint,
    "location_id" integer NOT NULL,
    "pin" smallint,
    "user_id" "uuid",
    "display_name" "text",
    "pay_rate" smallint
);


ALTER TABLE "transition"."employees" OWNER TO "postgres";


ALTER TABLE "transition"."employees" ALTER COLUMN "employee_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."employees_employee_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."franchises" (
    "franchise_id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "manager_id" "uuid"
);


ALTER TABLE "transition"."franchises" OWNER TO "postgres";


ALTER TABLE "transition"."franchises" ALTER COLUMN "franchise_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."franchises_franchise_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."ingredient_categories" (
    "category_id" integer DEFAULT "nextval"('"staging"."categories_category_id_seq"'::"regclass") NOT NULL,
    "franchise_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "is_edible" boolean NOT NULL
);


ALTER TABLE "transition"."ingredient_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."ingredient_constituents" (
    "processed_ingredient_id" integer NOT NULL,
    "constituent_ingredient_id" integer NOT NULL,
    "percentage" numeric(5,2) NOT NULL,
    CONSTRAINT "ingredient_constituents_percentage_check" CHECK ((("percentage" > (0)::numeric) AND ("percentage" <= (100)::numeric)))
);


ALTER TABLE "transition"."ingredient_constituents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."ingredient_metadata" (
    "ingredient_name" "text" NOT NULL,
    "popularity_score" double precision DEFAULT 0.0 NOT NULL,
    "order_count" bigint DEFAULT 0 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "ingredient_id" bigint,
    "price_score" double precision,
    "health_score" double precision,
    "supply_level" double precision,
    "recent_trend" double precision,
    "seasonality_score" double precision,
    "cog_score" double precision,
    "allergy_flag" smallint,
    "vegan_flag" smallint,
    "carbon_intensity" double precision,
    "avg_prep_time" double precision,
    "wastage_rate" double precision,
    "gluten_free_flag" real,
    "like_count" integer DEFAULT 0,
    "dislike_count" integer DEFAULT 0,
    "likes_count" integer GENERATED ALWAYS AS ("like_count") STORED,
    "dislikes_count" integer GENERATED ALWAYS AS ("dislike_count") STORED
);


ALTER TABLE "transition"."ingredient_metadata" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."ingredient_transactions" (
    "inventory_transaction_id" bigint NOT NULL,
    "ingredient_id" integer NOT NULL,
    "quantity_grams_change" numeric NOT NULL,
    "notes" "text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "transition"."ingredient_transactions" OWNER TO "postgres";


ALTER TABLE "transition"."ingredient_transactions" ALTER COLUMN "inventory_transaction_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."ingredient_transactions_inventory_transaction_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."ingredient_vectors" (
    "ingredient_name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ingredient_id" bigint,
    "updated_at" timestamp with time zone
);


ALTER TABLE "transition"."ingredient_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."ingredients" (
    "id" integer DEFAULT "nextval"('"staging"."ingredients_id_seq"'::"regclass") NOT NULL,
    "franchise_id" bigint NOT NULL,
    "zorgo_ingredient_id" integer NOT NULL,
    "is_processed" boolean NOT NULL
);


ALTER TABLE "transition"."ingredients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."inventory_transaction_types" (
    "transaction_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "transition"."inventory_transaction_types" OWNER TO "postgres";


ALTER TABLE "transition"."inventory_transaction_types" ALTER COLUMN "transaction_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."inventory_transaction_types_transaction_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."inventory_transactions" (
    "id" integer DEFAULT "nextval"('"staging"."inventory_transactions_id_seq"'::"regclass") NOT NULL,
    "location_ingredient_id" integer NOT NULL,
    "quantity_grams_change" numeric(10,2) NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "transaction_type_id" bigint
);


ALTER TABLE "transition"."inventory_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."item_components" (
    "item_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "servings_per_item" numeric(10,2) NOT NULL
);


ALTER TABLE "transition"."item_components" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."item_flavor_vectors" (
    "item_id" bigint NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "franchise_id" bigint
);


ALTER TABLE "transition"."item_flavor_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."item_rule_options" (
    "option_id" integer DEFAULT "nextval"('"staging"."item_rule_options_option_id_seq"'::"regclass") NOT NULL,
    "rule_id" integer,
    "component_id" integer,
    "upcharge_price" integer
);


ALTER TABLE "transition"."item_rule_options" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."item_rules" (
    "rule_id" integer DEFAULT "nextval"('"staging"."item_rules_rule_id_seq"'::"regclass") NOT NULL,
    "category_id" bigint,
    "item_id" integer,
    "group_name" "text" NOT NULL,
    "min_selection" smallint NOT NULL,
    "max_selection" smallint NOT NULL,
    "included_quantity" smallint NOT NULL
);


ALTER TABLE "transition"."item_rules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."item_statuses" (
    "status_id" bigint NOT NULL,
    "status" "text" NOT NULL
);


ALTER TABLE "transition"."item_statuses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."items" (
    "item_id" integer DEFAULT "nextval"('"staging"."items_item_id_seq"'::"regclass") NOT NULL,
    "base_item_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "price" integer,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "status_id" bigint
);


ALTER TABLE "transition"."items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."location_components" (
    "location_component_id" integer DEFAULT "nextval"('"staging"."location_components_location_component_id_seq"'::"regclass") NOT NULL,
    "location_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "current_quantity_grams" bigint,
    "low_threshold" bigint
);


ALTER TABLE "transition"."location_components" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."location_ingredients" (
    "location_ingredient_id" integer DEFAULT "nextval"('"staging"."location_ingredients_location_ingredient_id_seq"'::"regclass") NOT NULL,
    "location_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "current_quantity" numeric NOT NULL,
    "low_threshold" numeric(10,2) DEFAULT 0.00 NOT NULL
);


ALTER TABLE "transition"."location_ingredients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."locations" (
    "location_id" integer DEFAULT "nextval"('"staging"."locations_location_id_seq"'::"regclass") NOT NULL,
    "name" character varying(255) NOT NULL,
    "address" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "franchise_id" bigint,
    "stripe_account_id" "text",
    "user_id" "uuid",
    "stripe_location_id" "text",
    "force_close" boolean,
    "monday_open" time with time zone,
    "monday_close" time with time zone,
    "tuesday_open" time with time zone,
    "tuesday_close" time with time zone,
    "wednesday_open" time with time zone,
    "wednesday_close" time with time zone,
    "thursday_open" time with time zone,
    "thursday_close" time with time zone,
    "friday_open" time with time zone,
    "friday_close" time with time zone,
    "saturday_open" time with time zone,
    "saturday_close" time with time zone
);


ALTER TABLE "transition"."locations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."order_item_details" (
    "detail_id" integer DEFAULT "nextval"('"staging"."order_item_details_order_component_modification_id_seq"'::"regclass") NOT NULL,
    "order_item_id" bigint NOT NULL,
    "component_id" integer,
    "quantity_servings" smallint,
    "price_per_serving_at_order" smallint,
    "is_base_component" boolean,
    "upcharge_at_order" integer
);


ALTER TABLE "transition"."order_item_details" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."order_items" (
    "order_item_id" integer DEFAULT "nextval"('"staging"."order_items_order_item_id_seq"'::"regclass") NOT NULL,
    "order_id" integer NOT NULL,
    "item_id" integer NOT NULL,
    "quantity" smallint,
    "price_at_order" integer,
    "comments" "text"
);


ALTER TABLE "transition"."order_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."order_methods" (
    "method_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "transition"."order_methods" OWNER TO "postgres";


ALTER TABLE "transition"."order_methods" ALTER COLUMN "method_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."order_methods_method_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."order_statuses" (
    "id" integer DEFAULT "nextval"('"staging"."order_statuses_id_seq"'::"regclass") NOT NULL,
    "status_name" character varying(50) NOT NULL
);


ALTER TABLE "transition"."order_statuses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."order_types" (
    "order_type_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "transition"."order_types" OWNER TO "postgres";


ALTER TABLE "transition"."order_types" ALTER COLUMN "order_type_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."order_types_order_type_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."orders" (
    "order_id" integer DEFAULT "nextval"('"staging"."orders_order_id_seq"'::"regclass") NOT NULL,
    "customer_id" bigint NOT NULL,
    "location_id" integer NOT NULL,
    "order_type_id" bigint,
    "order_method" bigint,
    "time_placed" timestamp with time zone,
    "time_requested" timestamp with time zone,
    "order_status" integer
);


ALTER TABLE "transition"."orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."print_jobs" (
    "print_job_id" integer DEFAULT "nextval"('"staging"."print_jobs_print_job_id_seq"'::"regclass") NOT NULL,
    "location_id" integer NOT NULL,
    "template_id" integer,
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "status" character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "print_jobs_status_check" CHECK ((("status")::"text" = ANY (ARRAY[('pending'::character varying)::"text", ('sent'::character varying)::"text", ('confirmed_print'::character varying)::"text", ('failed'::character varying)::"text"])))
);


ALTER TABLE "transition"."print_jobs" OWNER TO "postgres";


COMMENT ON COLUMN "transition"."print_jobs"."payload" IS 'The live data for the print job (e.g., order items, totals) to be merged with the template.';



COMMENT ON COLUMN "transition"."print_jobs"."status" IS 'The current status of the print job queue.';



CREATE TABLE IF NOT EXISTS "transition"."promotion_types" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "transition"."promotion_types" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."promotions" (
    "id" bigint DEFAULT "nextval"('"staging"."promotions_id_seq"'::"regclass") NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "discount_value" double precision NOT NULL,
    "promotion_type_id" bigint NOT NULL,
    "franchise_id" integer,
    "location_id" integer,
    "customer_group_id" integer,
    "is_automatic" boolean DEFAULT false NOT NULL,
    "promo_code" "text",
    "start_date" timestamp with time zone,
    "end_date" timestamp with time zone,
    "schedule_details_json" "jsonb",
    "min_purchase_amount" double precision,
    "min_purchase_quantity" integer,
    "discount_target_type" "text" NOT NULL,
    "discount_target_ids" integer[],
    "is_active" boolean DEFAULT true NOT NULL,
    "max_purchase_amount" double precision,
    CONSTRAINT "positive_discount_value" CHECK (("discount_value" >= (0)::double precision)),
    CONSTRAINT "promo_code_logic" CHECK ((("is_automatic" AND ("promo_code" IS NULL)) OR ((NOT "is_automatic") AND ("promo_code" IS NOT NULL))))
);


ALTER TABLE "transition"."promotions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."receipt_components" (
    "component_id" integer DEFAULT "nextval"('"staging"."receipt_components_component_id_seq"'::"regclass") NOT NULL,
    "component_type" character varying(50) NOT NULL,
    "name" character varying(255) NOT NULL,
    "default_properties" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "transition"."receipt_components" OWNER TO "postgres";


COMMENT ON COLUMN "transition"."receipt_components"."component_type" IS 'A machine-readable type used by the UI to know how to render the component.';



COMMENT ON COLUMN "transition"."receipt_components"."default_properties" IS 'A JSON object containing the component''s default blueprint of properties.';



CREATE TABLE IF NOT EXISTS "transition"."receipt_layout" (
    "layout_id" integer DEFAULT "nextval"('"staging"."receipt_layout_layout_id_seq"'::"regclass") NOT NULL,
    "template_id" integer NOT NULL,
    "component_id" integer NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "properties" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "transition"."receipt_layout" OWNER TO "postgres";


COMMENT ON COLUMN "transition"."receipt_layout"."display_order" IS 'Controls the vertical stacking order of the component on the receipt.';



COMMENT ON COLUMN "transition"."receipt_layout"."properties" IS 'The customization engine. A JSON object holding all instance-specific data that overrides component defaults.';



CREATE TABLE IF NOT EXISTS "transition"."receipt_templates" (
    "template_id" integer DEFAULT "nextval"('"staging"."receipt_templates_template_id_seq"'::"regclass") NOT NULL,
    "franchise_id" integer NOT NULL,
    "purpose" character varying(50) NOT NULL,
    "template_name" character varying(255) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "transition"."receipt_templates" OWNER TO "postgres";


COMMENT ON COLUMN "transition"."receipt_templates"."purpose" IS 'Machine-readable context (e.g., CUSTOMER_SALE) used by the POS to automatically select the correct template.';



CREATE TABLE IF NOT EXISTS "transition"."recommendation_computation_queue" (
    "id" bigint NOT NULL,
    "franchise_id" bigint NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "customer_id" bigint
);


ALTER TABLE "transition"."recommendation_computation_queue" OWNER TO "postgres";


ALTER TABLE "transition"."recommendation_computation_queue" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."recommendation_computation_queue_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."shift_statuses" (
    "shift_status_id" smallint NOT NULL,
    "status_name" "text" NOT NULL,
    "is_absent" boolean,
    "is_payable" boolean
);


ALTER TABLE "transition"."shift_statuses" OWNER TO "postgres";


ALTER TABLE "transition"."shift_statuses" ALTER COLUMN "shift_status_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."shift_statuses_shift_status_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."shifts" (
    "shift_id" bigint NOT NULL,
    "work_period_id" integer NOT NULL,
    "location_id" integer NOT NULL,
    "start_time" timestamp with time zone NOT NULL,
    "end_time" timestamp with time zone NOT NULL,
    "role_id" smallint NOT NULL,
    "is_published" boolean NOT NULL,
    "notes" "text"
);


ALTER TABLE "transition"."shifts" OWNER TO "postgres";


ALTER TABLE "transition"."shifts" ALTER COLUMN "shift_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."shifts_shift_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."spatial_ref_sys" (
    "srid" integer NOT NULL,
    "auth_name" character varying(256),
    "auth_srid" integer,
    "srtext" character varying(2048),
    "proj4text" character varying(2048),
    CONSTRAINT "spatial_ref_sys_srid_check" CHECK ((("srid" > 0) AND ("srid" <= 998999)))
);


ALTER TABLE "transition"."spatial_ref_sys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."supplier_order_items" (
    "id" integer DEFAULT "nextval"('"staging"."supplier_order_items_id_seq"'::"regclass") NOT NULL,
    "order_id" integer NOT NULL,
    "ingredient_id" integer NOT NULL,
    "grams_per_package" integer NOT NULL,
    "price_per_package" integer NOT NULL,
    "quantity" integer
);


ALTER TABLE "transition"."supplier_order_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."supplier_order_statuses" (
    "order_id" bigint NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "transition"."supplier_order_statuses" OWNER TO "postgres";


ALTER TABLE "transition"."supplier_order_statuses" ALTER COLUMN "order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."supplier_order_statuses_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."supplier_orders" (
    "id" integer DEFAULT "nextval"('"staging"."supplier_orders_id_seq"'::"regclass") NOT NULL,
    "location_id" integer NOT NULL,
    "supplier_id" integer NOT NULL,
    "status_id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "transition"."supplier_orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."suppliers" (
    "id" integer DEFAULT "nextval"('"staging"."suppliers_id_seq"'::"regclass") NOT NULL,
    "location_id" integer NOT NULL,
    "name" character varying(255) NOT NULL,
    "email" character varying(255),
    "phone_number" character varying(50),
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "categories" "text"[] NOT NULL,
    "location" "text" NOT NULL
);


ALTER TABLE "transition"."suppliers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."temporary_orders" (
    "cart" "jsonb" NOT NULL,
    "time_created" timestamp with time zone DEFAULT "now"(),
    "time_requested" integer,
    "location_id" integer,
    "temporary_order_id" integer NOT NULL,
    "promotion_id" bigint,
    "first_name" "text",
    "last_name" "text",
    "phone" "text",
    "email" "text"
);


ALTER TABLE "transition"."temporary_orders" OWNER TO "postgres";


COMMENT ON COLUMN "transition"."temporary_orders"."time_requested" IS 'the time is measured in minutes after the temporary order is created';



ALTER TABLE "transition"."temporary_orders" ALTER COLUMN "temporary_order_id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."temporary_orders_temporary_order_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."user_interactions" (
    "id" bigint DEFAULT "nextval"('"staging"."user_interactions_id_seq"'::"regclass") NOT NULL,
    "item_id" integer NOT NULL,
    "customer_id" bigint,
    "interaction_type" "text" NOT NULL,
    "quantity" integer DEFAULT 1,
    "context" "text",
    "rating" double precision,
    "vector_weight" double precision DEFAULT 1.0,
    "interaction_timestamp" timestamp without time zone DEFAULT "now"(),
    "created_at" timestamp without time zone DEFAULT "now"(),
    "cloud_id" bigint
);


ALTER TABLE "transition"."user_interactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."user_settings" (
    "id" integer NOT NULL,
    "user_id" "uuid" NOT NULL,
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "transition"."user_settings" OWNER TO "postgres";


ALTER TABLE "transition"."user_settings" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "transition"."user_settings_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "transition"."user_taste_clouds" (
    "cloud_id" bigint DEFAULT "nextval"('"staging"."user_taste_clouds_cloud_id_seq"'::"regclass") NOT NULL,
    "interaction_ct" integer DEFAULT 0,
    "label" "text" DEFAULT 'auto'::"text",
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "customer_id" bigint
);


ALTER TABLE "transition"."user_taste_clouds" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."user_taste_personalities" (
    "id" bigint DEFAULT "nextval"('"staging"."user_taste_personalities_id_seq"'::"regclass") NOT NULL,
    "personality_name" "text" NOT NULL,
    "description" "text",
    "user_count" integer DEFAULT 0,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "transition"."user_taste_personalities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."user_taste_vectors" (
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "customer_id" bigint NOT NULL
);


ALTER TABLE "transition"."user_taste_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."vector_generation_queue" (
    "entity_id" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "enqueued_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "transition"."vector_generation_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."vector_similarity_cache" (
    "id" bigint DEFAULT "nextval"('"staging"."vector_similarity_cache_id_seq"'::"regclass") NOT NULL,
    "user_id" "text" NOT NULL,
    "item_id" integer NOT NULL,
    "molecular_similarity" double precision,
    "semantic_similarity" double precision,
    "contextual_similarity" double precision,
    "unified_similarity" double precision,
    "context_hash" "text" DEFAULT 'default'::"text",
    "computed_at" timestamp without time zone DEFAULT "now"(),
    "expires_at" timestamp without time zone DEFAULT ("now"() + '00:30:00'::interval)
);


ALTER TABLE "transition"."vector_similarity_cache" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "transition"."work_periods" (
    "work_period_id" integer NOT NULL,
    "start_date" timestamp with time zone NOT NULL,
    "end_date" timestamp with time zone NOT NULL,
    "location_id" integer,
    "is_published" boolean DEFAULT false
);


ALTER TABLE "transition"."work_periods" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "transition"."work_periods_reordered_work_period_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "transition"."work_periods_reordered_work_period_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "transition"."work_periods_reordered_work_period_id_seq" OWNED BY "transition"."work_periods"."work_period_id";



CREATE TABLE IF NOT EXISTS "transition"."zorgo_ingredients" (
    "id" integer DEFAULT "nextval"('"staging"."zorgo_ingredients_id_seq"'::"regclass") NOT NULL,
    "name" character varying(255) NOT NULL
);


ALTER TABLE "transition"."zorgo_ingredients" OWNER TO "postgres";


ALTER TABLE ONLY "pgboss"."job" ATTACH PARTITION "pgboss"."job_common" DEFAULT;



ALTER TABLE ONLY "public"."events" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."events_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."franchise_requests" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."franchise_requests_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."gpu_corrections" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."gpu_corrections_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."item_servings_transactions" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."item_servings_transactions_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."location_component_units" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."location_component_units_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."location_ingredient_units" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."location_ingredient_units_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."order_item_selected_items" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."order_item_selected_items_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."site_secrets" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."site_secrets_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."base_items" ALTER COLUMN "base_item_id" SET DEFAULT "nextval"('"staging"."base_items_base_item_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."component_transactions" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."component_transactions_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."component_types" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."component_types_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."components" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."components_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."ingredient_categories" ALTER COLUMN "category_id" SET DEFAULT "nextval"('"staging"."categories_category_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."ingredients" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."ingredients_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."inventory_transactions" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."inventory_transactions_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."item_rules" ALTER COLUMN "rule_id" SET DEFAULT "nextval"('"staging"."item_rules_rule_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."items" ALTER COLUMN "item_id" SET DEFAULT "nextval"('"staging"."items_item_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."location_components" ALTER COLUMN "location_component_id" SET DEFAULT "nextval"('"staging"."location_components_location_component_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."location_ingredients" ALTER COLUMN "location_ingredient_id" SET DEFAULT "nextval"('"staging"."location_ingredients_location_ingredient_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."locations" ALTER COLUMN "location_id" SET DEFAULT "nextval"('"staging"."locations_location_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."order_item_components" ALTER COLUMN "detail_id" SET DEFAULT "nextval"('"staging"."order_item_details_order_component_modification_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."order_items" ALTER COLUMN "order_item_id" SET DEFAULT "nextval"('"staging"."order_items_order_item_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."order_statuses" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."order_statuses_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."orders" ALTER COLUMN "order_id" SET DEFAULT "nextval"('"staging"."orders_order_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."print_jobs" ALTER COLUMN "print_job_id" SET DEFAULT "nextval"('"staging"."print_jobs_print_job_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."receipt_components" ALTER COLUMN "component_id" SET DEFAULT "nextval"('"staging"."receipt_components_component_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."receipt_layout" ALTER COLUMN "layout_id" SET DEFAULT "nextval"('"staging"."receipt_layout_layout_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."receipt_templates" ALTER COLUMN "template_id" SET DEFAULT "nextval"('"staging"."receipt_templates_template_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."rule_components" ALTER COLUMN "option_id" SET DEFAULT "nextval"('"staging"."item_rule_options_option_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."supplier_order_items" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."supplier_order_items_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."supplier_orders" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."supplier_orders_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."suppliers" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."suppliers_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."user_interactions" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."user_interactions_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."user_taste_clouds" ALTER COLUMN "cloud_id" SET DEFAULT "nextval"('"staging"."user_taste_clouds_cloud_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."user_taste_personalities" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."user_taste_personalities_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."vector_similarity_cache" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."vector_similarity_cache_id_seq"'::"regclass");



ALTER TABLE ONLY "staging"."zorgo_ingredients" ALTER COLUMN "id" SET DEFAULT "nextval"('"staging"."zorgo_ingredients_id_seq"'::"regclass");



ALTER TABLE ONLY "transition"."work_periods" ALTER COLUMN "work_period_id" SET DEFAULT "nextval"('"transition"."work_periods_reordered_work_period_id_seq"'::"regclass");



ALTER TABLE ONLY "acquisition"."franchise_eligibility_queries"
    ADD CONSTRAINT "franchise_eligibility_queries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "pgboss"."bam"
    ADD CONSTRAINT "bam_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "pgboss"."job"
    ADD CONSTRAINT "job_pkey" PRIMARY KEY ("name", "id");



ALTER TABLE ONLY "pgboss"."job_common"
    ADD CONSTRAINT "job_common_pkey" PRIMARY KEY ("name", "id");



ALTER TABLE ONLY "pgboss"."queue"
    ADD CONSTRAINT "queue_pkey" PRIMARY KEY ("name");



ALTER TABLE ONLY "pgboss"."schedule"
    ADD CONSTRAINT "schedule_pkey" PRIMARY KEY ("name", "key");



ALTER TABLE ONLY "pgboss"."subscription"
    ADD CONSTRAINT "subscription_pkey" PRIMARY KEY ("event", "name");



ALTER TABLE ONLY "pgboss"."version"
    ADD CONSTRAINT "version_pkey" PRIMARY KEY ("version");



ALTER TABLE ONLY "pgboss"."warning"
    ADD CONSTRAINT "warning_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_alerts"
    ADD CONSTRAINT "agent_alerts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."agent_skill_config"
    ADD CONSTRAINT "agent_skill_config_pkey" PRIMARY KEY ("franchise_id", "skill_id");



ALTER TABLE ONLY "public"."api_keys"
    ADD CONSTRAINT "api_keys_key_value_key" UNIQUE ("key_value");



ALTER TABLE ONLY "public"."api_keys"
    ADD CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."base_items"
    ADD CONSTRAINT "base_items_base_item_id_key" UNIQUE ("base_item_id");



ALTER TABLE ONLY "public"."base_items"
    ADD CONSTRAINT "base_items_pkey" PRIMARY KEY ("base_item_id");



ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_category_id_key" UNIQUE ("category_id");



ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "public"."charge_statuses"
    ADD CONSTRAINT "charge_statuses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."charges"
    ADD CONSTRAINT "charges_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."component_preparation"
    ADD CONSTRAINT "component_preparation_pkey" PRIMARY KEY ("component_preparation_event_id");



ALTER TABLE ONLY "public"."component_quantity_behaviors"
    ADD CONSTRAINT "component_quantity_behaviors_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."component_types"
    ADD CONSTRAINT "component_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."components"
    ADD CONSTRAINT "components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."container_types"
    ADD CONSTRAINT "container_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."containers"
    ADD CONSTRAINT "containers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."customer_behavior_traits"
    ADD CONSTRAINT "customer_behavior_traits_pkey" PRIMARY KEY ("franchise_id", "customer_id");



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_phone_number_key" UNIQUE ("phone_number");



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "public"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."dashboard_widgets"
    ADD CONSTRAINT "dashboard_widgets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."device_activation_requests"
    ADD CONSTRAINT "device_activation_requests_activation_code_key" UNIQUE ("activation_code");



ALTER TABLE ONLY "public"."device_activation_requests"
    ADD CONSTRAINT "device_activation_requests_pkey" PRIMARY KEY ("request_id");



ALTER TABLE ONLY "public"."device_errors"
    ADD CONSTRAINT "device_errors_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."device_health"
    ADD CONSTRAINT "device_health_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."device_locations"
    ADD CONSTRAINT "device_locations_pkey" PRIMARY KEY ("device_id", "location_id");



ALTER TABLE ONLY "public"."device_settings"
    ADD CONSTRAINT "device_settings_pkey" PRIMARY KEY ("device_id");



ALTER TABLE ONLY "public"."device_types"
    ADD CONSTRAINT "device_types_pkey" PRIMARY KEY ("device_type_id");



ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_pkey" PRIMARY KEY ("device_id");



ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_serial_number_key" UNIQUE ("android_id");



ALTER TABLE ONLY "public"."diagnostic_commands"
    ADD CONSTRAINT "diagnostic_commands_pkey" PRIMARY KEY ("command_id");



ALTER TABLE ONLY "public"."diagnostic_orders"
    ADD CONSTRAINT "diagnostic_orders_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "public"."diagnostic_runs"
    ADD CONSTRAINT "diagnostic_runs_pkey" PRIMARY KEY ("run_id");



ALTER TABLE ONLY "public"."drawer_sessions"
    ADD CONSTRAINT "drawer_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."drawer_transactions"
    ADD CONSTRAINT "drawer_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."employee_timeclock"
    ADD CONSTRAINT "employee_timeclock_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."employees"
    ADD CONSTRAINT "employees_pkey" PRIMARY KEY ("employee_id");



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fndds_ingredients"
    ADD CONSTRAINT "fndds_ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."franchise_branding"
    ADD CONSTRAINT "franchise_designs_franchise_id_unique" UNIQUE ("franchise_id");



ALTER TABLE ONLY "public"."franchise_branding"
    ADD CONSTRAINT "franchise_designs_pkey" PRIMARY KEY ("design_id");



ALTER TABLE ONLY "public"."franchise_feature_config"
    ADD CONSTRAINT "franchise_feature_config_franchise_id_feature_key" UNIQUE ("franchise_id", "feature");



ALTER TABLE ONLY "public"."franchise_feature_config"
    ADD CONSTRAINT "franchise_feature_config_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."franchise_info"
    ADD CONSTRAINT "franchise_info_pkey" PRIMARY KEY ("franchise_id");



ALTER TABLE ONLY "public"."franchise_marketing"
    ADD CONSTRAINT "franchise_marketing_pkey" PRIMARY KEY ("franchise_id");



ALTER TABLE ONLY "public"."franchise_requests"
    ADD CONSTRAINT "franchise_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."franchises"
    ADD CONSTRAINT "franchises_franchise_id_key" UNIQUE ("franchise_id");



ALTER TABLE ONLY "public"."franchises"
    ADD CONSTRAINT "franchises_pkey" PRIMARY KEY ("franchise_id");



ALTER TABLE ONLY "public"."gpu_corrections"
    ADD CONSTRAINT "gpu_corrections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."health"
    ADD CONSTRAINT "health_pkey" PRIMARY KEY ("device_id");



ALTER TABLE ONLY "public"."ingredient_categories"
    ADD CONSTRAINT "ingredient_categories_pkey" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "public"."ingredients"
    ADD CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."integration_connections"
    ADD CONSTRAINT "integration_connections_franchise_id_provider_key" UNIQUE ("franchise_id", "provider");



ALTER TABLE ONLY "public"."integration_connections"
    ADD CONSTRAINT "integration_connections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."integration_orders"
    ADD CONSTRAINT "integration_orders_order_id_provider_key" UNIQUE ("order_id", "provider");



ALTER TABLE ONLY "public"."integration_orders"
    ADD CONSTRAINT "integration_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."interactions"
    ADD CONSTRAINT "interactions_pkey" PRIMARY KEY ("event_id");



ALTER TABLE ONLY "public"."inventory_observations"
    ADD CONSTRAINT "inventory_observations_pkey" PRIMARY KEY ("inventory_observation_id");



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."item_components"
    ADD CONSTRAINT "item_components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."item_rules"
    ADD CONSTRAINT "item_rules_duplicate_pkey" PRIMARY KEY ("rule_id");



ALTER TABLE ONLY "public"."item_servings_transactions"
    ADD CONSTRAINT "item_servings_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."item_statuses"
    ADD CONSTRAINT "item_statuses_pkey" PRIMARY KEY ("status_id");



ALTER TABLE ONLY "public"."items"
    ADD CONSTRAINT "items_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "public"."leads"
    ADD CONSTRAINT "leads_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."leads"
    ADD CONSTRAINT "leads_place_id_key" UNIQUE ("place_id");



ALTER TABLE ONLY "public"."live_component_ingredient_covariance_entries"
    ADD CONSTRAINT "live_component_ingredient_covariance_entries_pkey" PRIMARY KEY ("component_ingredient_covariance_entry_id");



ALTER TABLE ONLY "public"."live_component_ingredient_covariance_matrices"
    ADD CONSTRAINT "live_component_ingredient_covariance_matrices_pkey" PRIMARY KEY ("component_ingredient_covariance_matrix_id");



ALTER TABLE ONLY "public"."live_component_ingredients"
    ADD CONSTRAINT "live_component_ingredients_pkey" PRIMARY KEY ("component_ingredient_id");



ALTER TABLE ONLY "public"."live_item_components"
    ADD CONSTRAINT "live_item_components_pkey" PRIMARY KEY ("item_component_id");



ALTER TABLE ONLY "public"."location_closures"
    ADD CONSTRAINT "location_closures_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."location_component_units"
    ADD CONSTRAINT "location_component_units_parent_name_key" UNIQUE ("location_component_id", "name");



ALTER TABLE ONLY "public"."location_component_units"
    ADD CONSTRAINT "location_component_units_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."location_component_units"
    ADD CONSTRAINT "location_component_units_unique" UNIQUE ("location_component_id", "name");



ALTER TABLE ONLY "public"."location_components"
    ADD CONSTRAINT "location_components_pkey" PRIMARY KEY ("location_component_id");



ALTER TABLE ONLY "public"."location_ingredient_units"
    ADD CONSTRAINT "location_ingredient_units_parent_name_key" UNIQUE ("location_ingredient_id", "name");



ALTER TABLE ONLY "public"."location_ingredient_units"
    ADD CONSTRAINT "location_ingredient_units_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."location_ingredient_units"
    ADD CONSTRAINT "location_ingredient_units_unique" UNIQUE ("location_ingredient_id", "name");



ALTER TABLE ONLY "public"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_pkey" PRIMARY KEY ("location_ingredient_id");



ALTER TABLE ONLY "public"."location_integrations"
    ADD CONSTRAINT "location_integrations_location_id_provider_key" UNIQUE ("location_id", "provider");



ALTER TABLE ONLY "public"."location_integrations"
    ADD CONSTRAINT "location_integrations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."location_tables"
    ADD CONSTRAINT "location_tables_pkey" PRIMARY KEY ("location_id", "table_number");



ALTER TABLE ONLY "public"."locations"
    ADD CONSTRAINT "locations_pkey" PRIMARY KEY ("location_id");



ALTER TABLE ONLY "public"."marketing_consent"
    ADD CONSTRAINT "marketing_consent_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."marketing_consent"
    ADD CONSTRAINT "marketing_consent_unique" UNIQUE ("franchise_id", "customer_id", "channel");



ALTER TABLE ONLY "public"."metrics"
    ADD CONSTRAINT "metrics_pkey" PRIMARY KEY ("metric_id");



ALTER TABLE ONLY "public"."permissions"
    ADD CONSTRAINT "my_permissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_item_components"
    ADD CONSTRAINT "order_item_components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_item_selected_components"
    ADD CONSTRAINT "order_item_selected_components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_item_selected_items"
    ADD CONSTRAINT "order_item_selected_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("order_item_id");



ALTER TABLE ONLY "public"."order_methods"
    ADD CONSTRAINT "order_methods_pkey" PRIMARY KEY ("method_id");



ALTER TABLE ONLY "public"."order_statuses"
    ADD CONSTRAINT "order_statuses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_types"
    ADD CONSTRAINT "order_types_pkey" PRIMARY KEY ("order_type_id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "public"."outbound_messages"
    ADD CONSTRAINT "outbound_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."personal_marketer_runs"
    ADD CONSTRAINT "personal_marketer_runs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."print_jobs"
    ADD CONSTRAINT "print_jobs_pkey" PRIMARY KEY ("print_job_id");



ALTER TABLE ONLY "public"."printer_specs"
    ADD CONSTRAINT "printer_specs_pkey" PRIMARY KEY ("printer_id");



ALTER TABLE ONLY "public"."promotion_types"
    ADD CONSTRAINT "promotion_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "promotions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."receipt_components"
    ADD CONSTRAINT "receipt_components_pkey" PRIMARY KEY ("component_id");



ALTER TABLE ONLY "public"."receipt_layout"
    ADD CONSTRAINT "receipt_layout_pkey" PRIMARY KEY ("layout_id");



ALTER TABLE ONLY "public"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_pkey" PRIMARY KEY ("template_id");



ALTER TABLE ONLY "public"."receipts"
    ADD CONSTRAINT "receipts_franchise_id_type_key" UNIQUE ("franchise_id", "type");



ALTER TABLE ONLY "public"."receipts"
    ADD CONSTRAINT "receipts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."requests"
    ADD CONSTRAINT "requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."requests"
    ADD CONSTRAINT "requests_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."rule_components"
    ADD CONSTRAINT "rule_components_duplicate_pkey" PRIMARY KEY ("option_id");



ALTER TABLE ONLY "public"."rule_items"
    ADD CONSTRAINT "rule_items_pkey" PRIMARY KEY ("option_id");



ALTER TABLE ONLY "public"."sales_blocks"
    ADD CONSTRAINT "sales_blocks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."serving_size_transactions"
    ADD CONSTRAINT "serving_size_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."shift_statuses"
    ADD CONSTRAINT "shift_statuses_pkey" PRIMARY KEY ("shift_status_id");



ALTER TABLE ONLY "public"."shifts"
    ADD CONSTRAINT "shifts_pkey" PRIMARY KEY ("shift_id");



ALTER TABLE ONLY "public"."shortened_urls"
    ADD CONSTRAINT "shortened_urls_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."site_secrets"
    ADD CONSTRAINT "site_secrets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."supplier_order_statuses"
    ADD CONSTRAINT "supplier_order_statuses_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "public"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_id_key" UNIQUE ("id");



ALTER TABLE ONLY "public"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."suppliers"
    ADD CONSTRAINT "suppliers_id_key" UNIQUE ("id");



ALTER TABLE ONLY "public"."suppliers"
    ADD CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."usage_vectors"
    ADD CONSTRAINT "uq_usage_vector_ref" UNIQUE ("location_id", "reference_type", "reference_id");



ALTER TABLE ONLY "public"."usage_vectors"
    ADD CONSTRAINT "usage_vectors_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_id_key" UNIQUE ("id");



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."visibility_condition_group_assignments"
    ADD CONSTRAINT "visibility_condition_group_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."visibility_condition_groups"
    ADD CONSTRAINT "visibility_condition_groups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."wastage"
    ADD CONSTRAINT "wastage_pkey" PRIMARY KEY ("wastage_event_id");



ALTER TABLE ONLY "public"."work_periods"
    ADD CONSTRAINT "work_periods_pkey" PRIMARY KEY ("work_period_id");



ALTER TABLE ONLY "public"."work_periods"
    ADD CONSTRAINT "work_periods_work_period_id_key" UNIQUE ("work_period_id");



ALTER TABLE ONLY "public"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_id_key" UNIQUE ("id");



ALTER TABLE ONLY "public"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."item_statuses"
    ADD CONSTRAINT "_status_item_pkey" PRIMARY KEY ("status_id");



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_pkey" PRIMARY KEY ("base_item_id");



ALTER TABLE ONLY "staging"."categories"
    ADD CONSTRAINT "categories_category_id_key" UNIQUE ("category_id");



ALTER TABLE ONLY "staging"."ingredient_categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "staging"."categories"
    ADD CONSTRAINT "categories_pkey1" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "staging"."component_containers"
    ADD CONSTRAINT "component_containers_pkey" PRIMARY KEY ("component_id", "container_id");



ALTER TABLE ONLY "staging"."component_ingredients"
    ADD CONSTRAINT "component_ingredients_pkey" PRIMARY KEY ("component_id", "ingredient_id");



ALTER TABLE ONLY "staging"."component_transactions"
    ADD CONSTRAINT "component_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."component_types"
    ADD CONSTRAINT "component_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."component_types"
    ADD CONSTRAINT "component_types_type_name_key" UNIQUE ("type_name");



ALTER TABLE ONLY "staging"."components"
    ADD CONSTRAINT "components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."container_types"
    ADD CONSTRAINT "container_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."containers"
    ADD CONSTRAINT "containers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "staging"."dashboard_widgets"
    ADD CONSTRAINT "dashboard_widgets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."employee_roles"
    ADD CONSTRAINT "employee_roles_pkey" PRIMARY KEY ("role_id");



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_employee_shift_id_key" UNIQUE ("employee_shift_id");



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_pkey" PRIMARY KEY ("employee_shift_id");



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_employee_id_key" UNIQUE ("employee_id");



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_pkey" PRIMARY KEY ("employee_id");



ALTER TABLE ONLY "staging"."franchises"
    ADD CONSTRAINT "franchise_pkey" PRIMARY KEY ("franchise_id");



ALTER TABLE ONLY "staging"."franchises"
    ADD CONSTRAINT "franchises_franchise_id_key" UNIQUE ("franchise_id");



ALTER TABLE ONLY "staging"."ingredient_constituents"
    ADD CONSTRAINT "ingredient_constituents_pkey" PRIMARY KEY ("processed_ingredient_id", "constituent_ingredient_id");



ALTER TABLE ONLY "staging"."ingredient_metadata"
    ADD CONSTRAINT "ingredient_metadata_pkey" PRIMARY KEY ("ingredient_name");



ALTER TABLE ONLY "staging"."ingredient_vectors"
    ADD CONSTRAINT "ingredient_vectors_pkey" PRIMARY KEY ("ingredient_name");



ALTER TABLE ONLY "staging"."ingredients"
    ADD CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."inventory_transaction_types"
    ADD CONSTRAINT "inventory_transaction_types_pkey" PRIMARY KEY ("transaction_id");



ALTER TABLE ONLY "staging"."ingredient_transactions"
    ADD CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("inventory_transaction_id");



ALTER TABLE ONLY "staging"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_pkey1" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."item_components"
    ADD CONSTRAINT "item_components_pkey" PRIMARY KEY ("item_id", "component_id");



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "item_flavor_vectors_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "staging"."item_rules"
    ADD CONSTRAINT "item_rules_pkey" PRIMARY KEY ("rule_id");



ALTER TABLE ONLY "staging"."items"
    ADD CONSTRAINT "items_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "staging"."location_components"
    ADD CONSTRAINT "location_components_pkey" PRIMARY KEY ("location_component_id");



ALTER TABLE ONLY "staging"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_pkey" PRIMARY KEY ("location_ingredient_id");



ALTER TABLE ONLY "staging"."locations"
    ADD CONSTRAINT "locations_pkey" PRIMARY KEY ("location_id");



ALTER TABLE ONLY "staging"."order_item_components"
    ADD CONSTRAINT "order_item_details_pkey" PRIMARY KEY ("detail_id");



ALTER TABLE ONLY "staging"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("order_item_id");



ALTER TABLE ONLY "staging"."order_methods"
    ADD CONSTRAINT "order_methods_pkey" PRIMARY KEY ("method_id");



ALTER TABLE ONLY "staging"."order_statuses"
    ADD CONSTRAINT "order_statuses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."order_statuses"
    ADD CONSTRAINT "order_statuses_status_name_key" UNIQUE ("status_name");



ALTER TABLE ONLY "staging"."order_types"
    ADD CONSTRAINT "order_types_pkey" PRIMARY KEY ("order_type_id");



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "staging"."print_jobs"
    ADD CONSTRAINT "print_jobs_pkey" PRIMARY KEY ("print_job_id");



ALTER TABLE ONLY "staging"."promotion_types"
    ADD CONSTRAINT "promotion_types_name_key" UNIQUE ("name");



ALTER TABLE ONLY "staging"."promotion_types"
    ADD CONSTRAINT "promotion_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."promotions"
    ADD CONSTRAINT "promotions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."promotions"
    ADD CONSTRAINT "promotions_promo_code_key" UNIQUE ("promo_code");



ALTER TABLE ONLY "staging"."receipt_components"
    ADD CONSTRAINT "receipt_components_component_type_key" UNIQUE ("component_type");



ALTER TABLE ONLY "staging"."receipt_components"
    ADD CONSTRAINT "receipt_components_pkey" PRIMARY KEY ("component_id");



ALTER TABLE ONLY "staging"."receipt_layout"
    ADD CONSTRAINT "receipt_layout_pkey" PRIMARY KEY ("layout_id");



ALTER TABLE ONLY "staging"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_franchise_id_purpose_key" UNIQUE ("franchise_id", "purpose");



ALTER TABLE ONLY "staging"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_pkey" PRIMARY KEY ("template_id");



ALTER TABLE ONLY "staging"."recommendation_computation_queue"
    ADD CONSTRAINT "recommendation_computation_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "shift_blocks_index_time_start_key" UNIQUE ("start_date");



ALTER TABLE ONLY "staging"."shift_statuses"
    ADD CONSTRAINT "shift_statuses_pkey" PRIMARY KEY ("shift_status_id");



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_pkey" PRIMARY KEY ("shift_id");



ALTER TABLE ONLY "staging"."spatial_ref_sys"
    ADD CONSTRAINT "spatial_ref_sys_pkey" PRIMARY KEY ("srid");



ALTER TABLE ONLY "staging"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."supplier_order_statuses"
    ADD CONSTRAINT "supplier_order_statuses_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."suppliers"
    ADD CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_pkey" PRIMARY KEY ("temporary_order_id");



ALTER TABLE ONLY "staging"."ingredient_vectors"
    ADD CONSTRAINT "uq_ingredient_name" UNIQUE ("ingredient_name");



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."user_settings"
    ADD CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "staging"."user_taste_clouds"
    ADD CONSTRAINT "user_taste_clouds_pkey" PRIMARY KEY ("cloud_id");



ALTER TABLE ONLY "staging"."user_taste_personalities"
    ADD CONSTRAINT "user_taste_personalities_personality_name_key" UNIQUE ("personality_name");



ALTER TABLE ONLY "staging"."user_taste_personalities"
    ADD CONSTRAINT "user_taste_personalities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."user_taste_vectors"
    ADD CONSTRAINT "user_taste_vectors_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "staging"."vector_generation_queue"
    ADD CONSTRAINT "vector_generation_queue_pkey" PRIMARY KEY ("entity_type", "entity_id");



ALTER TABLE ONLY "staging"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "staging"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_user_id_item_id_context_hash_key" UNIQUE ("user_id", "item_id", "context_hash");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "work_periods_pkey" PRIMARY KEY ("work_period_id");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "work_periods_work_period_id_key" UNIQUE ("work_period_id");



ALTER TABLE ONLY "staging"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_name_key" UNIQUE ("name");



ALTER TABLE ONLY "staging"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."base_items"
    ADD CONSTRAINT "base_items_pkey" PRIMARY KEY ("base_item_id");



ALTER TABLE ONLY "transition"."bundled_items"
    ADD CONSTRAINT "bundled_items_bundle_id_included_item_id_key" UNIQUE ("bundle_id", "included_item_id");



ALTER TABLE ONLY "transition"."bundled_items"
    ADD CONSTRAINT "bundled_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."bundles"
    ADD CONSTRAINT "bundles_pkey" PRIMARY KEY ("bundle_id");



ALTER TABLE ONLY "transition"."categories"
    ADD CONSTRAINT "categories_category_id_key" UNIQUE ("category_id");



ALTER TABLE ONLY "transition"."categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "transition"."component_containers"
    ADD CONSTRAINT "component_containers_pkey" PRIMARY KEY ("component_id", "container_id");



ALTER TABLE ONLY "transition"."component_ingredients"
    ADD CONSTRAINT "component_ingredients_pkey" PRIMARY KEY ("component_id", "ingredient_id");



ALTER TABLE ONLY "transition"."component_transactions"
    ADD CONSTRAINT "component_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."component_types"
    ADD CONSTRAINT "component_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."component_types"
    ADD CONSTRAINT "component_types_type_name_key" UNIQUE ("type_name");



ALTER TABLE ONLY "transition"."components"
    ADD CONSTRAINT "components_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."container_types"
    ADD CONSTRAINT "container_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."containers"
    ADD CONSTRAINT "containers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."contextual_update_queue"
    ADD CONSTRAINT "contextual_update_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "transition"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "transition"."dashboard_widgets"
    ADD CONSTRAINT "dashboard_widgets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."employee_role_assignments"
    ADD CONSTRAINT "employee_role_assignments_pkey" PRIMARY KEY ("assignment_id");



ALTER TABLE ONLY "transition"."employee_roles"
    ADD CONSTRAINT "employee_roles_pkey" PRIMARY KEY ("role_id");



ALTER TABLE ONLY "transition"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_employee_shift_id_key" UNIQUE ("employee_shift_id");



ALTER TABLE ONLY "transition"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_pkey" PRIMARY KEY ("employee_shift_id");



ALTER TABLE ONLY "transition"."employees"
    ADD CONSTRAINT "employees_employee_id_key" UNIQUE ("employee_id");



ALTER TABLE ONLY "transition"."employees"
    ADD CONSTRAINT "employees_pkey" PRIMARY KEY ("employee_id");



ALTER TABLE ONLY "transition"."franchises"
    ADD CONSTRAINT "franchises_franchise_id_key" UNIQUE ("franchise_id");



ALTER TABLE ONLY "transition"."franchises"
    ADD CONSTRAINT "franchises_pkey" PRIMARY KEY ("franchise_id");



ALTER TABLE ONLY "transition"."ingredient_categories"
    ADD CONSTRAINT "ingredient_categories_pkey" PRIMARY KEY ("category_id");



ALTER TABLE ONLY "transition"."ingredient_constituents"
    ADD CONSTRAINT "ingredient_constituents_pkey" PRIMARY KEY ("processed_ingredient_id", "constituent_ingredient_id");



ALTER TABLE ONLY "transition"."ingredient_metadata"
    ADD CONSTRAINT "ingredient_metadata_pkey" PRIMARY KEY ("ingredient_name");



ALTER TABLE ONLY "transition"."ingredient_transactions"
    ADD CONSTRAINT "ingredient_transactions_pkey" PRIMARY KEY ("inventory_transaction_id");



ALTER TABLE ONLY "transition"."ingredient_vectors"
    ADD CONSTRAINT "ingredient_vectors_ingredient_name_key" UNIQUE ("ingredient_name");



ALTER TABLE ONLY "transition"."ingredient_vectors"
    ADD CONSTRAINT "ingredient_vectors_pkey" PRIMARY KEY ("ingredient_name");



ALTER TABLE ONLY "transition"."ingredients"
    ADD CONSTRAINT "ingredients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."inventory_transaction_types"
    ADD CONSTRAINT "inventory_transaction_types_pkey" PRIMARY KEY ("transaction_id");



ALTER TABLE ONLY "transition"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."item_components"
    ADD CONSTRAINT "item_components_pkey" PRIMARY KEY ("item_id", "component_id");



ALTER TABLE ONLY "transition"."item_flavor_vectors"
    ADD CONSTRAINT "item_flavor_vectors_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "transition"."item_rule_options"
    ADD CONSTRAINT "item_rule_options_pkey" PRIMARY KEY ("option_id");



ALTER TABLE ONLY "transition"."item_rules"
    ADD CONSTRAINT "item_rules_pkey" PRIMARY KEY ("rule_id");



ALTER TABLE ONLY "transition"."item_statuses"
    ADD CONSTRAINT "item_statuses_pkey" PRIMARY KEY ("status_id");



ALTER TABLE ONLY "transition"."items"
    ADD CONSTRAINT "items_pkey" PRIMARY KEY ("item_id");



ALTER TABLE ONLY "transition"."location_components"
    ADD CONSTRAINT "location_components_pkey" PRIMARY KEY ("location_component_id");



ALTER TABLE ONLY "transition"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_pkey" PRIMARY KEY ("location_ingredient_id");



ALTER TABLE ONLY "transition"."locations"
    ADD CONSTRAINT "locations_pkey" PRIMARY KEY ("location_id");



ALTER TABLE ONLY "transition"."order_item_details"
    ADD CONSTRAINT "order_item_details_pkey" PRIMARY KEY ("detail_id");



ALTER TABLE ONLY "transition"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("order_item_id");



ALTER TABLE ONLY "transition"."order_methods"
    ADD CONSTRAINT "order_methods_pkey" PRIMARY KEY ("method_id");



ALTER TABLE ONLY "transition"."order_statuses"
    ADD CONSTRAINT "order_statuses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."order_statuses"
    ADD CONSTRAINT "order_statuses_status_name_key" UNIQUE ("status_name");



ALTER TABLE ONLY "transition"."order_types"
    ADD CONSTRAINT "order_types_pkey" PRIMARY KEY ("order_type_id");



ALTER TABLE ONLY "transition"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "transition"."print_jobs"
    ADD CONSTRAINT "print_jobs_pkey" PRIMARY KEY ("print_job_id");



ALTER TABLE ONLY "transition"."promotion_types"
    ADD CONSTRAINT "promotion_types_name_key" UNIQUE ("name");



ALTER TABLE ONLY "transition"."promotion_types"
    ADD CONSTRAINT "promotion_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."promotions"
    ADD CONSTRAINT "promotions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."promotions"
    ADD CONSTRAINT "promotions_promo_code_key" UNIQUE ("promo_code");



ALTER TABLE ONLY "transition"."receipt_components"
    ADD CONSTRAINT "receipt_components_component_type_key" UNIQUE ("component_type");



ALTER TABLE ONLY "transition"."receipt_components"
    ADD CONSTRAINT "receipt_components_pkey" PRIMARY KEY ("component_id");



ALTER TABLE ONLY "transition"."receipt_layout"
    ADD CONSTRAINT "receipt_layout_pkey" PRIMARY KEY ("layout_id");



ALTER TABLE ONLY "transition"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_franchise_id_purpose_key" UNIQUE ("franchise_id", "purpose");



ALTER TABLE ONLY "transition"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_pkey" PRIMARY KEY ("template_id");



ALTER TABLE ONLY "transition"."recommendation_computation_queue"
    ADD CONSTRAINT "recommendation_computation_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."shift_statuses"
    ADD CONSTRAINT "shift_statuses_pkey" PRIMARY KEY ("shift_status_id");



ALTER TABLE ONLY "transition"."shifts"
    ADD CONSTRAINT "shifts_pkey" PRIMARY KEY ("shift_id");



ALTER TABLE ONLY "transition"."spatial_ref_sys"
    ADD CONSTRAINT "spatial_ref_sys_pkey" PRIMARY KEY ("srid");



ALTER TABLE ONLY "transition"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."supplier_order_statuses"
    ADD CONSTRAINT "supplier_order_statuses_pkey" PRIMARY KEY ("order_id");



ALTER TABLE ONLY "transition"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."suppliers"
    ADD CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_pkey" PRIMARY KEY ("temporary_order_id");



ALTER TABLE ONLY "transition"."user_interactions"
    ADD CONSTRAINT "user_interactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."user_settings"
    ADD CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "transition"."user_taste_clouds"
    ADD CONSTRAINT "user_taste_clouds_pkey" PRIMARY KEY ("cloud_id");



ALTER TABLE ONLY "transition"."user_taste_personalities"
    ADD CONSTRAINT "user_taste_personalities_personality_name_key" UNIQUE ("personality_name");



ALTER TABLE ONLY "transition"."user_taste_personalities"
    ADD CONSTRAINT "user_taste_personalities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."user_taste_vectors"
    ADD CONSTRAINT "user_taste_vectors_pkey" PRIMARY KEY ("customer_id");



ALTER TABLE ONLY "transition"."vector_generation_queue"
    ADD CONSTRAINT "vector_generation_queue_pkey" PRIMARY KEY ("entity_type", "entity_id");



ALTER TABLE ONLY "transition"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "transition"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_user_id_item_id_context_hash_key" UNIQUE ("user_id", "item_id", "context_hash");



ALTER TABLE ONLY "transition"."work_periods"
    ADD CONSTRAINT "work_periods_reordered_pkey" PRIMARY KEY ("work_period_id");



ALTER TABLE ONLY "transition"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_name_key" UNIQUE ("name");



ALTER TABLE ONLY "transition"."zorgo_ingredients"
    ADD CONSTRAINT "zorgo_ingredients_pkey" PRIMARY KEY ("id");



CREATE UNIQUE INDEX "franchise_eligibility_queries_place_id_key" ON "acquisition"."franchise_eligibility_queries" USING "btree" ("place_id") WHERE ("place_id" IS NOT NULL);



CREATE UNIQUE INDEX "job_common_i1" ON "pgboss"."job_common" USING "btree" ("name", COALESCE("singleton_key", ''::"text")) WHERE (("state" = 'created'::"pgboss"."job_state") AND ("policy" = 'short'::"text"));



CREATE UNIQUE INDEX "job_common_i2" ON "pgboss"."job_common" USING "btree" ("name", COALESCE("singleton_key", ''::"text")) WHERE (("state" = 'active'::"pgboss"."job_state") AND ("policy" = 'singleton'::"text"));



CREATE UNIQUE INDEX "job_common_i3" ON "pgboss"."job_common" USING "btree" ("name", "state", COALESCE("singleton_key", ''::"text")) WHERE (("state" <= 'active'::"pgboss"."job_state") AND ("policy" = 'stately'::"text"));



CREATE UNIQUE INDEX "job_common_i4" ON "pgboss"."job_common" USING "btree" ("name", "singleton_on", COALESCE("singleton_key", ''::"text")) WHERE (("state" <> 'cancelled'::"pgboss"."job_state") AND ("singleton_on" IS NOT NULL));



CREATE INDEX "job_common_i5" ON "pgboss"."job_common" USING "btree" ("name", "start_after") INCLUDE ("priority", "created_on", "id") WHERE ("state" < 'active'::"pgboss"."job_state");



CREATE UNIQUE INDEX "job_common_i6" ON "pgboss"."job_common" USING "btree" ("name", COALESCE("singleton_key", ''::"text")) WHERE (("state" <= 'active'::"pgboss"."job_state") AND ("policy" = 'exclusive'::"text"));



CREATE INDEX "job_common_i7" ON "pgboss"."job_common" USING "btree" ("name", "group_id") WHERE (("state" = 'active'::"pgboss"."job_state") AND ("group_id" IS NOT NULL));



CREATE UNIQUE INDEX "job_common_i8" ON "pgboss"."job_common" USING "btree" ("name", "singleton_key") WHERE (("state" = ANY (ARRAY['active'::"pgboss"."job_state", 'retry'::"pgboss"."job_state", 'failed'::"pgboss"."job_state"])) AND ("policy" = 'key_strict_fifo'::"text"));



CREATE INDEX "warning_i1" ON "pgboss"."warning" USING "btree" ("created_on" DESC);



CREATE INDEX "charges_order_id_idx" ON "public"."charges" USING "btree" ("order_id");



CREATE INDEX "component_preparation_component_time_idx" ON "public"."component_preparation" USING "btree" ("location_id", "component_id", "prepared_at");



CREATE INDEX "component_preparation_location_time_idx" ON "public"."component_preparation" USING "btree" ("location_id", "prepared_at");



CREATE INDEX "covariance_entries_matrix_idx" ON "public"."live_component_ingredient_covariance_entries" USING "btree" ("component_ingredient_covariance_matrix_id");



CREATE INDEX "customer_behavior_traits_last_order_idx" ON "public"."customer_behavior_traits" USING "btree" ("franchise_id", "last_order_at" DESC);



CREATE INDEX "devices_device_id_idx" ON "public"."devices" USING "btree" ("device_id");



CREATE INDEX "events_anonymous_id_idx" ON "public"."events" USING "btree" ("anonymous_id") WHERE ("anonymous_id" IS NOT NULL);



CREATE INDEX "events_customer_id_idx" ON "public"."events" USING "btree" ("customer_id") WHERE ("customer_id" IS NOT NULL);



CREATE INDEX "events_device_created_at_idx" ON "public"."events" USING "btree" ("device_id", "created_at" DESC);



CREATE INDEX "events_errors_idx" ON "public"."events" USING "btree" ("created_at" DESC) WHERE ("severity" = 'error'::"text");



CREATE INDEX "events_franchise_loc_idx" ON "public"."events" USING "btree" ("franchise_id", "location_id", "created_at" DESC);



CREATE INDEX "events_name_created_at_idx" ON "public"."events" USING "btree" ("event_name", "created_at" DESC);



CREATE INDEX "events_order_id_idx" ON "public"."events" USING "btree" ("order_id") WHERE ("order_id" IS NOT NULL);



CREATE INDEX "events_service_idx" ON "public"."events" USING "btree" ("service");



CREATE UNIQUE INDEX "fndds_ingredients_food_seq_ingredient_uidx" ON "public"."fndds_ingredients" USING "btree" ("food_code", "seq_num", "ingredient_code");



CREATE INDEX "gpu_corrections_unit_idx" ON "public"."gpu_corrections" USING "btree" ("unit_kind", "unit_id", "created_at" DESC);



CREATE INDEX "health_franchise_idx" ON "public"."health" USING "btree" ("franchise_id");



CREATE INDEX "health_location_idx" ON "public"."health" USING "btree" ("location_id");



CREATE INDEX "health_platform_idx" ON "public"."health" USING "btree" ("platform");



CREATE INDEX "health_status_idx" ON "public"."health" USING "btree" ("status");



CREATE INDEX "idx_agent_alerts_franchise_status" ON "public"."agent_alerts" USING "btree" ("franchise_id", "status");



CREATE INDEX "idx_api_keys_value" ON "public"."api_keys" USING "btree" ("key_value");



CREATE INDEX "idx_charges_created_at" ON "public"."charges" USING "btree" ("created_at");



CREATE INDEX "idx_charges_payment_method" ON "public"."charges" USING "btree" ("payment_method");



CREATE INDEX "idx_charges_refund_amount" ON "public"."charges" USING "btree" ("refund_amount") WHERE ("refund_amount" IS NOT NULL);



CREATE INDEX "idx_charges_refunded_at" ON "public"."charges" USING "btree" ("refunded_at");



CREATE INDEX "idx_customers_phone_number" ON "public"."customers" USING "btree" ("phone_number");



CREATE INDEX "idx_device_activation_requests_android_id" ON "public"."device_activation_requests" USING "btree" ("android_id");



CREATE INDEX "idx_device_activation_requests_status" ON "public"."device_activation_requests" USING "btree" ("status");



CREATE INDEX "idx_device_health_device_created" ON "public"."device_health" USING "btree" ("device_id", "created_at" DESC);



CREATE INDEX "idx_diagnostic_commands_device_pending" ON "public"."diagnostic_commands" USING "btree" ("device_id", "status", "created_at");



CREATE INDEX "idx_diagnostic_commands_run_id" ON "public"."diagnostic_commands" USING "btree" ("diagnostic_run_id", "created_at");



CREATE INDEX "idx_diagnostic_orders_run_id" ON "public"."diagnostic_orders" USING "btree" ("diagnostic_run_id", "created_at" DESC);



CREATE INDEX "idx_diagnostic_runs_device_id" ON "public"."diagnostic_runs" USING "btree" ("device_id", "created_at" DESC);



CREATE INDEX "idx_drawer_sessions_location_status" ON "public"."drawer_sessions" USING "btree" ("location_id", "status");



CREATE INDEX "idx_employees_email" ON "public"."employees" USING "btree" ("email");



CREATE INDEX "idx_employees_user_id" ON "public"."employees" USING "btree" ("user_id");



CREATE INDEX "idx_fndds_ingredients_food_code" ON "public"."fndds_ingredients" USING "btree" ("food_code");



CREATE INDEX "idx_fndds_ingredients_ingredient_code" ON "public"."fndds_ingredients" USING "btree" ("ingredient_code");



CREATE INDEX "idx_franchise_info_subscription_status" ON "public"."franchise_info" USING "btree" ("subscription_status") WHERE ("subscription_status" <> 'active'::"text");



CREATE INDEX "idx_franchise_requests_created_at" ON "public"."franchise_requests" USING "btree" ("created_at");



CREATE INDEX "idx_franchise_requests_email" ON "public"."franchise_requests" USING "btree" ("email");



CREATE INDEX "idx_franchise_requests_status" ON "public"."franchise_requests" USING "btree" ("status");



CREATE INDEX "idx_interactions_customer_id" ON "public"."interactions" USING "btree" ("customer_id");



CREATE INDEX "idx_interactions_event_name" ON "public"."interactions" USING "btree" ("event_name");



CREATE INDEX "idx_interactions_franchise_event_ts" ON "public"."interactions" USING "btree" ("franchise_id", "event_name", "timestamp");



CREATE INDEX "idx_interactions_franchise_id" ON "public"."interactions" USING "btree" ("franchise_id");



CREATE INDEX "idx_interactions_location_id" ON "public"."interactions" USING "btree" ("location_id");



CREATE INDEX "idx_interactions_project_id" ON "public"."interactions" USING "btree" ("project_id");



CREATE INDEX "idx_interactions_project_time" ON "public"."interactions" USING "btree" ("project_id", "timestamp" DESC);



CREATE INDEX "idx_interactions_properties" ON "public"."interactions" USING "gin" ("properties");



CREATE INDEX "idx_interactions_session_id" ON "public"."interactions" USING "btree" ("session_id");



CREATE INDEX "idx_interactions_timestamp" ON "public"."interactions" USING "btree" ("timestamp");



CREATE INDEX "idx_inv_tx_franchise_time" ON "public"."inventory_transactions" USING "btree" ("franchise_id", "created_at" DESC);



CREATE INDEX "idx_inv_tx_location_time" ON "public"."inventory_transactions" USING "btree" ("location_id", "created_at" DESC);



CREATE INDEX "idx_inv_tx_ref_time" ON "public"."inventory_transactions" USING "btree" ("reference_type", "reference_id", "created_at" DESC);



CREATE INDEX "idx_item_servings_transactions_component" ON "public"."item_servings_transactions" USING "btree" ("component_id", "created_at" DESC);



CREATE INDEX "idx_item_servings_transactions_item" ON "public"."item_servings_transactions" USING "btree" ("item_id", "created_at" DESC);



CREATE INDEX "idx_location_tables_location_id" ON "public"."location_tables" USING "btree" ("location_id");



CREATE INDEX "idx_marketing_consent_lookup" ON "public"."marketing_consent" USING "btree" ("franchise_id", "customer_id", "channel");



CREATE INDEX "idx_marketing_consent_status" ON "public"."marketing_consent" USING "btree" ("franchise_id", "channel", "status");



CREATE INDEX "idx_orders_location_table" ON "public"."orders" USING "btree" ("location_id", "table_number") WHERE ("table_number" IS NOT NULL);



CREATE INDEX "idx_orders_server_id" ON "public"."orders" USING "btree" ("server_id") WHERE ("server_id" IS NOT NULL);



CREATE INDEX "idx_sst_component_ingredient" ON "public"."serving_size_transactions" USING "btree" ("component_id", "ingredient_id", "created_at" DESC);



CREATE INDEX "integration_orders_external_idx" ON "public"."integration_orders" USING "btree" ("provider", "external_order_id");



CREATE INDEX "interactions_customer_id_idx" ON "public"."interactions" USING "btree" ("customer_id");



CREATE INDEX "interactions_location_id_idx" ON "public"."interactions" USING "btree" ("location_id");



CREATE INDEX "inventory_observations_ingredient_time_idx" ON "public"."inventory_observations" USING "btree" ("ingredient_id", "observed_at");



CREATE INDEX "inventory_observations_location_time_idx" ON "public"."inventory_observations" USING "btree" ("location_id", "observed_at");



CREATE INDEX "leads_batch_id_idx" ON "public"."leads" USING "btree" ("batch_id");



CREATE INDEX "leads_block_id_idx" ON "public"."leads" USING "btree" ("block_id");



CREATE INDEX "leads_franchise_id_idx" ON "public"."leads" USING "btree" ("franchise_id");



CREATE INDEX "live_item_components_location_component_idx" ON "public"."live_item_components" USING "btree" ("location_id", "component_id");



CREATE INDEX "location_component_units_lc_idx" ON "public"."location_component_units" USING "btree" ("location_component_id");



CREATE UNIQUE INDEX "location_component_units_one_default" ON "public"."location_component_units" USING "btree" ("location_component_id") WHERE "is_default";



CREATE INDEX "location_ingredient_units_li_idx" ON "public"."location_ingredient_units" USING "btree" ("location_ingredient_id");



CREATE UNIQUE INDEX "location_ingredient_units_one_default" ON "public"."location_ingredient_units" USING "btree" ("location_ingredient_id") WHERE "is_default";



CREATE INDEX "locations_franchise_id_idx" ON "public"."locations" USING "btree" ("franchise_id");



CREATE INDEX "order_item_components_order_item_id_idx" ON "public"."order_item_components" USING "btree" ("order_item_id");



CREATE INDEX "order_item_selected_components_order_item_id_idx" ON "public"."order_item_selected_components" USING "btree" ("order_item_id");



CREATE INDEX "order_item_selected_items_order_item_id_idx" ON "public"."order_item_selected_items" USING "btree" ("order_item_id");



CREATE INDEX "order_items_order_id_idx" ON "public"."order_items" USING "btree" ("order_id");



CREATE INDEX "orders_expired_at_idx" ON "public"."orders" USING "btree" ("expired_at") WHERE ("expired_at" IS NULL);



CREATE INDEX "orders_inventory_deducted_at_idx" ON "public"."orders" USING "btree" ("inventory_deducted_at") WHERE ("inventory_deducted_at" IS NULL);



CREATE INDEX "orders_location_id_time_placed_idx" ON "public"."orders" USING "btree" ("location_id", "time_placed" DESC);



CREATE INDEX "outbound_messages_franchise_customer_sent_idx" ON "public"."outbound_messages" USING "btree" ("franchise_id", "customer_id", "sent_at" DESC);



CREATE UNIQUE INDEX "outbound_messages_provider_message_id_idx" ON "public"."outbound_messages" USING "btree" ("provider_message_id") WHERE ("provider_message_id" IS NOT NULL);



CREATE UNIQUE INDEX "outbound_messages_run_customer_channel_idx" ON "public"."outbound_messages" USING "btree" ("run_id", "customer_id", "channel");



CREATE INDEX "outbound_messages_run_idx" ON "public"."outbound_messages" USING "btree" ("run_id");



CREATE UNIQUE INDEX "permissions_portal_user_unique" ON "public"."permissions" USING "btree" ("user_id") WHERE ("portal_role" IS NOT NULL);



CREATE INDEX "personal_marketer_runs_franchise_created_idx" ON "public"."personal_marketer_runs" USING "btree" ("franchise_id", "created_at" DESC);



CREATE INDEX "personal_marketer_runs_status_idx" ON "public"."personal_marketer_runs" USING "btree" ("status");



CREATE INDEX "rule_components_rule_id_idx" ON "public"."rule_components" USING "btree" ("rule_id");



CREATE INDEX "rule_items_rule_id_idx" ON "public"."rule_items" USING "btree" ("rule_id");



CREATE INDEX "sales_blocks_batch_id_idx" ON "public"."sales_blocks" USING "btree" ("batch_id");



CREATE INDEX "shortened_urls_outbound_idx" ON "public"."shortened_urls" USING "btree" ("outbound_message_id");



CREATE INDEX "shortened_urls_run_idx" ON "public"."shortened_urls" USING "btree" ("run_id");



CREATE UNIQUE INDEX "shortened_urls_slug_key" ON "public"."shortened_urls" USING "btree" ("slug");



CREATE UNIQUE INDEX "site_secrets_franchise_idx" ON "public"."site_secrets" USING "btree" ("franchise_id");



CREATE INDEX "supplier_order_items_ingredient_idx" ON "public"."supplier_order_items" USING "btree" ("ingredient_id");



CREATE INDEX "supplier_order_items_supplier_order_idx" ON "public"."supplier_order_items" USING "btree" ("supplier_order_id");



CREATE INDEX "supplier_orders_location_received_idx" ON "public"."supplier_orders" USING "btree" ("location_id", "received_at");



CREATE INDEX "supplier_orders_supplier_id_idx" ON "public"."supplier_orders" USING "btree" ("supplier_id");



CREATE UNIQUE INDEX "visibility_condition_group_assignments_base_item_idx" ON "public"."visibility_condition_group_assignments" USING "btree" ("visibility_condition_group_id", "base_item_id") WHERE ("base_item_id" IS NOT NULL);



CREATE UNIQUE INDEX "visibility_condition_group_assignments_category_idx" ON "public"."visibility_condition_group_assignments" USING "btree" ("visibility_condition_group_id", "category_id") WHERE ("category_id" IS NOT NULL);



CREATE UNIQUE INDEX "visibility_condition_groups_franchise_platform_name_idx" ON "public"."visibility_condition_groups" USING "btree" ("franchise_id", "platform", "name");



CREATE INDEX "wastage_ingredient_time_idx" ON "public"."wastage" USING "btree" ("ingredient_id", "wasted_at");



CREATE INDEX "wastage_location_time_idx" ON "public"."wastage" USING "btree" ("location_id", "wasted_at");



CREATE INDEX "idx_customers_phone_number" ON "staging"."customers" USING "btree" ("phone_number");



CREATE INDEX "idx_layout_component_id" ON "staging"."receipt_layout" USING "btree" ("component_id");



CREATE INDEX "idx_layout_template_id" ON "staging"."receipt_layout" USING "btree" ("template_id");



CREATE INDEX "idx_metadata_ingredient_id" ON "staging"."ingredient_metadata" USING "btree" ("ingredient_id");



CREATE INDEX "idx_order_items_item_id" ON "staging"."order_items" USING "btree" ("item_id");



CREATE INDEX "idx_orders_customer_time" ON "staging"."orders" USING "btree" ("customer_id", "time_placed");



CREATE INDEX "idx_print_jobs_status" ON "staging"."print_jobs" USING "btree" ("status");



CREATE INDEX "idx_print_jobs_template_id" ON "staging"."print_jobs" USING "btree" ("template_id");



CREATE INDEX "idx_promotions_active" ON "staging"."promotions" USING "btree" ("is_active");



CREATE INDEX "idx_promotions_start_end" ON "staging"."promotions" USING "btree" ("start_date", "end_date");



CREATE INDEX "idx_similarity_cache_expires" ON "staging"."vector_similarity_cache" USING "btree" ("expires_at");



CREATE INDEX "idx_similarity_cache_user_item" ON "staging"."vector_similarity_cache" USING "btree" ("user_id", "item_id");



CREATE INDEX "idx_user_interactions_cloud_id" ON "staging"."user_interactions" USING "btree" ("cloud_id");



CREATE INDEX "idx_user_interactions_item_id" ON "staging"."user_interactions" USING "btree" ("item_id");



CREATE INDEX "customers_phone_number_idx" ON "transition"."customers" USING "btree" ("phone_number");



CREATE INDEX "ingredient_metadata_ingredient_id_idx" ON "transition"."ingredient_metadata" USING "btree" ("ingredient_id");



CREATE INDEX "order_items_item_id_idx" ON "transition"."order_items" USING "btree" ("item_id");



CREATE INDEX "orders_customer_id_time_placed_idx" ON "transition"."orders" USING "btree" ("customer_id", "time_placed");



CREATE INDEX "print_jobs_status_idx" ON "transition"."print_jobs" USING "btree" ("status");



CREATE INDEX "print_jobs_template_id_idx" ON "transition"."print_jobs" USING "btree" ("template_id");



CREATE INDEX "promotions_is_active_idx" ON "transition"."promotions" USING "btree" ("is_active");



CREATE INDEX "promotions_start_date_end_date_idx" ON "transition"."promotions" USING "btree" ("start_date", "end_date");



CREATE INDEX "receipt_layout_component_id_idx" ON "transition"."receipt_layout" USING "btree" ("component_id");



CREATE INDEX "receipt_layout_template_id_idx" ON "transition"."receipt_layout" USING "btree" ("template_id");



CREATE INDEX "user_interactions_cloud_id_idx" ON "transition"."user_interactions" USING "btree" ("cloud_id");



CREATE INDEX "user_interactions_item_id_idx" ON "transition"."user_interactions" USING "btree" ("item_id");



CREATE INDEX "vector_similarity_cache_expires_at_idx" ON "transition"."vector_similarity_cache" USING "btree" ("expires_at");



CREATE INDEX "vector_similarity_cache_user_id_item_id_idx" ON "transition"."vector_similarity_cache" USING "btree" ("user_id", "item_id");



ALTER INDEX "pgboss"."job_pkey" ATTACH PARTITION "pgboss"."job_common_pkey";



CREATE OR REPLACE TRIGGER "franchise_requests_updated_at_trigger" BEFORE UPDATE ON "public"."franchise_requests" FOR EACH ROW EXECUTE FUNCTION "public"."update_franchise_requests_updated_at"();



CREATE OR REPLACE TRIGGER "set_order_item_lineage_defaults" BEFORE INSERT OR UPDATE OF "lineage_code", "version_code", "change_type" ON "public"."order_items" FOR EACH ROW EXECUTE FUNCTION "public"."set_order_item_lineage_defaults"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE INSERT OR UPDATE ON "public"."items" FOR EACH ROW WHEN (("pg_trigger_depth"() = 0)) EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "on_contextual_vector_update" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_ingredient_metadata_update" BEFORE UPDATE ON "staging"."ingredient_metadata" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_ingredient_vector_update" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_item_flavor_vector_update" BEFORE UPDATE ON "staging"."item_flavor_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "on_user_taste_vector_update" BEFORE UPDATE ON "staging"."user_taste_vectors" FOR EACH ROW EXECUTE FUNCTION "extensions"."moddatetime"('updated_at');



CREATE OR REPLACE TRIGGER "trg_queue_user_vector" AFTER INSERT ON "staging"."orders" FOR EACH ROW EXECUTE FUNCTION "staging"."queue_user_vector"();



CREATE OR REPLACE TRIGGER "trg_touch_im" BEFORE UPDATE ON "staging"."ingredient_metadata" FOR EACH ROW EXECUTE FUNCTION "staging"."touch_ingredient_metadata"();



CREATE OR REPLACE TRIGGER "trg_touch_iv" BEFORE UPDATE ON "staging"."ingredient_vectors" FOR EACH ROW EXECUTE FUNCTION "staging"."touch_ingredient_vectors"();



ALTER TABLE ONLY "pgboss"."job_common"
    ADD CONSTRAINT "dlq_fkey" FOREIGN KEY ("dead_letter") REFERENCES "pgboss"."queue"("name") ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED;



ALTER TABLE ONLY "pgboss"."job_common"
    ADD CONSTRAINT "q_fkey" FOREIGN KEY ("name") REFERENCES "pgboss"."queue"("name") ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED;



ALTER TABLE ONLY "pgboss"."queue"
    ADD CONSTRAINT "queue_dead_letter_fkey" FOREIGN KEY ("dead_letter") REFERENCES "pgboss"."queue"("name");



ALTER TABLE ONLY "pgboss"."schedule"
    ADD CONSTRAINT "schedule_name_fkey" FOREIGN KEY ("name") REFERENCES "pgboss"."queue"("name") ON DELETE CASCADE;



ALTER TABLE ONLY "pgboss"."subscription"
    ADD CONSTRAINT "subscription_name_fkey" FOREIGN KEY ("name") REFERENCES "pgboss"."queue"("name") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."api_keys"
    ADD CONSTRAINT "api_keys_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."base_items"
    ADD CONSTRAINT "base_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."base_items"
    ADD CONSTRAINT "base_items_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."base_items"
    ADD CONSTRAINT "base_items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "public"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."charges"
    ADD CONSTRAINT "charges_charge_status_fkey" FOREIGN KEY ("charge_status") REFERENCES "public"."charge_statuses"("id") ON UPDATE CASCADE;



ALTER TABLE ONLY "public"."charges"
    ADD CONSTRAINT "charges_drawer_session_id_fkey" FOREIGN KEY ("drawer_session_id") REFERENCES "public"."drawer_sessions"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."charges"
    ADD CONSTRAINT "charges_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ingredient_categories"
    ADD CONSTRAINT "component_categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."component_containers"
    ADD CONSTRAINT "component_containers_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."component_containers"
    ADD CONSTRAINT "component_containers_container_id_fkey" FOREIGN KEY ("container_id") REFERENCES "public"."containers"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."components"
    ADD CONSTRAINT "components_component_type_id_fkey" FOREIGN KEY ("component_type_id") REFERENCES "public"."component_types"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."components"
    ADD CONSTRAINT "components_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."containers"
    ADD CONSTRAINT "containers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."device_errors"
    ADD CONSTRAINT "device_errors_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."device_errors"
    ADD CONSTRAINT "device_errors_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id");



ALTER TABLE ONLY "public"."device_health"
    ADD CONSTRAINT "device_health_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."device_health"
    ADD CONSTRAINT "device_health_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id");



ALTER TABLE ONLY "public"."device_locations"
    ADD CONSTRAINT "device_locations_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."device_locations"
    ADD CONSTRAINT "device_locations_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."device_settings"
    ADD CONSTRAINT "device_settings_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_device_type_fkey" FOREIGN KEY ("device_type") REFERENCES "public"."device_types"("device_type_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."devices"
    ADD CONSTRAINT "devices_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."diagnostic_commands"
    ADD CONSTRAINT "diagnostic_commands_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."diagnostic_commands"
    ADD CONSTRAINT "diagnostic_commands_diagnostic_run_id_fkey" FOREIGN KEY ("diagnostic_run_id") REFERENCES "public"."diagnostic_runs"("run_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."diagnostic_orders"
    ADD CONSTRAINT "diagnostic_orders_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."diagnostic_orders"
    ADD CONSTRAINT "diagnostic_orders_diagnostic_command_id_fkey" FOREIGN KEY ("diagnostic_command_id") REFERENCES "public"."diagnostic_commands"("command_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."diagnostic_orders"
    ADD CONSTRAINT "diagnostic_orders_diagnostic_run_id_fkey" FOREIGN KEY ("diagnostic_run_id") REFERENCES "public"."diagnostic_runs"("run_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."diagnostic_orders"
    ADD CONSTRAINT "diagnostic_orders_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."diagnostic_runs"
    ADD CONSTRAINT "diagnostic_runs_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."drawer_sessions"
    ADD CONSTRAINT "drawer_sessions_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."drawer_transactions"
    ADD CONSTRAINT "drawer_transactions_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."drawer_sessions"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."employee_timeclock"
    ADD CONSTRAINT "employee_timeclock_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("employee_id") ON UPDATE CASCADE;



ALTER TABLE ONLY "public"."employee_timeclock"
    ADD CONSTRAINT "employee_timeclock_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."employees"
    ADD CONSTRAINT "employees_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."employees"
    ADD CONSTRAINT "employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."receipt_layout"
    ADD CONSTRAINT "fk_component" FOREIGN KEY ("component_id") REFERENCES "public"."receipt_components"("component_id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_component_id" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_components"
    ADD CONSTRAINT "fk_item_components_behavior_id" FOREIGN KEY ("behavior_id") REFERENCES "public"."component_quantity_behaviors"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_components"
    ADD CONSTRAINT "fk_item_components_component_id" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_components"
    ADD CONSTRAINT "fk_item_components_item_id" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."print_jobs"
    ADD CONSTRAINT "fk_print_job_template" FOREIGN KEY ("template_id") REFERENCES "public"."receipt_templates"("template_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."rule_components"
    ADD CONSTRAINT "fk_rule_components_behavior_id" FOREIGN KEY ("behavior_id") REFERENCES "public"."component_quantity_behaviors"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."rule_items"
    ADD CONSTRAINT "fk_rule_items_behavior_id" FOREIGN KEY ("behavior_id") REFERENCES "public"."component_quantity_behaviors"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."serving_size_transactions"
    ADD CONSTRAINT "fk_sst_component" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."serving_size_transactions"
    ADD CONSTRAINT "fk_sst_ingredient" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."receipt_layout"
    ADD CONSTRAINT "fk_template" FOREIGN KEY ("template_id") REFERENCES "public"."receipt_templates"("template_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."franchise_branding"
    ADD CONSTRAINT "franchise_designs_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."franchise_feature_config"
    ADD CONSTRAINT "franchise_feature_config_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."franchise_info"
    ADD CONSTRAINT "franchise_info_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."franchise_marketing"
    ADD CONSTRAINT "franchise_marketing_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id");



ALTER TABLE ONLY "public"."franchises"
    ADD CONSTRAINT "franchises_design_id_fkey" FOREIGN KEY ("design_id") REFERENCES "public"."franchise_branding"("design_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."gpu_corrections"
    ADD CONSTRAINT "gpu_corrections_correction_transaction_id_fkey" FOREIGN KEY ("correction_transaction_id") REFERENCES "public"."inventory_transactions"("id");



ALTER TABLE ONLY "public"."gpu_corrections"
    ADD CONSTRAINT "gpu_corrections_restock_transaction_id_fkey" FOREIGN KEY ("restock_transaction_id") REFERENCES "public"."inventory_transactions"("id");



ALTER TABLE ONLY "public"."health"
    ADD CONSTRAINT "health_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("device_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."health"
    ADD CONSTRAINT "health_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."health"
    ADD CONSTRAINT "health_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."ingredients"
    ADD CONSTRAINT "ingredients_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."ingredients"
    ADD CONSTRAINT "ingredients_zorgo_ingredient_id_fkey" FOREIGN KEY ("zorgo_ingredient_id") REFERENCES "public"."zorgo_ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."integration_connections"
    ADD CONSTRAINT "integration_connections_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."integration_orders"
    ADD CONSTRAINT "integration_orders_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id");



ALTER TABLE ONLY "public"."item_rules"
    ADD CONSTRAINT "item_rules_base_item_id_fkey" FOREIGN KEY ("base_item_id") REFERENCES "public"."base_items"("base_item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_rules"
    ADD CONSTRAINT "item_rules_duplicate_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_rules"
    ADD CONSTRAINT "item_rules_duplicate_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_servings_transactions"
    ADD CONSTRAINT "item_servings_transactions_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_servings_transactions"
    ADD CONSTRAINT "item_servings_transactions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."items"
    ADD CONSTRAINT "items_base_item_id_fkey" FOREIGN KEY ("base_item_id") REFERENCES "public"."base_items"("base_item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."items"
    ADD CONSTRAINT "items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "public"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."leads"
    ADD CONSTRAINT "leads_assigned_rep_fkey" FOREIGN KEY ("assigned_rep") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."leads"
    ADD CONSTRAINT "leads_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."location_closures"
    ADD CONSTRAINT "location_closures_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."location_closures"
    ADD CONSTRAINT "location_closures_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."location_component_units"
    ADD CONSTRAINT "location_component_units_location_component_id_fkey" FOREIGN KEY ("location_component_id") REFERENCES "public"."location_components"("location_component_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."location_components"
    ADD CONSTRAINT "location_components_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."location_components"
    ADD CONSTRAINT "location_components_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."location_ingredient_units"
    ADD CONSTRAINT "location_ingredient_units_location_ingredient_id_fkey" FOREIGN KEY ("location_ingredient_id") REFERENCES "public"."location_ingredients"("location_ingredient_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id");



ALTER TABLE ONLY "public"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."location_integrations"
    ADD CONSTRAINT "location_integrations_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "public"."integration_connections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."location_integrations"
    ADD CONSTRAINT "location_integrations_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."location_tables"
    ADD CONSTRAINT "location_tables_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."locations"
    ADD CONSTRAINT "locations_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."locations"
    ADD CONSTRAINT "locations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."marketing_consent"
    ADD CONSTRAINT "marketing_consent_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."marketing_consent"
    ADD CONSTRAINT "marketing_consent_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."permissions"
    ADD CONSTRAINT "my_permissions_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."permissions"
    ADD CONSTRAINT "my_permissions_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."permissions"
    ADD CONSTRAINT "my_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_item_components"
    ADD CONSTRAINT "order_item_components_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_items"("order_item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_item_components"
    ADD CONSTRAINT "order_item_details_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."order_item_selected_components"
    ADD CONSTRAINT "order_item_selected_components_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."order_item_selected_components"
    ADD CONSTRAINT "order_item_selected_components_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_items"("order_item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_item_selected_components"
    ADD CONSTRAINT "order_item_selected_components_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."item_rules"("rule_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."order_item_selected_items"
    ADD CONSTRAINT "order_item_selected_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id");



ALTER TABLE ONLY "public"."order_item_selected_items"
    ADD CONSTRAINT "order_item_selected_items_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_items"("order_item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_item_selected_items"
    ADD CONSTRAINT "order_item_selected_items_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."item_rules"("rule_id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_applied_promo_id_fkey" FOREIGN KEY ("applied_promo_id") REFERENCES "public"."promotions"("id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_order_method_fkey" FOREIGN KEY ("order_method") REFERENCES "public"."order_methods"("method_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_order_status_fkey" FOREIGN KEY ("order_status") REFERENCES "public"."order_statuses"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_order_type_id_fkey" FOREIGN KEY ("order_type_id") REFERENCES "public"."order_types"("order_type_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "public"."employees"("employee_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."outbound_messages"
    ADD CONSTRAINT "outbound_messages_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "public"."personal_marketer_runs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."print_jobs"
    ADD CONSTRAINT "print_jobs_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "promotions_promotion_type_id_fkey" FOREIGN KEY ("promotion_type_id") REFERENCES "public"."promotion_types"("id");



ALTER TABLE ONLY "public"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."receipts"
    ADD CONSTRAINT "receipts_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."requests"
    ADD CONSTRAINT "requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."rule_components"
    ADD CONSTRAINT "rule_components_duplicate_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "public"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."rule_components"
    ADD CONSTRAINT "rule_components_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."item_rules"("rule_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rule_items"
    ADD CONSTRAINT "rule_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id");



ALTER TABLE ONLY "public"."rule_items"
    ADD CONSTRAINT "rule_items_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."item_rules"("rule_id");



ALTER TABLE ONLY "public"."shifts"
    ADD CONSTRAINT "shifts_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."shifts"
    ADD CONSTRAINT "shifts_work_period_id_fkey" FOREIGN KEY ("work_period_id") REFERENCES "public"."work_periods"("work_period_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."shortened_urls"
    ADD CONSTRAINT "shortened_urls_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."shortened_urls"
    ADD CONSTRAINT "shortened_urls_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "public"."shortened_urls"
    ADD CONSTRAINT "shortened_urls_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."shortened_urls"
    ADD CONSTRAINT "shortened_urls_outbound_message_id_fkey" FOREIGN KEY ("outbound_message_id") REFERENCES "public"."outbound_messages"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."shortened_urls"
    ADD CONSTRAINT "shortened_urls_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "public"."promotions"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."shortened_urls"
    ADD CONSTRAINT "shortened_urls_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "public"."personal_marketer_runs"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."site_secrets"
    ADD CONSTRAINT "site_secrets_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."supplier_orders"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "public"."supplier_order_statuses"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."suppliers"
    ADD CONSTRAINT "suppliers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "public"."visibility_condition_group_assignments"
    ADD CONSTRAINT "visibility_condition_group_as_visibility_condition_group_i_fkey" FOREIGN KEY ("visibility_condition_group_id") REFERENCES "public"."visibility_condition_groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."visibility_condition_group_assignments"
    ADD CONSTRAINT "visibility_condition_group_assignments_base_item_id_fkey" FOREIGN KEY ("base_item_id") REFERENCES "public"."base_items"("base_item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."visibility_condition_group_assignments"
    ADD CONSTRAINT "visibility_condition_group_assignments_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("category_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."visibility_condition_group_assignments"
    ADD CONSTRAINT "visibility_condition_group_assignments_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."work_periods"
    ADD CONSTRAINT "work_periods_reordered_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "staging"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."base_items"
    ADD CONSTRAINT "base_items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "staging"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."categories"
    ADD CONSTRAINT "categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredient_categories"
    ADD CONSTRAINT "component_categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."component_containers"
    ADD CONSTRAINT "component_containers_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."component_containers"
    ADD CONSTRAINT "component_containers_container_id_fkey" FOREIGN KEY ("container_id") REFERENCES "staging"."containers"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."component_transactions"
    ADD CONSTRAINT "component_transactions_location_component_id_fkey" FOREIGN KEY ("location_component_id") REFERENCES "staging"."location_components"("location_component_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."components"
    ADD CONSTRAINT "components_component_type_id_fkey" FOREIGN KEY ("component_type_id") REFERENCES "staging"."component_types"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."components"
    ADD CONSTRAINT "components_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."containers"
    ADD CONSTRAINT "containers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."employee_roles"
    ADD CONSTRAINT "employee_roles_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "staging"."employees"("employee_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "staging"."shifts"("shift_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_shift_status_id_fkey" FOREIGN KEY ("shift_status_id") REFERENCES "staging"."shift_statuses"("shift_status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id");



ALTER TABLE ONLY "staging"."employees"
    ADD CONSTRAINT "employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."receipt_layout"
    ADD CONSTRAINT "fk_component" FOREIGN KEY ("component_id") REFERENCES "staging"."receipt_components"("component_id") ON DELETE RESTRICT;



ALTER TABLE ONLY "staging"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_component_id" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."ingredients"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "fk_franchise" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."recommendation_computation_queue"
    ADD CONSTRAINT "fk_franchise" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."ingredient_metadata"
    ADD CONSTRAINT "fk_ingredient_name" FOREIGN KEY ("ingredient_name") REFERENCES "staging"."ingredient_vectors"("ingredient_name") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "fk_item" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_components"
    ADD CONSTRAINT "fk_item_components_component_id" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."item_components"
    ADD CONSTRAINT "fk_item_components_item_id" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."print_jobs"
    ADD CONSTRAINT "fk_print_job_template" FOREIGN KEY ("template_id") REFERENCES "staging"."receipt_templates"("template_id") ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."receipt_layout"
    ADD CONSTRAINT "fk_template" FOREIGN KEY ("template_id") REFERENCES "staging"."receipt_templates"("template_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."franchises"
    ADD CONSTRAINT "franchises_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredient_metadata"
    ADD CONSTRAINT "ingredient_metadata_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."ingredient_transactions"
    ADD CONSTRAINT "ingredient_transactions_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredient_vectors"
    ADD CONSTRAINT "ingredient_vectors_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."ingredients"
    ADD CONSTRAINT "ingredients_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."ingredients"
    ADD CONSTRAINT "ingredients_zorgo_ingredient_id_fkey" FOREIGN KEY ("zorgo_ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_location_ingredient_id_fkey" FOREIGN KEY ("location_ingredient_id") REFERENCES "staging"."location_ingredients"("location_ingredient_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_transaction_type_id_fkey" FOREIGN KEY ("transaction_type_id") REFERENCES "staging"."inventory_transaction_types"("transaction_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."item_flavor_vectors"
    ADD CONSTRAINT "item_flavor_vectors_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."rule_components"
    ADD CONSTRAINT "item_rule_options_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."rule_components"
    ADD CONSTRAINT "item_rule_options_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "staging"."item_rules"("rule_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."item_rules"
    ADD CONSTRAINT "item_rules_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "staging"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."item_rules"
    ADD CONSTRAINT "item_rules_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."items"
    ADD CONSTRAINT "items_base_item_id_fkey" FOREIGN KEY ("base_item_id") REFERENCES "staging"."base_items"("base_item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."items"
    ADD CONSTRAINT "items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "staging"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_components"
    ADD CONSTRAINT "location_components_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_components"
    ADD CONSTRAINT "location_components_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."zorgo_ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."locations"
    ADD CONSTRAINT "locations_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_item_components"
    ADD CONSTRAINT "order_item_details_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_item_components"
    ADD CONSTRAINT "order_item_details_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "staging"."order_items"("order_item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_items"
    ADD CONSTRAINT "order_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "staging"."orders"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_order_method_fkey" FOREIGN KEY ("order_method") REFERENCES "staging"."order_methods"("method_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_order_status_fkey" FOREIGN KEY ("order_status") REFERENCES "staging"."order_statuses"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."orders"
    ADD CONSTRAINT "orders_order_type_id_fkey" FOREIGN KEY ("order_type_id") REFERENCES "staging"."order_types"("order_type_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."print_jobs"
    ADD CONSTRAINT "print_jobs_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."promotions"
    ADD CONSTRAINT "promotions_promotion_type_id_fkey" FOREIGN KEY ("promotion_type_id") REFERENCES "staging"."promotion_types"("id");



ALTER TABLE ONLY "staging"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "staging"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."recommendation_computation_queue"
    ADD CONSTRAINT "recommendation_computation_queue_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id");



ALTER TABLE ONLY "staging"."rule_items"
    ADD CONSTRAINT "rule_items_component_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."rule_items"
    ADD CONSTRAINT "rule_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."rule_items"
    ADD CONSTRAINT "rule_items_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "staging"."item_rules"("rule_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "staging"."employee_roles"("role_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."shifts"
    ADD CONSTRAINT "shifts_work_period_id_fkey" FOREIGN KEY ("work_period_id") REFERENCES "staging"."work_periods"("work_period_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "staging"."ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "staging"."supplier_orders"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "staging"."supplier_order_statuses"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "staging"."suppliers"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."suppliers"
    ADD CONSTRAINT "suppliers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_cloud_id_fkey" FOREIGN KEY ("cloud_id") REFERENCES "staging"."user_taste_clouds"("cloud_id");



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id");



ALTER TABLE ONLY "staging"."user_interactions"
    ADD CONSTRAINT "user_interactions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id");



ALTER TABLE ONLY "staging"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "staging"."user_taste_vectors"
    ADD CONSTRAINT "user_taste_vectors_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "staging"."customers"("customer_id");



ALTER TABLE ONLY "staging"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "staging"."items"("item_id");



ALTER TABLE ONLY "staging"."work_periods"
    ADD CONSTRAINT "work_periods_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "staging"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."base_items"
    ADD CONSTRAINT "base_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "transition"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."base_items"
    ADD CONSTRAINT "base_items_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."base_items"
    ADD CONSTRAINT "base_items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "transition"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."categories"
    ADD CONSTRAINT "categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."ingredient_categories"
    ADD CONSTRAINT "component_categories_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."component_containers"
    ADD CONSTRAINT "component_containers_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "transition"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."component_transactions"
    ADD CONSTRAINT "component_transactions_location_component_id_fkey" FOREIGN KEY ("location_component_id") REFERENCES "transition"."location_components"("location_component_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."components"
    ADD CONSTRAINT "components_component_type_id_fkey" FOREIGN KEY ("component_type_id") REFERENCES "transition"."component_types"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."components"
    ADD CONSTRAINT "components_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."containers"
    ADD CONSTRAINT "containers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."contextual_update_queue"
    ADD CONSTRAINT "contextual_update_queue_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."dashboard_layouts"
    ADD CONSTRAINT "dashboard_layouts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."employee_role_assignments"
    ADD CONSTRAINT "employee_role_assignments_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "transition"."employees"("employee_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."employee_role_assignments"
    ADD CONSTRAINT "employee_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "transition"."employee_roles"("role_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."employee_roles"
    ADD CONSTRAINT "employee_roles_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "transition"."employees"("employee_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "transition"."shifts"("shift_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."employee_shifts"
    ADD CONSTRAINT "employee_shifts_shift_status_id_fkey" FOREIGN KEY ("shift_status_id") REFERENCES "transition"."shift_statuses"("shift_status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."employees"
    ADD CONSTRAINT "employees_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id");



ALTER TABLE ONLY "transition"."employees"
    ADD CONSTRAINT "employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."receipt_layout"
    ADD CONSTRAINT "fk_component" FOREIGN KEY ("component_id") REFERENCES "transition"."receipt_components"("component_id") ON DELETE RESTRICT;



ALTER TABLE ONLY "transition"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_component_id" FOREIGN KEY ("component_id") REFERENCES "transition"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."component_ingredients"
    ADD CONSTRAINT "fk_component_ingredients_ingredient_id" FOREIGN KEY ("ingredient_id") REFERENCES "transition"."ingredients"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."item_flavor_vectors"
    ADD CONSTRAINT "fk_franchise" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."recommendation_computation_queue"
    ADD CONSTRAINT "fk_franchise" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."ingredient_metadata"
    ADD CONSTRAINT "fk_ingredient_name" FOREIGN KEY ("ingredient_name") REFERENCES "transition"."ingredient_vectors"("ingredient_name") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."item_flavor_vectors"
    ADD CONSTRAINT "fk_item" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."item_components"
    ADD CONSTRAINT "fk_item_components_component_id" FOREIGN KEY ("component_id") REFERENCES "transition"."components"("id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."item_components"
    ADD CONSTRAINT "fk_item_components_item_id" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id") ON UPDATE CASCADE ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."print_jobs"
    ADD CONSTRAINT "fk_print_job_template" FOREIGN KEY ("template_id") REFERENCES "transition"."receipt_templates"("template_id") ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."receipt_layout"
    ADD CONSTRAINT "fk_template" FOREIGN KEY ("template_id") REFERENCES "transition"."receipt_templates"("template_id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."franchises"
    ADD CONSTRAINT "franchises_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."ingredient_metadata"
    ADD CONSTRAINT "ingredient_metadata_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "transition"."zorgo_ingredients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."ingredient_transactions"
    ADD CONSTRAINT "ingredient_transactions_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "transition"."ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."ingredient_vectors"
    ADD CONSTRAINT "ingredient_vectors_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "transition"."zorgo_ingredients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."ingredients"
    ADD CONSTRAINT "ingredients_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."ingredients"
    ADD CONSTRAINT "ingredients_zorgo_ingredient_id_fkey" FOREIGN KEY ("zorgo_ingredient_id") REFERENCES "transition"."zorgo_ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_location_ingredient_id_fkey" FOREIGN KEY ("location_ingredient_id") REFERENCES "transition"."location_ingredients"("location_ingredient_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_transaction_type_id_fkey" FOREIGN KEY ("transaction_type_id") REFERENCES "transition"."inventory_transaction_types"("transaction_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."item_flavor_vectors"
    ADD CONSTRAINT "item_flavor_vectors_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."item_rule_options"
    ADD CONSTRAINT "item_rule_options_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "transition"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."item_rule_options"
    ADD CONSTRAINT "item_rule_options_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "transition"."item_rules"("rule_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."item_rules"
    ADD CONSTRAINT "item_rules_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "transition"."categories"("category_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."item_rules"
    ADD CONSTRAINT "item_rules_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."items"
    ADD CONSTRAINT "items_base_item_id_fkey" FOREIGN KEY ("base_item_id") REFERENCES "transition"."base_items"("base_item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."items"
    ADD CONSTRAINT "items_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "transition"."item_statuses"("status_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."location_components"
    ADD CONSTRAINT "location_components_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "transition"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."location_components"
    ADD CONSTRAINT "location_components_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "transition"."zorgo_ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."location_ingredients"
    ADD CONSTRAINT "location_ingredients_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."locations"
    ADD CONSTRAINT "locations_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."order_item_details"
    ADD CONSTRAINT "order_item_details_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "transition"."components"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."order_item_details"
    ADD CONSTRAINT "order_item_details_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "transition"."order_items"("order_item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."order_items"
    ADD CONSTRAINT "order_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "transition"."orders"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."orders"
    ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "transition"."customers"("customer_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."orders"
    ADD CONSTRAINT "orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."orders"
    ADD CONSTRAINT "orders_order_method_fkey" FOREIGN KEY ("order_method") REFERENCES "transition"."order_methods"("method_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."orders"
    ADD CONSTRAINT "orders_order_status_fkey" FOREIGN KEY ("order_status") REFERENCES "transition"."order_statuses"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."orders"
    ADD CONSTRAINT "orders_order_type_id_fkey" FOREIGN KEY ("order_type_id") REFERENCES "transition"."order_types"("order_type_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."print_jobs"
    ADD CONSTRAINT "print_jobs_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."promotions"
    ADD CONSTRAINT "promotions_promotion_type_id_fkey" FOREIGN KEY ("promotion_type_id") REFERENCES "transition"."promotion_types"("id");



ALTER TABLE ONLY "transition"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_franchise_id_fkey" FOREIGN KEY ("franchise_id") REFERENCES "transition"."franchises"("franchise_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."recommendation_computation_queue"
    ADD CONSTRAINT "recommendation_computation_queue_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "transition"."customers"("customer_id");



ALTER TABLE ONLY "transition"."shifts"
    ADD CONSTRAINT "shifts_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."shifts"
    ADD CONSTRAINT "shifts_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "transition"."employee_roles"("role_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."shifts"
    ADD CONSTRAINT "shifts_work_period_id_fkey" FOREIGN KEY ("work_period_id") REFERENCES "transition"."work_periods"("work_period_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "transition"."ingredients"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."supplier_order_items"
    ADD CONSTRAINT "supplier_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "transition"."supplier_orders"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "transition"."supplier_order_statuses"("order_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."supplier_orders"
    ADD CONSTRAINT "supplier_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "transition"."suppliers"("id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."suppliers"
    ADD CONSTRAINT "suppliers_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."temporary_orders"
    ADD CONSTRAINT "temporary_orders_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



ALTER TABLE ONLY "transition"."user_interactions"
    ADD CONSTRAINT "user_interactions_cloud_id_fkey" FOREIGN KEY ("cloud_id") REFERENCES "transition"."user_taste_clouds"("cloud_id");



ALTER TABLE ONLY "transition"."user_interactions"
    ADD CONSTRAINT "user_interactions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "transition"."customers"("customer_id");



ALTER TABLE ONLY "transition"."user_interactions"
    ADD CONSTRAINT "user_interactions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id");



ALTER TABLE ONLY "transition"."user_settings"
    ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "transition"."user_taste_vectors"
    ADD CONSTRAINT "user_taste_vectors_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "transition"."customers"("customer_id");



ALTER TABLE ONLY "transition"."vector_similarity_cache"
    ADD CONSTRAINT "vector_similarity_cache_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "transition"."items"("item_id");



ALTER TABLE ONLY "transition"."work_periods"
    ADD CONSTRAINT "work_periods_reordered_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "transition"."locations"("location_id") ON UPDATE CASCADE ON DELETE SET NULL;



CREATE POLICY "Freebie" ON "acquisition"."franchise_eligibility_queries" FOR SELECT USING (true);



ALTER TABLE "acquisition"."franchise_eligibility_queries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "  update customers for auth users" ON "public"."customers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Allow New Promotions" ON "public"."promotions" USING (((("franchise_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."permissions" "p"
  WHERE (("p"."franchise_id" = "promotions"."franchise_id") AND ("p"."user_id" = "auth"."uid"()))))) OR (("location_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM ("public"."permissions" "p"
     JOIN "public"."locations" "l" ON (("l"."franchise_id" = "p"."franchise_id")))
  WHERE (("l"."location_id" = "promotions"."location_id") AND ("p"."user_id" = "auth"."uid"()))))))) WITH CHECK (((("franchise_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."permissions" "p"
  WHERE (("p"."franchise_id" = "promotions"."franchise_id") AND ("p"."user_id" = "auth"."uid"()))))) OR (("location_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM ("public"."permissions" "p"
     JOIN "public"."locations" "l" ON (("l"."franchise_id" = "p"."franchise_id")))
  WHERE (("l"."location_id" = "promotions"."location_id") AND ("p"."user_id" = "auth"."uid"())))))));



CREATE POLICY "Allow auth users to CRUD layouts" ON "public"."receipt_layout" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."receipt_templates" "rt"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = "rt"."franchise_id")))
  WHERE (("rt"."template_id" = "receipt_layout"."template_id") AND ("p"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."receipt_templates" "rt"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = "rt"."franchise_id")))
  WHERE (("rt"."template_id" = "receipt_layout"."template_id") AND ("p"."user_id" = "auth"."uid"())))));



CREATE POLICY "Allow reading devices" ON "public"."devices" FOR SELECT USING (true);



CREATE POLICY "Allow receipt interaction for auth users" ON "public"."receipt_templates" USING ((("franchise_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."permissions" "p"
  WHERE (("p"."franchise_id" = "receipt_templates"."franchise_id") AND ("p"."user_id" = "auth"."uid"())))))) WITH CHECK ((("franchise_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."permissions" "p"
  WHERE (("p"."franchise_id" = "receipt_templates"."franchise_id") AND ("p"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Authenticated can insert device_errors" ON "public"."device_errors" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Authenticated can read devices" ON "public"."devices" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Authenticated can update devices" ON "public"."devices" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Authenticated users can read device_health" ON "public"."device_health" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Devices can insert their own errors" ON "public"."device_errors" FOR INSERT WITH CHECK ((("device_id")::"text" = (("current_setting"('request.headers'::"text", true))::json ->> 'x-zorgo-device-id'::"text")));



CREATE POLICY "Devices can update their last_seen" ON "public"."devices" FOR UPDATE USING ((("device_id")::"text" = (("current_setting"('request.headers'::"text", true))::json ->> 'x-zorgo-device-id'::"text"))) WITH CHECK ((("device_id")::"text" = (("current_setting"('request.headers'::"text", true))::json ->> 'x-zorgo-device-id'::"text")));



CREATE POLICY "Enable delete for authenticated users only" ON "public"."visibility_condition_group_assignments" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "Enable delete for authenticated users only" ON "public"."visibility_condition_groups" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."devices" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."drawer_transactions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."employee_timeclock" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."order_item_selected_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."visibility_condition_group_assignments" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable insert for authenticated users only" ON "public"."visibility_condition_groups" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Enable read access for all users" ON "public"."components" FOR SELECT USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."drawer_transactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."item_components" FOR SELECT USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."locations" FOR SELECT USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."receipt_components" FOR SELECT USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."receipt_layout" FOR SELECT USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."receipt_templates" FOR SELECT USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."rule_items" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."visibility_condition_group_assignments" FOR SELECT USING (true);



CREATE POLICY "Enable read access for all users" ON "public"."visibility_condition_groups" FOR SELECT USING (true);



CREATE POLICY "Enable update for authenticated users only" ON "public"."visibility_condition_group_assignments" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "Enable update for authenticated users only" ON "public"."visibility_condition_groups" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "Franchise Add" ON "public"."franchises" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Franchise owners can manage permissions" ON "public"."permissions" USING ("public"."is_franchise_owner"("franchise_id")) WITH CHECK (("public"."is_franchise_owner"("franchise_id") AND ("portal_role" IS NULL)));



CREATE POLICY "Franchise owners can view all franchise members" ON "public"."permissions" FOR SELECT USING ("public"."is_franchise_owner"("franchise_id"));



CREATE POLICY "JWT franchise access can read franchise branding" ON "public"."location_tables" FOR SELECT TO "authenticated" USING (("location_id" = ANY ("public"."jwt_location_ids"())));



CREATE POLICY "JWT franchise access can read franchise branding" ON "public"."locations" FOR SELECT TO "authenticated" USING (("location_id" = ANY ("public"."jwt_location_ids"())));



CREATE POLICY "JWT franchise access can read franchise branding" ON "public"."promotions" FOR SELECT TO "anon", "authenticated" USING (("franchise_id" = ANY ("public"."jwt_franchise_ids"())));



CREATE POLICY "JWT location access can read and write" ON "public"."device_settings" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."devices" "d"
  WHERE (("d"."device_id" = "device_settings"."device_id") AND ("d"."location_id" = ANY ("public"."jwt_location_ids"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."devices" "d"
  WHERE (("d"."device_id" = "device_settings"."device_id") AND ("d"."location_id" = ANY ("public"."jwt_location_ids"()))))));



CREATE POLICY "Managers can create designs for their franchise" ON "public"."franchise_branding" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."franchises"
  WHERE (("franchises"."franchise_id" = "franchise_branding"."franchise_id") AND ("franchises"."manager_id" = "auth"."uid"())))));



CREATE POLICY "Managers can delete designs for their franchise" ON "public"."franchise_branding" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."franchises"
  WHERE (("franchises"."franchise_id" = "franchise_branding"."franchise_id") AND ("franchises"."manager_id" = "auth"."uid"())))));



CREATE POLICY "Managers can update their own franchise" ON "public"."franchises" FOR UPDATE USING (("auth"."uid"() = "manager_id")) WITH CHECK (("auth"."uid"() = "manager_id"));



CREATE POLICY "Managers can view designs for their franchise" ON "public"."franchise_branding" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."franchises"
  WHERE (("franchises"."franchise_id" = "franchise_branding"."franchise_id") AND ("franchises"."manager_id" = "auth"."uid"())))));



CREATE POLICY "Managers can view their own franchise" ON "public"."franchises" FOR SELECT USING (("auth"."uid"() = "manager_id"));



CREATE POLICY "People can read franchise branding" ON "public"."franchise_branding" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Policy with security definer functions" ON "public"."rule_items" TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Portal admins can delete leads" ON "public"."leads" FOR DELETE TO "authenticated" USING (("public"."portal_role"() = 'admin'::"text"));



CREATE POLICY "Portal users can insert leads" ON "public"."leads" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_portal_user"());



CREATE POLICY "Portal users can read leads" ON "public"."leads" FOR SELECT TO "authenticated" USING ("public"."is_portal_user"());



CREATE POLICY "Portal users can read their own alerts" ON "public"."agent_alerts" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."portal_role" IS NOT NULL))))));



CREATE POLICY "Portal users can update leads" ON "public"."leads" FOR UPDATE TO "authenticated" USING ("public"."is_portal_user"());



CREATE POLICY "Portal users can update their own alerts" ON "public"."agent_alerts" FOR UPDATE TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."portal_role" IS NOT NULL))))));



CREATE POLICY "Public can read franchise branding" ON "public"."franchise_branding" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Public can resolve active slugs" ON "public"."shortened_urls" FOR SELECT USING ((("is_active" = true) AND (("expires_at" > "now"()) OR ("expires_at" IS NULL))));



CREATE POLICY "Read Interactions" ON "public"."interactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Receipt Permissions for Franchise Owners" ON "public"."receipts" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."franchise_id" = "receipts"."franchise_id") AND ("permissions"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."franchise_id" = "receipts"."franchise_id") AND ("permissions"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can create locations" ON "public"."locations" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete their own locations" ON "public"."locations" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert own request" ON "public"."requests" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage URLs for their franchises" ON "public"."shortened_urls" TO "authenticated" USING (true);



CREATE POLICY "Users can manage their own marketing" ON "public"."franchise_marketing" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."franchise_id" = "permissions"."franchise_id") AND ("permissions"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."franchise_id" = "permissions"."franchise_id") AND ("permissions"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can select own request" ON "public"."requests" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their own locations" ON "public"."locations" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view their own permissions" ON "public"."permissions" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users with permissions can insert franchise branding" ON "public"."franchise_branding" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "franchise_branding"."franchise_id")))));



CREATE POLICY "Users with permissions can insert skill config" ON "public"."agent_skill_config" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "agent_skill_config"."franchise_id")))));



CREATE POLICY "Users with permissions can read agent alerts" ON "public"."agent_alerts" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "agent_alerts"."franchise_id")))));



CREATE POLICY "Users with permissions can read franchise branding" ON "public"."franchise_branding" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "franchise_branding"."franchise_id")))));



CREATE POLICY "Users with permissions can read franchise info" ON "public"."franchise_info" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "franchise_info"."franchise_id")))));



CREATE POLICY "Users with permissions can read skill config" ON "public"."agent_skill_config" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "agent_skill_config"."franchise_id")))));



CREATE POLICY "Users with permissions can update agent alerts" ON "public"."agent_alerts" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "agent_alerts"."franchise_id"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "agent_alerts"."franchise_id")))));



CREATE POLICY "Users with permissions can update franchise branding" ON "public"."franchise_branding" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "franchise_branding"."franchise_id"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "franchise_branding"."franchise_id")))));



CREATE POLICY "Users with permissions can update skill config" ON "public"."agent_skill_config" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "agent_skill_config"."franchise_id"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions"
  WHERE (("permissions"."user_id" = "auth"."uid"()) AND ("permissions"."franchise_id" = "agent_skill_config"."franchise_id")))));



CREATE POLICY "add" ON "public"."gpu_corrections" FOR INSERT TO "authenticated" WITH CHECK (true);



ALTER TABLE "public"."agent_alerts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."agent_skill_config" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "allow select for auth users" ON "public"."order_item_selected_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow select for franchise on auth" ON "public"."franchises" FOR SELECT TO "anon", "authenticated" USING (true);



ALTER TABLE "public"."api_keys" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."base_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."charge_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."charges" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."component_containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."component_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."component_preparation" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."component_quantity_behaviors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."component_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."container_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."customer_behavior_traits" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."customers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."dashboard_layouts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."dashboard_widgets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "del" ON "public"."gpu_corrections" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete base items for auth users" ON "public"."base_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for auth users" ON "public"."ingredient_categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for authenticated users" ON "public"."categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component containers for auth users" ON "public"."component_containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component ingredients for auth users" ON "public"."component_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component rule options for auth users" ON "public"."rule_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete components for auth users" ON "public"."components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete containers for auth users" ON "public"."containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete customers for auth users" ON "public"."customers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth on shifts" ON "public"."shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth users on employees" ON "public"."employees" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete ingredients for auth users" ON "public"."ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item components for auth users" ON "public"."item_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item rules for auth users" ON "public"."item_rules" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete items for auth users" ON "public"."items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location components for auth users" ON "public"."location_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location ingredients for auth users" ON "public"."location_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete locations for auth users" ON "public"."locations" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete on work periods for auth" ON "public"."work_periods" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order item details for auth users" ON "public"."order_item_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order items for auth users" ON "public"."order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete orders for auth users" ON "public"."orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier order items for auth users" ON "public"."supplier_order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier orders for auth users" ON "public"."supplier_orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete suppliers for auth users" ON "public"."suppliers" FOR DELETE TO "authenticated" USING (true);



ALTER TABLE "public"."device_errors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."device_locations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."device_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "device_settings_device_self" ON "public"."device_settings" TO "authenticated" USING (("device_id" = (NULLIF((("auth"."jwt"() -> 'user_metadata'::"text") ->> 'device_id'::"text"), ''::"text"))::integer)) WITH CHECK (("device_id" = (NULLIF((("auth"."jwt"() -> 'user_metadata'::"text") ->> 'device_id'::"text"), ''::"text"))::integer));



CREATE POLICY "device_settings_staff" ON "public"."device_settings" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (("public"."devices" "d"
     JOIN "public"."locations" "l" ON (("l"."location_id" = "d"."location_id")))
     JOIN "public"."permissions" "p" ON (("p"."user_id" = "auth"."uid"())))
  WHERE (("d"."device_id" = "device_settings"."device_id") AND (("p"."location_id" = "d"."location_id") OR (("p"."location_id" IS NULL) AND ("p"."franchise_id" = "l"."franchise_id"))))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (("public"."devices" "d"
     JOIN "public"."locations" "l" ON (("l"."location_id" = "d"."location_id")))
     JOIN "public"."permissions" "p" ON (("p"."user_id" = "auth"."uid"())))
  WHERE (("d"."device_id" = "device_settings"."device_id") AND (("p"."location_id" = "d"."location_id") OR (("p"."location_id" IS NULL) AND ("p"."franchise_id" = "l"."franchise_id")))))));



ALTER TABLE "public"."device_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."devices" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."drawer_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."employee_timeclock" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "employee_timeclock_delete_planned_franchise_or_self" ON "public"."employee_timeclock" FOR DELETE TO "authenticated" USING ((("is_planned" = true) AND ((EXISTS ( SELECT 1
   FROM (("public"."employees" "e"
     JOIN "public"."locations" "loc" ON (("loc"."location_id" = "employee_timeclock"."location_id")))
     JOIN "public"."permissions" "p" ON ((("p"."franchise_id" = "e"."franchise_id") AND ("p"."franchise_id" = "loc"."franchise_id"))))
  WHERE (("e"."employee_id" = "employee_timeclock"."employee_id") AND ("p"."user_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."employees" "e"
  WHERE (("e"."employee_id" = "employee_timeclock"."employee_id") AND ("e"."user_id" = "auth"."uid"())))))));



CREATE POLICY "employee_timeclock_insert_franchise_or_self" ON "public"."employee_timeclock" FOR INSERT TO "authenticated" WITH CHECK (((EXISTS ( SELECT 1
   FROM (("public"."employees" "e"
     JOIN "public"."locations" "loc" ON (("loc"."location_id" = "employee_timeclock"."location_id")))
     JOIN "public"."permissions" "p" ON ((("p"."franchise_id" = "e"."franchise_id") AND ("p"."franchise_id" = "loc"."franchise_id"))))
  WHERE (("e"."employee_id" = "employee_timeclock"."employee_id") AND ("p"."user_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."employees" "e"
  WHERE (("e"."employee_id" = "employee_timeclock"."employee_id") AND ("e"."user_id" = "auth"."uid"()))))));



CREATE POLICY "employee_timeclock_select_franchise_or_self" ON "public"."employee_timeclock" FOR SELECT TO "authenticated" USING (((EXISTS ( SELECT 1
   FROM (("public"."employees" "e"
     JOIN "public"."locations" "loc" ON (("loc"."location_id" = "employee_timeclock"."location_id")))
     JOIN "public"."permissions" "p" ON ((("p"."franchise_id" = "e"."franchise_id") AND ("p"."franchise_id" = "loc"."franchise_id"))))
  WHERE (("e"."employee_id" = "employee_timeclock"."employee_id") AND ("p"."user_id" = "auth"."uid"())))) OR (EXISTS ( SELECT 1
   FROM "public"."employees" "e"
  WHERE (("e"."employee_id" = "employee_timeclock"."employee_id") AND ("e"."user_id" = "auth"."uid"()))))));



ALTER TABLE "public"."employees" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "employees can read own record" ON "public"."employees" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "employees can update own display fields" ON "public"."employees" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."fndds_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."franchise_branding" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."franchise_feature_config" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "franchise_feature_config_anon_read" ON "public"."franchise_feature_config" FOR SELECT TO "anon" USING (true);



CREATE POLICY "franchise_feature_config_authenticated_access" ON "public"."franchise_feature_config" TO "authenticated" USING ("public"."is_authenticated"("p_franchise_id" => ("franchise_id")::bigint)) WITH CHECK ("public"."is_authenticated"("p_franchise_id" => ("franchise_id")::bigint));



ALTER TABLE "public"."franchise_info" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."franchise_marketing" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."franchise_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."franchises" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."gpu_corrections" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."health" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ingredient_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ingredients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "insert base items for auth users" ON "public"."base_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for auth users" ON "public"."ingredient_categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for authenticated users" ON "public"."categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component containers for auth users" ON "public"."component_containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component ingredients for auth users" ON "public"."component_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component rule options for auth users" ON "public"."rule_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert components for auth users" ON "public"."components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert containers for auth users" ON "public"."containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employees" ON "public"."employees" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shift statuses" ON "public"."shift_statuses" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shifts" ON "public"."shifts" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on table customers" ON "public"."customers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on work periods" ON "public"."work_periods" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert ingredients for auth users" ON "public"."ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item components for auth users" ON "public"."item_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item rules for auth users" ON "public"."item_rules" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert items for auth users" ON "public"."items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location components for auth users" ON "public"."location_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location ingredients for auth users" ON "public"."location_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert locations for auth users" ON "public"."locations" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order item details for auth users" ON "public"."order_item_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order items for auth users" ON "public"."order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert orders for auth users" ON "public"."orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier order items for auth users" ON "public"."supplier_order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier orders for auth users" ON "public"."supplier_orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert suppliers for auth users" ON "public"."suppliers" FOR INSERT TO "authenticated" WITH CHECK (true);



ALTER TABLE "public"."integration_connections" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."integration_orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."interactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."inventory_observations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."item_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."item_rules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."item_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "lc_units_read" ON "public"."location_component_units" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."location_components" "lc"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "lc"."location_id")))))
  WHERE (("lc"."location_component_id" = "location_component_units"."location_component_id") AND ("p"."user_id" = "auth"."uid"())))));



CREATE POLICY "lc_units_write" ON "public"."location_component_units" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."location_components" "lc"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "lc"."location_id")))))
  WHERE (("lc"."location_component_id" = "location_component_units"."location_component_id") AND ("p"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."location_components" "lc"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "lc"."location_id")))))
  WHERE (("lc"."location_component_id" = "location_component_units"."location_component_id") AND ("p"."user_id" = "auth"."uid"())))));



ALTER TABLE "public"."leads" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "li_units_read" ON "public"."location_ingredient_units" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."location_ingredients" "li"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "li"."location_id")))))
  WHERE (("li"."location_ingredient_id" = "location_ingredient_units"."location_ingredient_id") AND ("p"."user_id" = "auth"."uid"())))));



CREATE POLICY "li_units_write" ON "public"."location_ingredient_units" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."location_ingredients" "li"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "li"."location_id")))))
  WHERE (("li"."location_ingredient_id" = "location_ingredient_units"."location_ingredient_id") AND ("p"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."location_ingredients" "li"
     JOIN "public"."permissions" "p" ON (("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "li"."location_id")))))
  WHERE (("li"."location_ingredient_id" = "location_ingredient_units"."location_ingredient_id") AND ("p"."user_id" = "auth"."uid"())))));



ALTER TABLE "public"."live_component_ingredient_covariance_entries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."live_component_ingredient_covariance_matrices" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."live_component_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."live_item_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."location_closures" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."location_component_units" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."location_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."location_ingredient_units" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."location_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."location_integrations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "location_integrations_read" ON "public"."location_integrations" FOR SELECT USING (("location_id" = ANY ("public"."jwt_location_ids"())));



ALTER TABLE "public"."location_tables" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "location_tables: franchise managers write" ON "public"."location_tables" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."permissions" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."location_id" IS NULL) AND ("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "location_tables"."location_id"))))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."permissions" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."location_id" IS NULL) AND ("p"."franchise_id" = ( SELECT "locations"."franchise_id"
           FROM "public"."locations"
          WHERE ("locations"."location_id" = "location_tables"."location_id")))))));



CREATE POLICY "location_tables: permitted users read" ON "public"."location_tables" FOR SELECT TO "authenticated" USING ("public"."is_authenticated"("p_location_id" => ("location_id")::bigint));



ALTER TABLE "public"."locations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."marketing_consent" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."metrics" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_item_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_item_selected_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_item_selected_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_methods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."outbound_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."permissions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."personal_marketer_runs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."print_jobs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."printer_specs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."promotion_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."promotions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "read" ON "public"."gpu_corrections" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "read api key to verify" ON "public"."api_keys" FOR SELECT USING (true);



CREATE POLICY "read promos" ON "public"."promotions" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "read types" ON "public"."device_types" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."receipt_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."receipt_layout" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."receipt_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."receipts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rule_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rule_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sales_blocks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "select base items for auth users" ON "public"."base_items" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select categories for auth users" ON "public"."ingredient_categories" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component containers for auth users" ON "public"."component_containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component ingredients for auth users" ON "public"."component_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component rule options for auth users" ON "public"."rule_components" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select component types for auth users" ON "public"."component_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select container types from auth users" ON "public"."container_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select containers for auth users" ON "public"."containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select customers for auth users" ON "public"."customers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users" ON "public"."charges" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users" ON "public"."devices" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users" ON "public"."employees" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on shifts" ON "public"."shifts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on work periods" ON "public"."work_periods" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for authed users" ON "public"."receipts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select ingredients for auth users" ON "public"."ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item rules for auth users" ON "public"."item_rules" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select item status for auth users" ON "public"."item_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select items for auth users" ON "public"."items" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select location components for auth users" ON "public"."location_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select location ingredients for auth users" ON "public"."location_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select mods" ON "public"."order_item_selected_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select on shift statuses for auth users" ON "public"."shift_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order item details for auth users" ON "public"."order_item_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order items for auth users" ON "public"."order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order statuses for auth users" ON "public"."order_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select orders for auth users" ON "public"."orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier order items for auth users" ON "public"."supplier_order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier orders for auth users" ON "public"."supplier_orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select suppliers for auth users" ON "public"."suppliers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select trans category" ON "public"."categories" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select zorgo ingredients for auth users" ON "public"."zorgo_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "serect ineracon" ON "public"."interactions" FOR INSERT WITH CHECK (true);



ALTER TABLE "public"."shift_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."shifts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."shortened_urls" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."site_secrets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."supplier_order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."supplier_order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."supplier_orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."suppliers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "uhm anyone can insert interactions?????" ON "public"."interactions" FOR INSERT TO "anon", "authenticated" WITH CHECK (true);



CREATE POLICY "update" ON "public"."gpu_corrections" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update base items for auth users" ON "public"."base_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for auth users" ON "public"."ingredient_categories" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for authenticated users" ON "public"."categories" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update component containers for auth users" ON "public"."component_containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component ingredients for auth users" ON "public"."component_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component rule options for auth users" ON "public"."rule_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update components for auth users" ON "public"."components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update containers for auth users" ON "public"."containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update ingredients for auth users" ON "public"."ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item components for auth users" ON "public"."item_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item rules for auth users" ON "public"."item_rules" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update items for auth users" ON "public"."items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location components for auth users" ON "public"."location_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location ingredients for auth users" ON "public"."location_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update locations for auth users" ON "public"."locations" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update on workperiods for auth" ON "public"."work_periods" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update order item details for auth users" ON "public"."order_item_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update order items for auth users" ON "public"."order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update orders for auth users" ON "public"."orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier order items for auth users" ON "public"."supplier_order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier orders for auth users" ON "public"."supplier_orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update suppliers for auth users" ON "public"."suppliers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "public"."user_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "view categories" ON "public"."categories" FOR SELECT USING (true);



ALTER TABLE "public"."visibility_condition_group_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."visibility_condition_groups" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."wastage" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."work_periods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."zorgo_ingredients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "Allow authenticated read access" ON "staging"."ingredient_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access" ON "staging"."item_flavor_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access on ingredient metadata" ON "staging"."ingredient_metadata" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Dashboard widgets are viewable by everyone" ON "staging"."dashboard_widgets" FOR SELECT USING (true);



CREATE POLICY "Enable insert for authenticated users only" ON "staging"."categories" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Users can CRUD their own dashboard layouts" ON "staging"."dashboard_layouts" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can CRUD their own settings" ON "staging"."user_settings" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "allow delete for auth on emp shifts" ON "staging"."employee_shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "allow select for franchise on auth" ON "staging"."franchises" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow update on emp shifts for auth" ON "staging"."employee_shifts" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "staging"."base_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."component_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."container_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."customers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."dashboard_layouts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."dashboard_widgets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "delete base items for auth users" ON "staging"."base_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for auth users" ON "staging"."ingredient_categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for authenticated users" ON "staging"."categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component containers for auth users" ON "staging"."component_containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component ingredients for auth users" ON "staging"."component_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component transactions for auth users" ON "staging"."component_transactions" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete components for auth users" ON "staging"."components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete containers for auth users" ON "staging"."containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth on shifts" ON "staging"."shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth users on employees" ON "staging"."employees" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete ingredients for auth users" ON "staging"."ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete inventory transactions for auth users" ON "staging"."inventory_transactions" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item components for auth users" ON "staging"."item_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item rule options for auth users" ON "staging"."rule_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item rules for auth users" ON "staging"."item_rules" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete items for auth users" ON "staging"."items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location components for auth users" ON "staging"."location_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location ingredients for auth users" ON "staging"."location_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete locations for auth users" ON "staging"."locations" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete on work periods for auth" ON "staging"."work_periods" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order item details for auth users" ON "staging"."order_item_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order items for auth users" ON "staging"."order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete orders for auth users" ON "staging"."orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier order items for auth users" ON "staging"."supplier_order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier orders for auth users" ON "staging"."supplier_orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete suppliers for auth users" ON "staging"."suppliers" FOR DELETE TO "authenticated" USING (true);



ALTER TABLE "staging"."employee_roles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."employee_shifts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."employees" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."franchises" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_constituents" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_metadata" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredient_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."ingredients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "insert base items for auth users" ON "staging"."base_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for auth users" ON "staging"."ingredient_categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for authenticated users" ON "staging"."categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component containers for auth users" ON "staging"."component_containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component ingredients for auth users" ON "staging"."component_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component transactions for auth users" ON "staging"."component_transactions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert components for auth users" ON "staging"."components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert containers for auth users" ON "staging"."containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employee roles" ON "staging"."employee_roles" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employee shifts" ON "staging"."employee_shifts" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employees" ON "staging"."employees" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shift statuses" ON "staging"."shift_statuses" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shifts" ON "staging"."shifts" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on work periods" ON "staging"."work_periods" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert ingredients for auth users" ON "staging"."ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert inventory transactions for auth users" ON "staging"."inventory_transactions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item components for auth users" ON "staging"."item_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item rule options for auth users" ON "staging"."rule_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item rules for auth users" ON "staging"."item_rules" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert items for auth users" ON "staging"."items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location components for auth users" ON "staging"."location_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location ingredients for auth users" ON "staging"."location_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert locations for auth users" ON "staging"."locations" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order item details for auth users" ON "staging"."order_item_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order items for auth users" ON "staging"."order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert orders for auth users" ON "staging"."orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier order items for auth users" ON "staging"."supplier_order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier orders for auth users" ON "staging"."supplier_orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert suppliers for auth users" ON "staging"."suppliers" FOR INSERT TO "authenticated" WITH CHECK (true);



ALTER TABLE "staging"."inventory_transaction_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."inventory_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_flavor_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_rules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."item_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."location_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."location_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."locations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_item_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_methods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."order_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "read_only_personalities" ON "staging"."user_taste_personalities" FOR SELECT USING (("auth"."role"() = 'authenticated'::"text"));



ALTER TABLE "staging"."recommendation_computation_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."rule_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."rule_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "select base items for auth users" ON "staging"."base_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select categories for auth users" ON "staging"."ingredient_categories" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component containers for auth users" ON "staging"."component_containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component ingredients for auth users" ON "staging"."component_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component transactions for auth users" ON "staging"."component_transactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component types for auth users" ON "staging"."component_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select components for auth users" ON "staging"."components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select container types from auth users" ON "staging"."container_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select containers for auth users" ON "staging"."containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select customers for auth users" ON "staging"."customers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth on employee shifts" ON "staging"."employee_shifts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users" ON "staging"."employees" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on employee roles" ON "staging"."employee_roles" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on shifts" ON "staging"."shifts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on work periods" ON "staging"."work_periods" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select ingredients for auth users" ON "staging"."ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select inventory transactions for auth users" ON "staging"."inventory_transactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item components for auth users" ON "staging"."item_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item rule options for auth users" ON "staging"."rule_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item rules for auth users" ON "staging"."item_rules" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item status for auth users" ON "staging"."item_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select items for auth users" ON "staging"."items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select location components for auth users" ON "staging"."location_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select location ingredients for auth users" ON "staging"."location_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select locations for auth users" ON "staging"."locations" FOR SELECT USING (true);



CREATE POLICY "select on shift statuses for auth users" ON "staging"."shift_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order item details for auth users" ON "staging"."order_item_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order items for auth users" ON "staging"."order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order statuses for auth users" ON "staging"."order_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select orders for auth users" ON "staging"."orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier order items for auth users" ON "staging"."supplier_order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier orders for auth users" ON "staging"."supplier_orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select suppliers for auth users" ON "staging"."suppliers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select zorgo ingredients for auth users" ON "staging"."zorgo_ingredients" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "staging"."shift_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."shifts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."spatial_ref_sys" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."supplier_order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."supplier_order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."supplier_orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."suppliers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."temporary_orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "update base items for auth users" ON "staging"."base_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for auth users" ON "staging"."ingredient_categories" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for authenticated users" ON "staging"."categories" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update component containers for auth users" ON "staging"."component_containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component ingredients for auth users" ON "staging"."component_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component transactions for auth users" ON "staging"."component_transactions" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update components for auth users" ON "staging"."components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update containers for auth users" ON "staging"."containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update ingredient constituents for auth users" ON "staging"."ingredient_constituents" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update ingredients for auth users" ON "staging"."ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update inventory transactions for auth users" ON "staging"."inventory_transactions" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item components for auth users" ON "staging"."item_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item rule options for auth users" ON "staging"."rule_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item rules for auth users" ON "staging"."item_rules" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update items for auth users" ON "staging"."items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location components for auth users" ON "staging"."location_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location ingredients for auth users" ON "staging"."location_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update locations for auth users" ON "staging"."locations" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update on workperiods for auth" ON "staging"."work_periods" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update order item details for auth users" ON "staging"."order_item_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update order items for auth users" ON "staging"."order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update orders for auth users" ON "staging"."orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier order items for auth users" ON "staging"."supplier_order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier orders for auth users" ON "staging"."supplier_orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update suppliers for auth users" ON "staging"."suppliers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "staging"."user_interactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_read_cache" ON "staging"."vector_similarity_cache" FOR SELECT USING ((("user_id")::"uuid" = "app_auth"."current_uid"()));



ALTER TABLE "staging"."user_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_clouds" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_personalities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."user_taste_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."vector_generation_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."vector_similarity_cache" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."work_periods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "staging"."zorgo_ingredients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "Allow authenticated read access" ON "transition"."ingredient_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access" ON "transition"."item_flavor_vectors" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated read access on ingredient metadata" ON "transition"."ingredient_metadata" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow users to enqueue their own context updates" ON "transition"."contextual_update_queue" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Dashboard widgets are viewable by everyone" ON "transition"."dashboard_widgets" FOR SELECT USING (true);



CREATE POLICY "Users can CRUD their own dashboard layouts" ON "transition"."dashboard_layouts" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can CRUD their own settings" ON "transition"."user_settings" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "allow delete for auth on emp shifts" ON "transition"."employee_shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "allow select for franchise on auth" ON "transition"."franchises" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow update on emp shifts for auth" ON "transition"."employee_shifts" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "transition"."base_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."bundled_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."bundles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."component_containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."component_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."component_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."component_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."container_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."containers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."contextual_update_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."customers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."dashboard_layouts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."dashboard_widgets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "delete base items for auth users" ON "transition"."base_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete bundled items for auth users" ON "transition"."bundled_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete bundles for auth users" ON "transition"."bundles" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for auth users" ON "transition"."ingredient_categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete categories for authenticated users" ON "transition"."categories" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component containers for auth users" ON "transition"."component_containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component ingredients for auth users" ON "transition"."component_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete component transactions for auth users" ON "transition"."component_transactions" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete components for auth users" ON "transition"."components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete containers for auth users" ON "transition"."containers" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth on shifts" ON "transition"."shifts" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete for auth users on employees" ON "transition"."employees" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete ingredient constituents for auth users" ON "transition"."ingredient_constituents" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete ingredients for auth users" ON "transition"."ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete inventory transactions for auth users" ON "transition"."inventory_transactions" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item components for auth users" ON "transition"."item_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item rule options for auth users" ON "transition"."item_rule_options" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete item rules for auth users" ON "transition"."item_rules" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete items for auth users" ON "transition"."items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location components for auth users" ON "transition"."location_components" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete location ingredients for auth users" ON "transition"."location_ingredients" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete locations for auth users" ON "transition"."locations" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete on work periods for auth" ON "transition"."work_periods" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order item details for auth users" ON "transition"."order_item_details" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete order items for auth users" ON "transition"."order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete orders for auth users" ON "transition"."orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier order items for auth users" ON "transition"."supplier_order_items" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete supplier orders for auth users" ON "transition"."supplier_orders" FOR DELETE TO "authenticated" USING (true);



CREATE POLICY "delete suppliers for auth users" ON "transition"."suppliers" FOR DELETE TO "authenticated" USING (true);



ALTER TABLE "transition"."employee_role_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."employee_roles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."employee_shifts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."employees" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."franchises" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."ingredient_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."ingredient_constituents" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."ingredient_metadata" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."ingredient_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."ingredient_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."ingredients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "insert base items for auth users" ON "transition"."base_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert bundled items for auth users" ON "transition"."bundled_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert bundles for auth users" ON "transition"."bundles" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for auth users" ON "transition"."ingredient_categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert categories for authenticated users" ON "transition"."categories" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component containers for auth users" ON "transition"."component_containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component ingredients for auth users" ON "transition"."component_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert component transactions for auth users" ON "transition"."component_transactions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert components for auth users" ON "transition"."components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert containers for auth users" ON "transition"."containers" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employee roles" ON "transition"."employee_roles" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employee shifts" ON "transition"."employee_shifts" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on employees" ON "transition"."employees" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shift statuses" ON "transition"."shift_statuses" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on shifts" ON "transition"."shifts" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert for auth users on work periods" ON "transition"."work_periods" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert ingredient constituents for auth users" ON "transition"."ingredient_constituents" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert ingredients for auth users" ON "transition"."ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert inventory transactions for auth users" ON "transition"."inventory_transactions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item components for auth users" ON "transition"."item_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item rule options for auth users" ON "transition"."item_rule_options" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert item rules for auth users" ON "transition"."item_rules" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert items for auth users" ON "transition"."items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location components for auth users" ON "transition"."location_components" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert location ingredients for auth users" ON "transition"."location_ingredients" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert locations for auth users" ON "transition"."locations" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order item details for auth users" ON "transition"."order_item_details" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert order items for auth users" ON "transition"."order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert orders for auth users" ON "transition"."orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier order items for auth users" ON "transition"."supplier_order_items" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert supplier orders for auth users" ON "transition"."supplier_orders" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "insert suppliers for auth users" ON "transition"."suppliers" FOR INSERT TO "authenticated" WITH CHECK (true);



ALTER TABLE "transition"."inventory_transaction_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."inventory_transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."item_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."item_flavor_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."item_rule_options" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."item_rules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."item_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."location_components" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."location_ingredients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."locations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."order_item_details" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."order_methods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."order_types" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "read_only_personalities" ON "transition"."user_taste_personalities" FOR SELECT USING (("auth"."role"() = 'authenticated'::"text"));



ALTER TABLE "transition"."recommendation_computation_queue" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "select base items for auth users" ON "transition"."base_items" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select bundled items for auth users" ON "transition"."bundled_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select bundles for auth users" ON "transition"."bundles" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select categories for auth users" ON "transition"."ingredient_categories" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component containers for auth users" ON "transition"."component_containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component ingredients for auth users" ON "transition"."component_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component transactions for auth users" ON "transition"."component_transactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select component types for auth users" ON "transition"."component_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select components for auth users" ON "transition"."components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select container types from auth users" ON "transition"."container_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select containers for auth users" ON "transition"."containers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select customers for auth users" ON "transition"."customers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth on employee shifts" ON "transition"."employee_shifts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users" ON "transition"."employees" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on employee roles" ON "transition"."employee_roles" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on shifts" ON "transition"."shifts" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select for auth users on work periods" ON "transition"."work_periods" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select ingredient constituents for auth users" ON "transition"."ingredient_constituents" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select ingredients for auth users" ON "transition"."ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select inventory transactions for auth users" ON "transition"."inventory_transactions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item components for auth users" ON "transition"."item_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item rule options for auth users" ON "transition"."item_rule_options" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item rules for auth users" ON "transition"."item_rules" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select item status for auth users" ON "transition"."item_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select items for auth users" ON "transition"."items" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select location components for auth users" ON "transition"."location_components" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select location ingredients for auth users" ON "transition"."location_ingredients" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select locations for auth users" ON "transition"."locations" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select on shift statuses for auth users" ON "transition"."shift_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order item details for auth users" ON "transition"."order_item_details" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order items for auth users" ON "transition"."order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select order statuses for auth users" ON "transition"."order_statuses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select orders for auth users" ON "transition"."orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier order items for auth users" ON "transition"."supplier_order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select supplier orders for auth users" ON "transition"."supplier_orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select suppliers for auth users" ON "transition"."suppliers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select trans category" ON "transition"."categories" FOR SELECT TO "anon", "authenticated" USING (true);



CREATE POLICY "select zorgo ingredients for auth users" ON "transition"."zorgo_ingredients" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "transition"."shift_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."shifts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."spatial_ref_sys" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."supplier_order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."supplier_order_statuses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."supplier_orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."suppliers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."temporary_orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "update base items for auth users" ON "transition"."base_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update bundled items for auth users" ON "transition"."bundled_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update bundles for auth users" ON "transition"."bundles" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for auth users" ON "transition"."ingredient_categories" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update categories for authenticated users" ON "transition"."categories" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update component containers for auth users" ON "transition"."component_containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component ingredients for auth users" ON "transition"."component_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update component transactions for auth users" ON "transition"."component_transactions" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update components for auth users" ON "transition"."components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update containers for auth users" ON "transition"."containers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update ingredient constituents for auth users" ON "transition"."ingredient_constituents" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update ingredients for auth users" ON "transition"."ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update inventory transactions for auth users" ON "transition"."inventory_transactions" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item components for auth users" ON "transition"."item_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item rule options for auth users" ON "transition"."item_rule_options" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update item rules for auth users" ON "transition"."item_rules" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update items for auth users" ON "transition"."items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location components for auth users" ON "transition"."location_components" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update location ingredients for auth users" ON "transition"."location_ingredients" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update locations for auth users" ON "transition"."locations" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update on workperiods for auth" ON "transition"."work_periods" FOR UPDATE TO "authenticated" USING (true);



CREATE POLICY "update order item details for auth users" ON "transition"."order_item_details" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update order items for auth users" ON "transition"."order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update orders for auth users" ON "transition"."orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier order items for auth users" ON "transition"."supplier_order_items" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update supplier orders for auth users" ON "transition"."supplier_orders" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "update suppliers for auth users" ON "transition"."suppliers" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



ALTER TABLE "transition"."user_interactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_read_cache" ON "transition"."vector_similarity_cache" FOR SELECT USING ((("user_id")::"uuid" = "app_auth"."current_uid"()));



ALTER TABLE "transition"."user_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."user_taste_clouds" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."user_taste_personalities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."user_taste_vectors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."vector_generation_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."vector_similarity_cache" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."work_periods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "transition"."zorgo_ingredients" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."base_items";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."items";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."leads";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."orders";



GRANT USAGE ON SCHEMA "acquisition" TO "anon";
GRANT USAGE ON SCHEMA "acquisition" TO "authenticated";
GRANT USAGE ON SCHEMA "acquisition" TO "service_role";






REVOKE USAGE ON SCHEMA "public" FROM PUBLIC;
GRANT ALL ON SCHEMA "public" TO PUBLIC;
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT USAGE ON SCHEMA "staging" TO "anon";
GRANT USAGE ON SCHEMA "staging" TO "authenticated";
GRANT USAGE ON SCHEMA "staging" TO "service_role";



GRANT USAGE ON SCHEMA "transition" TO "anon";



















































































































































































































































































































































GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_meta_vector"("p_like_count" bigint, "p_dislike_count" bigint, "p_order_count" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."check_access"("lookup_franchise_id" integer, "lookup_location_id" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."check_access"("lookup_franchise_id" integer, "lookup_location_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_access"("lookup_franchise_id" integer, "lookup_location_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."check_access"("lookup_franchise_id" "uuid", "lookup_location_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."check_access"("lookup_franchise_id" "uuid", "lookup_location_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_access"("lookup_franchise_id" "uuid", "lookup_location_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_sms_log"("blast_id" "uuid", "customer_id" integer, "franchise_id" integer, "phone_number" "text", "promotion_id" integer, "order_id" integer, "cart_data" "jsonb", "expires_at" timestamp without time zone, "slug" "text", "sent_at" timestamp without time zone, "dry_run" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."create_sms_log"("blast_id" "uuid", "customer_id" integer, "franchise_id" integer, "phone_number" "text", "promotion_id" integer, "order_id" integer, "cart_data" "jsonb", "expires_at" timestamp without time zone, "slug" "text", "sent_at" timestamp without time zone, "dry_run" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_sms_log"("blast_id" "uuid", "customer_id" integer, "franchise_id" integer, "phone_number" "text", "promotion_id" integer, "order_id" integer, "cart_data" "jsonb", "expires_at" timestamp without time zone, "slug" "text", "sent_at" timestamp without time zone, "dry_run" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_api_key"() TO "anon";
GRANT ALL ON FUNCTION "public"."generate_api_key"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_api_key"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_revenue_timeseries"("start_date" timestamp with time zone, "end_date" timestamp with time zone, "franchise_id" bigint, "location_ids" integer[]) TO "anon";
GRANT ALL ON FUNCTION "public"."get_revenue_timeseries"("start_date" timestamp with time zone, "end_date" timestamp with time zone, "franchise_id" bigint, "location_ids" integer[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_revenue_timeseries"("start_date" timestamp with time zone, "end_date" timestamp with time zone, "franchise_id" bigint, "location_ids" integer[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_revenue_timeseries"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_franchise_id" bigint, "p_location_ids" bigint[]) TO "anon";
GRANT ALL ON FUNCTION "public"."get_revenue_timeseries"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_franchise_id" bigint, "p_location_ids" bigint[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_revenue_timeseries"("p_start_date" timestamp with time zone, "p_end_date" timestamp with time zone, "p_franchise_id" bigint, "p_location_ids" bigint[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_total_revenue"("p_franchise_id" integer, "p_start_time" timestamp with time zone, "p_end_time" timestamp with time zone, "p_location_id" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_total_revenue"("p_franchise_id" integer, "p_start_time" timestamp with time zone, "p_end_time" timestamp with time zone, "p_location_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_total_revenue"("p_franchise_id" integer, "p_start_time" timestamp with time zone, "p_end_time" timestamp with time zone, "p_location_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_id_by_email"("user_email" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_id_by_email"("user_email" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_id_by_email"("user_email" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_authenticated"("p_franchise_id" bigint, "p_location_id" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."is_authenticated"("p_franchise_id" bigint, "p_location_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_authenticated"("p_franchise_id" bigint, "p_location_id" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."is_franchise_owner"("lookup_franchise_id" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."is_franchise_owner"("lookup_franchise_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_franchise_owner"("lookup_franchise_id" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."is_portal_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_portal_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_portal_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."jwt_franchise_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."jwt_franchise_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."jwt_franchise_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."jwt_location_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."jwt_location_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."jwt_location_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."mark_offline_devices"() TO "anon";
GRANT ALL ON FUNCTION "public"."mark_offline_devices"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."mark_offline_devices"() TO "service_role";



GRANT ALL ON FUNCTION "public"."portal_role"() TO "anon";
GRANT ALL ON FUNCTION "public"."portal_role"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."portal_role"() TO "service_role";



GRANT ALL ON FUNCTION "public"."refresh_customer_behavior_traits"("p_customer_id" integer, "p_location_id" bigint, "p_order_method" integer, "p_order_timestamp" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."refresh_customer_behavior_traits"("p_customer_id" integer, "p_location_id" bigint, "p_order_method" integer, "p_order_timestamp" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."refresh_customer_behavior_traits"("p_customer_id" integer, "p_location_id" bigint, "p_order_method" integer, "p_order_timestamp" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."set_order_item_lineage_defaults"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_order_item_lineage_defaults"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_order_item_lineage_defaults"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_franchise_requests_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_franchise_requests_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_franchise_requests_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_elem"("v" "public"."vector", "idx" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "anon";
GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."_get_ing"("fr_id" integer, "ing_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "anon";
GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."component_transaction"("p_location_id" integer, "p_component_id" integer, "p_servings_to_prepare" numeric) TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_component"("p_component_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_component"("p_component_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_component"("p_component_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_ingredient"("p_ingredient_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_item"("p_base_item_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_item"("p_base_item_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_item"("p_base_item_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."delete_supplier"("p_supplier_data" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."get_customers_who_have_ordered"("days_since_last_order" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."get_recommendations"("p_user_id" "uuid", "p_limit" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_1"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_1"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_1"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_2"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_2"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_2"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_3"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_3"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_3"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_4"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_4"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_4"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_5"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_5"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_5"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_6"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_6"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_6"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_7"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_7"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_7"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_8"() TO "anon";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_8"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."insert_base_items_batch_8"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "staging"."inventory_transaction"("p_location_id" integer, "p_item_id" integer, "p_item_type" "text", "p_quantity_change" numeric, "p_transaction_type_id" integer, "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "staging"."queue_user_vector"() TO "anon";
GRANT ALL ON FUNCTION "staging"."queue_user_vector"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."queue_user_vector"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) TO "anon";
GRANT ALL ON FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) TO "authenticated";
GRANT ALL ON FUNCTION "staging"."receive_supplier_order"("p_supplier_order_id" integer, "p_location_id" integer) TO "service_role";



GRANT ALL ON FUNCTION "staging"."touch_ingredient_metadata"() TO "anon";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_metadata"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_metadata"() TO "service_role";



GRANT ALL ON FUNCTION "staging"."touch_ingredient_vectors"() TO "anon";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_vectors"() TO "authenticated";
GRANT ALL ON FUNCTION "staging"."touch_ingredient_vectors"() TO "service_role";












GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "acquisition"."franchise_eligibility_queries" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "acquisition"."franchise_eligibility_queries" TO "authenticated";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "acquisition"."franchise_eligibility_queries" TO "service_role";



GRANT SELECT,USAGE ON SEQUENCE "acquisition"."franchise_eligibility_queries_id_seq" TO "anon";
GRANT SELECT,USAGE ON SEQUENCE "acquisition"."franchise_eligibility_queries_id_seq" TO "authenticated";
GRANT SELECT,USAGE ON SEQUENCE "acquisition"."franchise_eligibility_queries_id_seq" TO "service_role";
























GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."agent_alerts" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."agent_alerts" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."agent_alerts" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."agent_skill_config" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."agent_skill_config" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."agent_skill_config" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."api_keys" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."api_keys" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."api_keys" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."base_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."base_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."base_items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."base_items_base_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."base_items_base_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."base_items_base_item_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."categories" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."categories" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."categories" TO "service_role";



GRANT ALL ON SEQUENCE "public"."categories_category_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."categories_category_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."categories_category_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."charge_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."charge_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."charge_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "public"."charge_statuses_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."charge_statuses_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."charge_statuses_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."charges" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."charges" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."charges" TO "service_role";



GRANT ALL ON SEQUENCE "public"."charges_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."charges_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."charges_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_containers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_containers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_containers" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_ingredients" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_preparation" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_preparation" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_preparation" TO "service_role";



GRANT ALL ON SEQUENCE "public"."component_preparation_component_preparation_event_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."component_preparation_component_preparation_event_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."component_preparation_component_preparation_event_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_quantity_behaviors" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_quantity_behaviors" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_quantity_behaviors" TO "service_role";



GRANT ALL ON SEQUENCE "public"."component_quantity_behaviors_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."component_quantity_behaviors_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."component_quantity_behaviors_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."component_types" TO "service_role";



GRANT ALL ON SEQUENCE "public"."component_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."component_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."component_types_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."components_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."components_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."components_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."container_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."container_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."container_types" TO "service_role";



GRANT ALL ON SEQUENCE "public"."container_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."container_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."container_types_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."containers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."containers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."containers" TO "service_role";



GRANT ALL ON SEQUENCE "public"."containers_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."containers_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."containers_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."customer_behavior_traits" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."customer_behavior_traits" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."customer_behavior_traits" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."customers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."customers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."customers" TO "service_role";



GRANT ALL ON SEQUENCE "public"."customers_customer_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."customers_customer_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."customers_customer_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."dashboard_layouts" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."dashboard_layouts" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."dashboard_layouts" TO "service_role";



GRANT ALL ON SEQUENCE "public"."dashboard_layouts_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."dashboard_layouts_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."dashboard_layouts_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."dashboard_widgets" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."dashboard_widgets" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."dashboard_widgets" TO "service_role";



GRANT ALL ON SEQUENCE "public"."dashboard_widgets_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."dashboard_widgets_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."dashboard_widgets_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_activation_requests" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_activation_requests" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_errors" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_errors" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_errors" TO "service_role";



GRANT ALL ON SEQUENCE "public"."device_errors_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."device_errors_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."device_errors_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_health" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_health" TO "service_role";



GRANT ALL ON SEQUENCE "public"."device_health_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."device_health_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."device_health_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_locations" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_locations" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_locations" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_settings" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_settings" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_settings" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."device_types" TO "service_role";



GRANT ALL ON SEQUENCE "public"."device_types_device_type_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."device_types_device_type_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."device_types_device_type_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."devices" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."devices" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."devices" TO "service_role";



GRANT ALL ON SEQUENCE "public"."devices_device_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."devices_device_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."devices_device_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."diagnostic_commands" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."diagnostic_commands" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."diagnostic_orders" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."diagnostic_orders" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."diagnostic_runs" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."diagnostic_runs" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."drawer_sessions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."drawer_sessions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."drawer_sessions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."drawer_sessions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."drawer_sessions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."drawer_transactions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."drawer_transactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."drawer_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."drawer_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."drawer_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."drawer_transactions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."employee_timeclock" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."employee_timeclock" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."employee_timeclock" TO "service_role";



GRANT ALL ON SEQUENCE "public"."employee_timeclock_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."employee_timeclock_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."employee_timeclock_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."employees" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."employees" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."employees" TO "service_role";



GRANT ALL ON SEQUENCE "public"."employees_employee_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."employees_employee_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."employees_employee_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."events" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."events" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."events" TO "service_role";



GRANT ALL ON SEQUENCE "public"."events_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."events_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."events_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."fndds_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."fndds_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."fndds_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "public"."fndds_ingredients_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."fndds_ingredients_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."fndds_ingredients_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_branding" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_branding" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_branding" TO "service_role";



GRANT ALL ON SEQUENCE "public"."franchise_designs_design_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."franchise_designs_design_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."franchise_designs_design_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_feature_config" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_feature_config" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_feature_config" TO "service_role";



GRANT ALL ON SEQUENCE "public"."franchise_feature_config_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."franchise_feature_config_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."franchise_feature_config_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_info" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_info" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_info" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_marketing" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_marketing" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_marketing" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_requests" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_requests" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchise_requests" TO "service_role";



GRANT ALL ON SEQUENCE "public"."franchise_requests_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."franchise_requests_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."franchise_requests_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchises" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchises" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."franchises" TO "service_role";



GRANT ALL ON SEQUENCE "public"."franchises_franchise_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."franchises_franchise_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."franchises_franchise_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."gpu_corrections" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."gpu_corrections" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."gpu_corrections" TO "service_role";



GRANT ALL ON SEQUENCE "public"."gpu_corrections_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."gpu_corrections_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."gpu_corrections_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."health" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."health" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."health" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."ingredient_categories" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."ingredient_categories" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."ingredient_categories" TO "service_role";



GRANT ALL ON SEQUENCE "public"."ingredient_categories_category_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."ingredient_categories_category_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."ingredient_categories_category_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "public"."ingredients_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."ingredients_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."ingredients_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."integration_connections" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."integration_connections" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."integration_connections" TO "service_role";



GRANT ALL ON SEQUENCE "public"."integration_connections_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."integration_connections_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."integration_connections_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."integration_orders" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."integration_orders" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."integration_orders" TO "service_role";



GRANT ALL ON SEQUENCE "public"."integration_orders_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."integration_orders_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."integration_orders_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."interactions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."interactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."interactions" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."inventory_observations" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."inventory_observations" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."inventory_observations" TO "service_role";



GRANT ALL ON SEQUENCE "public"."inventory_observations_inventory_observation_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."inventory_observations_inventory_observation_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."inventory_observations_inventory_observation_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."inventory_transactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."inventory_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."inventory_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."inventory_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."inventory_transactions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."item_components_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."item_components_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."item_components_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_rules" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_rules" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_rules" TO "service_role";



GRANT ALL ON SEQUENCE "public"."item_rules_duplicate_rule_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."item_rules_duplicate_rule_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."item_rules_duplicate_rule_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_servings_transactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_servings_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."item_servings_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."item_servings_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."item_servings_transactions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."item_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "public"."item_statuses_status_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."item_statuses_status_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."item_statuses_status_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."items_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."items_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."items_item_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."leads" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."leads" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."leads" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredient_covariance_entries" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredient_covariance_entries" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredient_covariance_entries" TO "service_role";



GRANT ALL ON SEQUENCE "public"."live_component_ingredient_cov_component_ingredient_covaria_seq1" TO "anon";
GRANT ALL ON SEQUENCE "public"."live_component_ingredient_cov_component_ingredient_covaria_seq1" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."live_component_ingredient_cov_component_ingredient_covaria_seq1" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredient_covariance_matrices" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredient_covariance_matrices" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredient_covariance_matrices" TO "service_role";



GRANT ALL ON SEQUENCE "public"."live_component_ingredient_cov_component_ingredient_covarian_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."live_component_ingredient_cov_component_ingredient_covarian_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."live_component_ingredient_cov_component_ingredient_covarian_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_component_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "public"."live_component_ingredients_component_ingredient_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."live_component_ingredients_component_ingredient_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."live_component_ingredients_component_ingredient_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_item_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_item_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."live_item_components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."live_item_components_item_component_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."live_item_components_item_component_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."live_item_components_item_component_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_closures" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_closures" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_closures" TO "service_role";



GRANT ALL ON SEQUENCE "public"."location_closures_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."location_closures_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."location_closures_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_component_units" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_component_units" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_component_units" TO "service_role";



GRANT ALL ON SEQUENCE "public"."location_component_units_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."location_component_units_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."location_component_units_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."location_components_location_component_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."location_components_location_component_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."location_components_location_component_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_ingredient_units" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_ingredient_units" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_ingredient_units" TO "service_role";



GRANT ALL ON SEQUENCE "public"."location_ingredient_units_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."location_ingredient_units_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."location_ingredient_units_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "public"."location_ingredients_location_ingredient_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."location_ingredients_location_ingredient_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."location_ingredients_location_ingredient_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_integrations" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_integrations" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_integrations" TO "service_role";



GRANT ALL ON SEQUENCE "public"."location_integrations_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."location_integrations_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."location_integrations_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_tables" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_tables" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."location_tables" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."locations" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."locations" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."locations" TO "service_role";



GRANT ALL ON SEQUENCE "public"."locations_location_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."locations_location_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."locations_location_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."marketing_consent" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."marketing_consent" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."marketing_consent" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."metrics" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."metrics" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."metrics" TO "service_role";



GRANT ALL ON SEQUENCE "public"."metrics_metric_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."metrics_metric_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."metrics_metric_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."permissions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."permissions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."permissions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."my_permissions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."my_permissions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."my_permissions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."order_item_details_detail_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."order_item_details_detail_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."order_item_details_detail_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_selected_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_selected_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_selected_components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."order_item_selected_components_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."order_item_selected_components_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."order_item_selected_components_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_selected_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_selected_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_item_selected_items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."order_item_selected_items_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."order_item_selected_items_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."order_item_selected_items_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."order_items_order_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."order_items_order_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."order_items_order_item_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_methods" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_methods" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_methods" TO "service_role";



GRANT ALL ON SEQUENCE "public"."order_methods_method_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."order_methods_method_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."order_methods_method_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "public"."order_statuses_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."order_statuses_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."order_statuses_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."order_types" TO "service_role";



GRANT ALL ON SEQUENCE "public"."order_types_order_type_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."order_types_order_type_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."order_types_order_type_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."orders" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."orders" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."orders" TO "service_role";



GRANT ALL ON SEQUENCE "public"."orders_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."orders_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."orders_order_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."outbound_messages" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."outbound_messages" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."outbound_messages" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."permissions_scoped" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."permissions_scoped" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."permissions_scoped" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."personal_marketer_runs" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."personal_marketer_runs" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."personal_marketer_runs" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."print_jobs" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."print_jobs" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."print_jobs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."print_jobs_print_job_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."print_jobs_print_job_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."print_jobs_print_job_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."printer_specs" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."printer_specs" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."printer_specs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."printer_specs_printer_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."printer_specs_printer_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."printer_specs_printer_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."promotion_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."promotion_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."promotion_types" TO "service_role";



GRANT ALL ON SEQUENCE "public"."promotion_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."promotion_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."promotion_types_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."promotions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."promotions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."promotions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."promotions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."promotions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."promotions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."receipt_components_component_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."receipt_components_component_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."receipt_components_component_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_layout" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_layout" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_layout" TO "service_role";



GRANT ALL ON SEQUENCE "public"."receipt_layout_layout_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."receipt_layout_layout_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."receipt_layout_layout_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_templates" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_templates" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipt_templates" TO "service_role";



GRANT ALL ON SEQUENCE "public"."receipt_templates_template_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."receipt_templates_template_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."receipt_templates_template_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipts" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipts" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."receipts" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."requests" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."requests" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."requests" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."rule_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."rule_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."rule_components" TO "service_role";



GRANT ALL ON SEQUENCE "public"."rule_components_duplicate_option_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."rule_components_duplicate_option_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."rule_components_duplicate_option_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."rule_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."rule_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."rule_items" TO "service_role";



GRANT ALL ON SEQUENCE "public"."rule_items_option_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."rule_items_option_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."rule_items_option_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."sales_blocks" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."sales_blocks" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."sales_blocks" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."serving_size_transactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."serving_size_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."serving_size_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."serving_size_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."serving_size_transactions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shift_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shift_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shift_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "public"."shift_statuses_shift_status_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."shift_statuses_shift_status_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."shift_statuses_shift_status_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shifts" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shifts" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shifts" TO "service_role";



GRANT ALL ON SEQUENCE "public"."shifts_shift_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."shifts_shift_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."shifts_shift_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shortened_urls" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shortened_urls" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."shortened_urls" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."site_secrets" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."site_secrets" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."site_secrets" TO "service_role";



GRANT ALL ON SEQUENCE "public"."site_secrets_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."site_secrets_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."site_secrets_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_order_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_order_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_order_items" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_order_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_order_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_order_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "public"."supplier_order_statuses_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."supplier_order_statuses_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."supplier_order_statuses_order_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_orders" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_orders" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."supplier_orders" TO "service_role";



GRANT ALL ON SEQUENCE "public"."supplier_orders_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."supplier_orders_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."supplier_orders_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."suppliers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."suppliers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."suppliers" TO "service_role";



GRANT ALL ON SEQUENCE "public"."suppliers_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."suppliers_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."suppliers_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."usage_vectors" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."usage_vectors" TO "service_role";



GRANT ALL ON SEQUENCE "public"."usage_vectors_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."usage_vectors_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."usage_vectors_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."user_settings" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."user_settings" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."user_settings" TO "service_role";



GRANT ALL ON SEQUENCE "public"."user_settings_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."user_settings_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."user_settings_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."visibility_condition_group_assignments" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."visibility_condition_group_assignments" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."visibility_condition_group_assignments" TO "service_role";



GRANT ALL ON SEQUENCE "public"."visibility_condition_group_assignments_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."visibility_condition_group_assignments_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."visibility_condition_group_assignments_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."visibility_condition_groups" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."visibility_condition_groups" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."visibility_condition_groups" TO "service_role";



GRANT ALL ON SEQUENCE "public"."visibility_condition_groups_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."visibility_condition_groups_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."visibility_condition_groups_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."wastage" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."wastage" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."wastage" TO "service_role";



GRANT ALL ON SEQUENCE "public"."wastage_wastage_event_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."wastage_wastage_event_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."wastage_wastage_event_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."work_periods" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."work_periods" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."work_periods" TO "service_role";



GRANT ALL ON SEQUENCE "public"."work_periods_work_period_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."work_periods_work_period_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."work_periods_work_period_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."zorgo_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."zorgo_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "public"."zorgo_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "public"."zorgo_ingredients_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."zorgo_ingredients_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."zorgo_ingredients_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."base_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."base_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."base_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."base_items_base_item_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."categories" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."categories" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."categories" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_categories" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_categories" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_categories" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq1" TO "anon";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq1" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."categories_category_id_seq1" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_containers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_containers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_containers" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_ingredients" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_transactions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_transactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."component_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."component_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."component_transactions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."component_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."component_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."component_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."component_types_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."components_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."components_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."components_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."container_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."container_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."container_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."container_types_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."container_types_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."container_types_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."containers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."containers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."containers" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."containers_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."containers_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."containers_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."customers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."customers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."customers" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."customers_customer_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."customers_customer_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."customers_customer_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."dashboard_layouts" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."dashboard_layouts" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."dashboard_layouts" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."dashboard_layouts_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."dashboard_layouts_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."dashboard_layouts_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."dashboard_widgets" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."dashboard_widgets" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."dashboard_widgets" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."dashboard_widgets_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."dashboard_widgets_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."dashboard_widgets_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employee_roles" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employee_roles" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employee_roles" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."employee_roles_role_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."employee_roles_role_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."employee_roles_role_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employee_shifts" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employee_shifts" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employee_shifts" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."employee_shifts_employee_shift_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."employee_shifts_employee_shift_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."employee_shifts_employee_shift_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employees" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employees" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."employees" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."employees_employee_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."employees_employee_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."employees_employee_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."franchises" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."franchises" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."franchises" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."franchise_franchise_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."franchise_franchise_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."franchise_franchise_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."franchise_order_details_view" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."franchise_order_details_view" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."franchise_order_details_view" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_constituents" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_constituents" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_constituents" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_metadata" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_metadata" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_metadata" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_transactions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_transactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_transactions" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_vectors" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_vectors" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredient_vectors" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."ingredients_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."ingredients_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."ingredients_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."inventory_transaction_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."inventory_transaction_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."inventory_transaction_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."inventory_transaction_types_transaction_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."inventory_transaction_types_transaction_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."inventory_transaction_types_transaction_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."inventory_transactions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."inventory_transactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."inventory_transactions" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."inventory_transactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."inventory_transactions_inventory_transaction_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_inventory_transaction_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."inventory_transactions_inventory_transaction_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_components" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_flavor_vectors" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_flavor_vectors" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_flavor_vectors" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."rule_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."rule_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."rule_components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."item_rule_options_option_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."item_rule_options_option_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."item_rule_options_option_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_rules" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_rules" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_rules" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."item_rules_rule_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."item_rules_rule_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."item_rules_rule_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."item_statuses" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."items_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."items_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."items_item_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."location_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."location_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."location_components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."location_components_location_component_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."location_components_location_component_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."location_components_location_component_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."location_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."location_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."location_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."location_ingredients_location_ingredient_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."locations" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."locations" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."locations" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."locations_location_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."locations_location_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."locations_location_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_item_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_item_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_item_components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_item_details_order_component_modification_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_items_order_item_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_items_order_item_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_items_order_item_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_methods" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_methods" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_methods" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_methods_method_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_methods_method_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_methods_method_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_statuses_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_statuses_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_statuses_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."order_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."order_types_order_type_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."order_types_order_type_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."order_types_order_type_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."orders" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."orders" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."orders" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."orders_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."orders_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."orders_order_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."print_jobs" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."print_jobs" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."print_jobs" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."print_jobs_print_job_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."print_jobs_print_job_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."print_jobs_print_job_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."promotion_types" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."promotion_types" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."promotion_types" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."promotions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."promotions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."promotions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."promotions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."promotions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."promotions" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_components" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_components" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_components" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."receipt_components_component_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."receipt_components_component_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."receipt_components_component_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_layout" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_layout" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_layout" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."receipt_layout_layout_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."receipt_layout_layout_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."receipt_layout_layout_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_templates" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_templates" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."receipt_templates" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."receipt_templates_template_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."receipt_templates_template_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."receipt_templates_template_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."recommendation_computation_queue" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."recommendation_computation_queue" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."recommendation_computation_queue" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."recommendation_computation_queue_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."recommendation_computation_queue_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."recommendation_computation_queue_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."rule_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."rule_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."rule_items" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."work_periods" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."work_periods" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."work_periods" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."shift_blocks_block_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."shift_blocks_block_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."shift_blocks_block_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."shift_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."shift_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."shift_statuses" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."shift_statuses_shift_status_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."shift_statuses_shift_status_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."shift_statuses_shift_status_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."shifts" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."shifts" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."shifts" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."shifts_shift_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."shifts_shift_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."shifts_shift_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."spatial_ref_sys" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."spatial_ref_sys" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."spatial_ref_sys" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_order_items" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_order_items" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_order_items" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."supplier_order_items_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."supplier_order_items_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."supplier_order_items_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_order_statuses" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_order_statuses" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_order_statuses" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_orders" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_orders" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."supplier_orders" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."supplier_orders_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."supplier_orders_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."supplier_orders_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."supplier_status_supplier_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."supplier_status_supplier_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."supplier_status_supplier_order_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."suppliers" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."suppliers" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."suppliers" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."suppliers_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."suppliers_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."suppliers_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."temporary_orders" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."temporary_orders" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."temporary_orders" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."temporary_orders_temporary_order_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."temporary_orders_temporary_order_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."temporary_orders_temporary_order_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_interactions" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_interactions" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_interactions" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_interactions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_interactions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_interactions_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_settings" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_settings" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_settings" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_settings_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_settings_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_settings_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_clouds" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_clouds" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_clouds" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_taste_clouds_cloud_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_personalities" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_personalities" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_personalities" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."user_taste_personalities_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."user_taste_personalities_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."user_taste_personalities_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_vectors" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_vectors" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."user_taste_vectors" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."vector_generation_queue" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."vector_generation_queue" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."vector_generation_queue" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."vector_similarity_cache" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."vector_similarity_cache" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."vector_similarity_cache" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."vector_similarity_cache_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."vector_similarity_cache_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."vector_similarity_cache_id_seq" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."zorgo_ingredients" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."zorgo_ingredients" TO "authenticated";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE "staging"."zorgo_ingredients" TO "service_role";



GRANT ALL ON SEQUENCE "staging"."zorgo_ingredients_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "staging"."zorgo_ingredients_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "staging"."zorgo_ingredients_id_seq" TO "service_role";



GRANT SELECT ON TABLE "transition"."base_items" TO "anon";



GRANT SELECT ON TABLE "transition"."categories" TO "anon";



GRANT SELECT ON TABLE "transition"."items" TO "anon";



GRANT SELECT ON TABLE "transition"."locations" TO "anon";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "acquisition" GRANT SELECT,USAGE ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "acquisition" GRANT SELECT,USAGE ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "acquisition" GRANT SELECT,USAGE ON SEQUENCES TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "acquisition" GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "acquisition" GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "acquisition" GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON SEQUENCES TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT ALL ON FUNCTIONS TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "staging" GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLES TO "service_role";



























-- Audit finding C2 (originally 20260727_revoke_anon_grants.sql and
-- 20260727_revoke_anon_diagnostics.sql, now archived). Supabase's bootstrap
-- ALTER DEFAULT PRIVILEGES grants anon ALL on every table created in public, so
-- this must run after the CREATE TABLEs above to reproduce production's state.
revoke all on table
	public.inventory_transactions,
	public.device_activation_requests,
	public.drawer_sessions,
	public.usage_vectors,
	public.item_servings_transactions,
	public.serving_size_transactions,
	public.device_health,
	public.diagnostic_runs,
	public.diagnostic_orders,
	public.diagnostic_commands
from anon;

RESET ALL;
