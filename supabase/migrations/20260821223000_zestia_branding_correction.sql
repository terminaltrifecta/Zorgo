-- ZOR-393: correct franchise_branding for Zestia (franchise 15).
-- primary matches the Modish checklist / Zestia-BrandGuidelines-V2.pdf's "Zestia Red".
-- accent was a leftover purple default (#9943E9) — Zestia has no purple; #A30F12 is the
-- brand guide's "Zestia Red Shade", already used site-wide as the hover/active red.
-- backgroundBase stays #FFFFFF (already correct — the brand guide requires a white
-- background) and fontFamily stays "Inter" (self-hosted Gotham SSm support landed in
-- ZOR-391, but the site directory that will hold public/fonts/ doesn't exist yet — see
-- the note on ZOR-407).
update franchise_branding
set "primary" = '#D91418',
    accent = '#A30F12'
where franchise_id = 15;
