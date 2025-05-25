SET session_replication_role = replica;

--
-- PostgreSQL database dump
--

-- Dumped from database version 15.8
-- Dumped by pg_dump version 15.8

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: audit_log_entries; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--


-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."users" ("instance_id", "id", "aud", "role", "email", "encrypted_password", "email_confirmed_at", "invited_at", "confirmation_token", "confirmation_sent_at", "recovery_token", "recovery_sent_at", "email_change_token_new", "email_change", "email_change_sent_at", "last_sign_in_at", "raw_app_meta_data", "raw_user_meta_data", "is_super_admin", "created_at", "updated_at", "phone", "phone_confirmed_at", "phone_change", "phone_change_token", "phone_change_sent_at", "email_change_token_current", "email_change_confirm_status", "banned_until", "reauthentication_token", "reauthentication_sent_at", "is_sso_user", "deleted_at", "is_anonymous") VALUES
	('00000000-0000-0000-0000-000000000000', '2c71ff69-c18c-4026-8055-d83c261ba194', 'authenticated', 'authenticated', NULL, '', NULL, NULL, '', NULL, '', NULL, '', '', NULL, '2024-12-07 01:16:25.318257+00', '{}', '{"cart": [{"item_id": 2, "comments": "", "quantity": 2, "item_name": "Chicken"}, {"item_id": 1, "comments": "", "quantity": 1, "item_name": "Carne Asada"}], "email": "", "amount": 540, "location": 0}', NULL, '2024-12-07 01:16:25.296549+00', '2024-12-07 01:16:25.350919+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, true),
	('00000000-0000-0000-0000-000000000000', '29fe5a53-ecea-461b-9bbf-bcf0e7d05381', 'authenticated', 'authenticated', NULL, '', NULL, NULL, '', NULL, '', NULL, '', '', NULL, '2024-12-07 01:20:03.397622+00', '{}', '{"cart": [{"item_id": 2, "comments": "", "quantity": 2, "item_name": "Chicken"}, {"item_id": 1, "comments": "", "quantity": 1, "item_name": "Carne Asada"}], "email": "", "amount": 540, "location": 0}', NULL, '2024-12-07 01:20:03.393549+00', '2024-12-07 01:20:03.40103+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, true),
	('00000000-0000-0000-0000-000000000000', 'b564fad8-2983-4607-974e-886354094102', 'authenticated', 'authenticated', NULL, '', NULL, NULL, '', NULL, '', NULL, '', '', NULL, '2024-12-07 01:20:03.413789+00', '{}', '{"cart": [{"item_id": 2, "comments": "", "quantity": 2, "item_name": "Chicken"}, {"item_id": 1, "comments": "", "quantity": 1, "item_name": "Carne Asada"}], "email": "", "amount": 540, "location": 0}', NULL, '2024-12-07 01:20:03.409792+00', '2024-12-07 01:20:03.416278+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, true),
	('00000000-0000-0000-0000-000000000000', '1550c952-636f-4286-83a8-be581ec62b3f', 'authenticated', 'authenticated', 'aaiden798@gmail.com', NULL, '2025-01-22 20:29:06.042172+00', NULL, '', NULL, '', NULL, '', '', NULL, '2025-02-14 18:09:55.843281+00', '{"provider": "google", "providers": ["google"]}', '{"iss": "https://accounts.google.com", "sub": "102370355033042205443", "name": "Aiden A", "email": "aaiden798@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocIez-LUe_y-Ul0QGo1P8RpmWZ-CdxNp5x91nEPh2GGDf__N7Q=s96-c", "full_name": "Aiden A", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocIez-LUe_y-Ul0QGo1P8RpmWZ-CdxNp5x91nEPh2GGDf__N7Q=s96-c", "provider_id": "102370355033042205443", "email_verified": true, "phone_verified": false}', NULL, '2025-01-22 20:29:05.993722+00', '2025-02-14 18:09:55.868284+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false),
	('00000000-0000-0000-0000-000000000000', 'fd082ac7-92fc-425a-9707-e8af08a9903f', 'authenticated', 'authenticated', 'clawsorgo@gmail.com', NULL, '2025-01-19 01:13:37.262644+00', NULL, '', NULL, '', NULL, '', '', NULL, '2025-02-20 21:11:57.455813+00', '{"provider": "google", "providers": ["google"]}', '{"iss": "https://accounts.google.com", "sub": "106809676594930979830", "name": "claws", "email": "clawsorgo@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocL3Ni83jPpqnxVJ1YC1GEYd_9A9DsU8IlSoL8FFFpvTYCGKaQ=s96-c", "full_name": "claws", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocL3Ni83jPpqnxVJ1YC1GEYd_9A9DsU8IlSoL8FFFpvTYCGKaQ=s96-c", "provider_id": "106809676594930979830", "email_verified": true, "phone_verified": false}', NULL, '2025-01-19 01:13:37.235263+00', '2025-02-23 00:29:46.611149+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false),
	('00000000-0000-0000-0000-000000000000', '0c96c9b2-29eb-4755-915e-2cf6e30009f3', 'authenticated', 'public', 'kcjayd@gmail.com', NULL, '2025-02-08 22:58:02.532803+00', NULL, '', NULL, '', NULL, '', '', NULL, '2025-02-18 23:05:00.588023+00', '{"provider": "google", "providers": ["google"]}', '{"iss": "https://accounts.google.com", "sub": "110985164002860339578", "name": "casey donegan", "email": "kcjayd@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocIF6v8oqdT_H40NfumNbs7VbJM-OR759mmytFFFrLyhr1EB7_yZzg=s96-c", "full_name": "casey donegan", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocIF6v8oqdT_H40NfumNbs7VbJM-OR759mmytFFFrLyhr1EB7_yZzg=s96-c", "provider_id": "110985164002860339578", "email_verified": true, "phone_verified": false}', NULL, '2025-02-08 22:58:02.514837+00', '2025-02-18 23:05:00.595783+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false),
	('00000000-0000-0000-0000-000000000000', '8938ff24-9e9a-499e-91a6-efad7af6cb47', 'authenticated', 'authenticated', 'gmandwee@gmail.com', NULL, '2025-02-02 01:38:21.04481+00', NULL, '', NULL, '', NULL, '', '', NULL, '2025-02-02 01:38:43.53736+00', '{"provider": "google", "providers": ["google"]}', '{"iss": "https://accounts.google.com", "sub": "107658241151796147890", "name": "Gio Mandwee", "email": "gmandwee@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocJ4CWKKkhvsvHviCskdle8VukTr7YGAJEBQUVHrKFlIIJDNV9XoSA=s96-c", "full_name": "Gio Mandwee", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocJ4CWKKkhvsvHviCskdle8VukTr7YGAJEBQUVHrKFlIIJDNV9XoSA=s96-c", "provider_id": "107658241151796147890", "email_verified": true, "phone_verified": false}', NULL, '2025-02-02 01:38:21.003432+00', '2025-02-02 20:29:43.020423+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false),
	('00000000-0000-0000-0000-000000000000', 'd65d50c7-3bf4-4c33-8c50-99b851beed8d', 'authenticated', 'authenticated', 'terminaltrifecta@gmail.com', NULL, '2025-02-09 20:43:44.396306+00', NULL, '', NULL, '', NULL, '', '', NULL, '2025-02-20 00:17:14.099959+00', '{"provider": "google", "providers": ["google"]}', '{"iss": "https://accounts.google.com", "sub": "117907900346519380979", "name": "Terminal Trifecta", "email": "terminaltrifecta@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocLWJHx5Cubcr4lVNyW5MZCtYOOT85MEckNd2K_JM_xr02eCHg=s96-c", "full_name": "Terminal Trifecta", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocLWJHx5Cubcr4lVNyW5MZCtYOOT85MEckNd2K_JM_xr02eCHg=s96-c", "provider_id": "117907900346519380979", "email_verified": true, "phone_verified": false}', NULL, '2025-02-09 20:43:44.348891+00', '2025-02-22 23:45:23.441354+00', NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false);


--
-- Data for Name: identities; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."identities" ("provider_id", "user_id", "identity_data", "provider", "last_sign_in_at", "created_at", "updated_at", "id") VALUES
	('106809676594930979830', 'fd082ac7-92fc-425a-9707-e8af08a9903f', '{"iss": "https://accounts.google.com", "sub": "106809676594930979830", "name": "claws", "email": "clawsorgo@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocL3Ni83jPpqnxVJ1YC1GEYd_9A9DsU8IlSoL8FFFpvTYCGKaQ=s96-c", "full_name": "claws", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocL3Ni83jPpqnxVJ1YC1GEYd_9A9DsU8IlSoL8FFFpvTYCGKaQ=s96-c", "provider_id": "106809676594930979830", "email_verified": true, "phone_verified": false}', 'google', '2025-01-19 01:13:37.255707+00', '2025-01-19 01:13:37.255755+00', '2025-02-20 21:11:57.450132+00', 'c2941853-cad4-427a-a84c-11adb21b88b5'),
	('110985164002860339578', '0c96c9b2-29eb-4755-915e-2cf6e30009f3', '{"iss": "https://accounts.google.com", "sub": "110985164002860339578", "name": "casey donegan", "email": "kcjayd@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocIF6v8oqdT_H40NfumNbs7VbJM-OR759mmytFFFrLyhr1EB7_yZzg=s96-c", "full_name": "casey donegan", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocIF6v8oqdT_H40NfumNbs7VbJM-OR759mmytFFFrLyhr1EB7_yZzg=s96-c", "provider_id": "110985164002860339578", "email_verified": true, "phone_verified": false}', 'google', '2025-02-08 22:58:02.529067+00', '2025-02-08 22:58:02.529138+00', '2025-02-18 23:05:00.579342+00', '7fd10106-2a05-45b4-acfc-c7f80b71831e'),
	('107658241151796147890', '8938ff24-9e9a-499e-91a6-efad7af6cb47', '{"iss": "https://accounts.google.com", "sub": "107658241151796147890", "name": "Gio Mandwee", "email": "gmandwee@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocJ4CWKKkhvsvHviCskdle8VukTr7YGAJEBQUVHrKFlIIJDNV9XoSA=s96-c", "full_name": "Gio Mandwee", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocJ4CWKKkhvsvHviCskdle8VukTr7YGAJEBQUVHrKFlIIJDNV9XoSA=s96-c", "provider_id": "107658241151796147890", "email_verified": true, "phone_verified": false}', 'google', '2025-02-02 01:38:21.034233+00', '2025-02-02 01:38:21.034345+00', '2025-02-02 01:38:43.53456+00', '95600893-fde2-4a96-81e5-4a845af67cba'),
	('102370355033042205443', '1550c952-636f-4286-83a8-be581ec62b3f', '{"iss": "https://accounts.google.com", "sub": "102370355033042205443", "name": "Aiden A", "email": "aaiden798@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocIez-LUe_y-Ul0QGo1P8RpmWZ-CdxNp5x91nEPh2GGDf__N7Q=s96-c", "full_name": "Aiden A", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocIez-LUe_y-Ul0QGo1P8RpmWZ-CdxNp5x91nEPh2GGDf__N7Q=s96-c", "provider_id": "102370355033042205443", "email_verified": true, "phone_verified": false}', 'google', '2025-01-22 20:29:06.027373+00', '2025-01-22 20:29:06.027449+00', '2025-02-14 18:09:55.819476+00', 'b044dbbc-fa0d-43c1-b2db-abd29c93c723'),
	('117907900346519380979', 'd65d50c7-3bf4-4c33-8c50-99b851beed8d', '{"iss": "https://accounts.google.com", "sub": "117907900346519380979", "name": "Terminal Trifecta", "email": "terminaltrifecta@gmail.com", "picture": "https://lh3.googleusercontent.com/a/ACg8ocLWJHx5Cubcr4lVNyW5MZCtYOOT85MEckNd2K_JM_xr02eCHg=s96-c", "full_name": "Terminal Trifecta", "avatar_url": "https://lh3.googleusercontent.com/a/ACg8ocLWJHx5Cubcr4lVNyW5MZCtYOOT85MEckNd2K_JM_xr02eCHg=s96-c", "provider_id": "117907900346519380979", "email_verified": true, "phone_verified": false}', 'google', '2025-02-09 20:43:44.383258+00', '2025-02-09 20:43:44.383311+00', '2025-02-20 00:17:14.091164+00', 'de3ae0fc-72f8-4f85-8cd7-98228dc490e8');


--
-- Data for Name: instances; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: sessions; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--
-- Data for Name: mfa_amr_claims; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--

INSERT INTO "auth"."mfa_amr_claims" ("session_id", "created_at", "updated_at", "authentication_method", "id") VALUES
	('1a205fa5-a487-4092-9a50-77d6a5586ee4', '2024-12-07 01:16:25.360487+00', '2024-12-07 01:16:25.360487+00', 'anonymous', 'eaded160-03fc-440c-8fd9-003ef0c9e51e'),
	('aa9ed019-113b-4ee5-8ef6-58726fb66fad', '2024-12-07 01:20:03.401463+00', '2024-12-07 01:20:03.401463+00', 'anonymous', '78cc19b0-4912-4d10-b400-dc83c18f9082'),
	('bc8e9709-2567-40cf-b0ab-bc74dcbf6706', '2024-12-07 01:20:03.416737+00', '2024-12-07 01:20:03.416737+00', 'anonymous', '14ef0c68-f66d-46cf-84cf-9913427b17a4'),
	('805169cb-cd7d-41f1-85d2-0c73ecd38aca', '2025-02-19 21:58:51.68344+00', '2025-02-19 21:58:51.68344+00', 'oauth', '66c7b3de-fc76-438b-aaa5-b3244df33f09'),
	('b19a911d-46a5-465f-85ab-52ea779cde45', '2025-02-20 00:08:50.94068+00', '2025-02-20 00:08:50.94068+00', 'oauth', 'e06fc6eb-04cf-49f2-a809-855b0822810b'),
	('6ea5d5f1-5823-4be1-a075-e49915087588', '2025-02-20 00:09:00.177758+00', '2025-02-20 00:09:00.177758+00', 'oauth', '1f2fea7c-2776-474c-b146-a6d6cf2a52ce'),
	('21cbb22b-46ee-40fa-a7e8-8ef9cda5045b', '2025-02-20 00:17:14.107714+00', '2025-02-20 00:17:14.107714+00', 'oauth', '84de07b8-9c35-4b7a-91a7-62a4dd738185'),
	('1f54211c-aaa6-4577-9d4a-e0f2cab62bfb', '2025-02-20 16:01:18.601805+00', '2025-02-20 16:01:18.601805+00', 'oauth', 'fad093b7-8de7-4028-b103-e736a547b5dc'),
	('539f4bff-bec8-4687-8b9c-5c35ac762384', '2025-02-20 21:09:52.397917+00', '2025-02-20 21:09:52.397917+00', 'oauth', 'bf208143-067f-4aa3-a897-6f526421bd8a'),
	('1fd0d719-79c6-4ad6-b825-f1ab857fb444', '2025-02-20 21:11:57.459895+00', '2025-02-20 21:11:57.459895+00', 'oauth', 'fff1e974-bbc0-4702-8b84-7560a622fb71'),
	('6aea0db1-e4cc-4381-b0b2-5b49c0732f4d', '2025-02-02 01:38:43.540786+00', '2025-02-02 01:38:43.540786+00', 'oauth', '66608a62-faa4-4e7c-8c71-bf4a45a44f68');


--
-- Data for Name: mfa_factors; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: mfa_challenges; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: one_time_tokens; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: saml_relay_states; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: sso_domains; Type: TABLE DATA; Schema: auth; Owner: supabase_auth_admin
--



--
-- Data for Name: key; Type: TABLE DATA; Schema: pgsodium; Owner: supabase_admin
--



--
-- Data for Name: category; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."category" ("category_id", "name") VALUES
	(1, 'Breakfast'),
	(2, 'Burritos'),
	(3, 'Quesadillas'),
	(4, 'Bowls'),
	(5, 'Gourmet Tacos'),
	(6, 'Tacos'),
	(7, 'Specials'),
	(8, 'Sides'),
	(9, 'Desserts and Drinks');


--
-- Data for Name: customers; Type: TABLE DATA; Schema: public; Owner: postgres
--

--
-- Data for Name: franchise; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."franchise" ("franchise_id", "name") VALUES
	(1, 'Amigos Street Tacos'),
	(2, 'Zorgo Culinary Services');


--
-- Data for Name: status; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."status" ("status_id", "name") VALUES
	(1, 'Available'),
	(2, 'Unavailable'),
	(3, 'Requested'),
	(4, 'Accepted'),
	(5, 'Rejected'),
	(6, 'Picked Up');


--
-- Data for Name: items; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."items" ("item_id", "franchise_id", "name", "price", "ingredients", "status_id", "category_id") VALUES
	(2, 1, 'Chicken Taco', 3, '["Chicken"]', 1, 6),
	(324, 1, 'Chicken Enchiladas', 14, '["Three enchiladas, topped with salsa and lettuce, with a side of rice and beans"]', 1, 7),
	(1, 1, 'Carne Asada Taco', 3, '["Carne Asada"]', 1, 6),
	(290, 1, 'California Quesadilla', 12, '["Chicken", "lettuce", "cheese", "ranch", "bacon", "avocado", "mixed cheese"]', 1, 3),
	(281, 1, 'Breakfast Burrito #2', 7, '["Bacon", "egg", "cheddar", "hash browns", "tortilla"]', 1, 1),
	(282, 1, 'Breakfast Burrito #3', 7, '["Carne asada", "eggs", "pico de gallo", "melted cheese", "tortilla"]', 1, 1),
	(284, 1, 'Huevos Rancheros', 7, '["Three eggs", "grilled onions", "tomatoes", "cilantro", "tortillas"]', 1, 1),
	(285, 1, 'California Burrito', 11, '["Rice", "beans", "cheese", "chicken", "grilled onions", "tomatoes", "cilantro"]', 1, 2),
	(335, 1, 'Tamales', 2.5, '["Tamales"]', 1, 8),
	(287, 1, 'Carne Asada Burrito', 11, '["Rice", "beans", "steak", "grilled onions", "peppers"]', 1, 2),
	(288, 1, 'Grilled Vegetables Burrito', 11, '["Rice", "beans", "cheese", "grilled onions", "tomatoes", "peppers"]', 1, 2),
	(289, 1, 'Beef and Cheese Burrito', 11, '["Rice", "lettuce", "ground beef", "cheese"]', 1, 2),
	(286, 1, 'Chicken Fajitas Burrito', 12, '["Rice", "grilled onions", "peppers", "tomatoes", "chicken"]', 1, 2),
	(291, 1, 'Chicken Quesadilla', 11, '["Chicken", "cheese", "grilled onions", "peppers"]', 1, 3),
	(292, 1, 'BBQ Chicken Quesadilla', 11, '["Chicken", "cheese", "grilled onions", "peppers", "BBQ sauce"]', 1, 3),
	(293, 1, 'Carne Asada Quesadilla', 12, '["Steak", "cheese", "grilled onions", "peppers"]', 1, 3),
	(294, 1, 'Shrimp Quesadilla', 13, '["Shrimp", "cheese", "grilled onions", "peppers"]', 1, 3),
	(300, 1, 'Taco Salad Bowl', 12, '["Rice", "lettuce", "ground beef", "pico de gallo", "cheese", "spicy ranch"]', 1, 4),
	(299, 1, 'Chicken Fajitas Bowl', 12, '["Rice", "chicken", "grilled onions", "peppers", "tomatoes"]', 1, 4),
	(298, 1, 'Carne Asada Bowl', 12, '["Rice", "black beans", "grilled onions", "peppers", "carne asada"]', 1, 4),
	(297, 1, 'Chicken Mole Bowl', 12, '["Rice", "grilled chicken", "mole sauce"]', 1, 4),
	(296, 1, 'Grilled Vegetables Bowl', 12, '["Rice", "black beans", "grilled onions", "peppers", "tomatoes", "guacamole"]', 1, 4),
	(295, 1, 'Grilled Chicken Bowl', 12, '["Rice", "black beans", "grilled onions", "peppers", "guacamole", "tortilla strips"]', 1, 4),
	(306, 1, 'Veggie Taco', 3.95, '["Rice", "refried beans", "grilled veggies", "pico de gallo", "guacamole"]', 1, 5),
	(305, 1, 'Taco Campechano', 3.95, '["Soft corn tortilla", "steak", "chorizo", "cilantro", "onions"]', 1, 5),
	(304, 1, 'Taco Loco', 3.95, '["Corn tortilla with cheese", "shredded steak", "shrimp", "coleslaw", "pico", "ranch"]', 1, 5),
	(303, 1, 'Quesadilla Ranchera', 3.95, '["Soft flour tortilla", "cheese", "choice of meat", "cilantro", "onions"]', 1, 5),
	(302, 1, 'Taco Ranchero', 3.95, '["Corn tostada", "grilled cheese", "choice of meat", "cilantro", "onions"]', 1, 5),
	(313, 1, 'Chorizo Taco', 3, '["Chorizo"]', 1, 6),
	(301, 1, 'Meatlovers Taco', 3.95, '["Soft corn taco", "pork", "chicken", "beef steak", "cilantro", "onions"]', 1, 5),
	(312, 1, 'Suadero Taco', 3, '["Suadero"]', 1, 6),
	(310, 1, 'Al Pastor Taco', 3, '["Al pastor"]', 1, 6),
	(311, 1, 'Carnitas Taco', 3, '["Carnitas"]', 1, 6),
	(309, 1, 'Ground Beef Taco', 3, '["Ground beef"]', 1, 6),
	(328, 1, 'Chips & Guacamole', 5.5, '["Chips", "guacamole"]', 1, 8),
	(327, 1, 'Taco Dinner', 14, '["Three Tacos and a side of rice and beans"]', 1, 7),
	(326, 1, 'Tamales Dinner', 14, '["Three tamales and a side of rice and beans"]', 1, 7),
	(325, 1, 'Combo Dinner', 14, '["Tamale, Taco, Quesadilla Ranchera and a side of Rice and Beans"]', 1, 7),
	(314, 1, 'Shrimp Tostada', 4.25, '["Crispy tostada", "coleslaw", "pico de Gallo", "shrimp"]', 1, 7),
	(316, 1, 'Birria Tacos', 14, '["Three tacos crispy corn tacos with cheese, shredded steak and a side of consome"]', 1, 7),
	(280, 1, 'Breakfast Burrito #1', 7, '["Chorizo", "egg", "grilled onions", "tomatoes", "cilantro", "jalapenos", "tortilla"]', 1, 1),
	(318, 1, 'Crunch Wrap', 14, '["Refried beans", "ground beef", "lettuce", "cheese", "sour cream"]', 1, 7),
	(317, 1, 'Nacho Supreme', 13.5, '["Shredded cheese, ground beef, pico de Gallo, nachos with refried beans, nacho cheese, guacamole & spicy ranch"]', 1, 7),
	(319, 1, 'Crunch Birria', 11, '["Cheese", "shredded steak", "cilantro", "onion"]', 1, 7),
	(320, 1, 'Birria Taco Dinner', 16, '["Birria tacos", "rice", "beans", "consome sauce"]', 1, 7),
	(321, 1, 'Quesabirria Dinner', 18, '["Shredded steak", "cheese", "cilantro", "onion", "rice", "beans", "consome"]', 1, 7),
	(322, 1, 'Chicken Tostada', 4, '["Beans", "Chicken", "lettuce", "queso fresco", "salsa verde"]', 1, 7),
	(323, 1, 'Asada Fries', 13.5, '["Fries, steak, Queso, Melted Cheese, Pico, Guac, Spicy Ranch"]', 1, 7),
	(338, 1, 'Tres Leches Cake', 5.5, '["Cake"]', 1, 9),
	(329, 1, 'Chips & Queso', 5, '["Chips", "queso"]', 1, 8),
	(330, 1, 'Choriqueso & Chips', 6, '["Choriqueso", "chips"]', 1, 8),
	(331, 1, '8 oz Chips & Guacamole', 8.75, '["8 oz chips", "guacamole"]', 1, 8),
	(332, 1, '8 oz Chips & Queso', 8, '["8 oz chips", "queso"]', 1, 8),
	(333, 1, '12 oz Chips & Guacamole', 10, '["12 oz chips", "guacamole"]', 1, 8),
	(334, 1, '12 oz Chips & Queso', 9.5, '["12 oz chips", "queso"]', 1, 8),
	(336, 1, 'Side Rice', 3.75, '["Rice"]', 1, 8),
	(337, 1, 'Side Beans', 3.75, '["Beans"]', 1, 8),
	(339, 1, 'Mini Chocolate Cake', 5.25, '["Cake"]', 1, 9),
	(340, 1, 'Cheese Cake', 5.5, '["Cake"]', 1, 9),
	(341, 1, 'Tiramisu Cake', 4.75, '["Cake"]', 1, 9),
	(342, 1, 'Carrot Cake', 4.75, '["Cake"]', 1, 9),
	(343, 1, 'Churros (Soft)', 2.5, '["Churros"]', 1, 9),
	(344, 1, 'Rice Pudding', 4, '["Pudding"]', 1, 9),
	(315, 1, 'Shrimp Tacos', 14, '["Three soft corn tacos with coleslaw, pico de Gallo, grilled shrimp and spicy ranch"]', 1, 7),
	(345, 1, 'Picante Street Corn', 4.75, '["Corn"]', 1, 9),
	(346, 1, 'Mango Street Corn', 5.5, '["Corn"]', 1, 9),
	(347, 1, 'Mangonada', 5.75, '["Mango"]', 1, 9);


--
-- Data for Name: locations; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."locations" ("location_id", "location", "franchise_id", "schedule", "location_name", "user_id", "monday_open", "monday_close", "tuesday_open", "tuesday_close", "wednesday_open", "wednesday_close", "thursday_open", "thursday_close", "friday_open", "friday_close", "saturday_open", "saturday_close", "sunday_open", "sunday_close", "force_close") VALUES
	(7, '0101000020E61000008A4E42CCA54645401D703E5A58C454C0', 2, NULL, 'April Lane', '8938ff24-9e9a-499e-91a6-efad7af6cb47', '00:00:00', '23:59:00', '00:00:00', '23:59:00', '00:00:00', '23:59:00', '00:00:00', '23:59:00', '00:00:00', '23:59:00', '00:00:00', '23:59:00', '00:00:00', '23:59:00', false),
	(2, '0101000020E6100000565DFD7D3F4A4540AE8D7EB946C354C0', 1, NULL, '17 Mile Road', 'fd082ac7-92fc-425a-9707-e8af08a9903f', '09:30:00', '21:30:00', '09:30:00', '21:30:00', '09:30:00', '21:30:00', '09:30:00', '21:30:00', '09:30:00', '21:30:00', '09:30:00', '21:30:09', '09:30:00', '19:30:00', false),
	(3, '0101000020E61000001B585C47EF44454076ABF15888BF54C0', 1, NULL, '14 Mile Road', 'd65d50c7-3bf4-4c33-8c50-99b851beed8d', '09:00:00', '20:30:00', '09:00:00', '20:30:00', '09:00:00', '20:30:00', '09:00:00', '20:30:00', '09:00:00', '20:30:00', '10:00:00', '20:30:00', '09:00:00', '19:30:00', false),
	(4, '0101000020E610000086B31A1BCE3A4540560DFD1FA2B954C0', 1, NULL, 'St. Clair Shores', 'd65d50c7-3bf4-4c33-8c50-99b851beed8d', '08:00:00', '21:30:00', '08:00:00', '21:30:00', '08:00:00', '21:30:00', '08:00:00', '21:30:00', '08:00:00', '21:30:00', '08:00:00', '21:30:00', '08:00:00', '19:30:00', false);


--
-- Data for Name: modifications; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."modifications" ("modification_id", "name", "price", "category_id", "item_id", "franchise_id", "modification_category_id", "flavor_delta") VALUES
	(1, 'Add Cheese', 0.25, 6, NULL, 1, NULL, NULL),
	(2, 'Add Limes', 0.25, 6, NULL, 1, NULL, NULL),
	(3, 'Add Lettuce', 0.50, 6, NULL, 1, NULL, NULL),
	(4, 'Add Beans', 0.50, 2, NULL, 1, NULL, NULL),
	(6, 'Extra Crispy', 0.10, 3, NULL, 1, NULL, NULL),
	(5, 'Add Sour Cream', 0.30, 3, NULL, 1, NULL, NULL);


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

--
-- Data for Name: realtime_metrics; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO "public"."realtime_metrics" ("location_id", "order_rate") VALUES
	(2, 0),
	(3, 0),
	(4, 0);


--
-- Data for Name: spatial_ref_sys; Type: TABLE DATA; Schema: public; Owner: supabase_admin
--



--
-- Data for Name: temporary_orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE SET; Schema: auth; Owner: supabase_auth_admin
--

SELECT pg_catalog.setval('"auth"."refresh_tokens_id_seq"', 387, true);


--
-- Name: key_key_id_seq; Type: SEQUENCE SET; Schema: pgsodium; Owner: supabase_admin
--

SELECT pg_catalog.setval('"pgsodium"."key_key_id_seq"', 1, false);


--
-- Name: category_category_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."category_category_id_seq"', 10, true);


--
-- Name: customers_customer_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."customers_customer_id_seq"', 80, true);


--
-- Name: franchise_franchise_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."franchise_franchise_id_seq"', 2, true);


--
-- Name: items_item_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."items_item_id_seq"', 375, true);


--
-- Name: locations_location_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."locations_location_id_seq"', 7, true);


--
-- Name: modifications_modification_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."modifications_modification_id_seq"', 14, true);


--
-- Name: modified_ordered_items_modification_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."modified_ordered_items_modification_id_seq"', 1, false);


--
-- Name: ordered_items_ordered_item_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."ordered_items_ordered_item_id_seq"', 470, true);


--
-- Name: orders_order_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."orders_order_id_seq"', 297, true);


--
-- Name: status_status_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('"public"."status_status_id_seq"', 6, true);


--
-- PostgreSQL database dump complete
--

RESET ALL;
