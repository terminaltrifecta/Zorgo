-- ZOR-407 step 3 of the self-hosted-font recipe on ZOR-393's comment: the site
-- directory now exists (ZorgoRestaurants/apps/sites/zestia) and its public/fonts/
-- holds the 7 licensed GothamSSm-*.woff files, so hasSelfHostedFonts() in
-- @zorgo/next/server suppresses the Google Fonts @import and branding.css can
-- name the real brand typeface. Left as "Inter" by ZOR-393 only because that
-- directory did not exist yet.
--
-- Depends on 20260821223000_zestia_branding_correction.sql (ZOR-393), which is
-- still UNAPPLIED as of 2026-08-27 — the live row is primary #e51f1f /
-- accent #9943E9. Apply that one first, or Zestia stays on the wrong red.
update franchise_branding
set "fontFamily" = 'Gotham SSm'
where franchise_id = 15;
