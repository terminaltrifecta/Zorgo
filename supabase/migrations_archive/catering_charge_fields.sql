alter table charges
  add column if not exists setup_intent_id    text,
  add column if not exists payment_method_id  text,
  add column if not exists stripe_customer_id text;
