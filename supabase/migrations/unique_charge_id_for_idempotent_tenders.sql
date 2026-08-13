-- Cash charges post a client-generated idempotency key as charge_id and are retried
-- on network failure; without this a lost response settles a second charge.

CREATE UNIQUE INDEX IF NOT EXISTS charges_charge_id_unique
	ON charges (charge_id)
	WHERE charge_id IS NOT NULL;
