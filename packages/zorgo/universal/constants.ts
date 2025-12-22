export const SUPABASE_URL = "https://dhnpoxorllfdobwftkyb.supabase.co";

export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";
// note that if data fetching doesnt work properly u need to use the service role key
// google login logic needs to be fixed for the kiosk
// i.e. you are forced to sign in if no account is present
export const ZORGO_PURPLE = "rgb(153,67,233)";

export const expoGoGoogleClientId =
  "959654249401-dm6nbi27rj605ul1nkt8o2imb8f7daff.apps.googleusercontent.com";

// Dynamically determine base URL based on environment
export const API_BASE_URL =
	process.env.NEXT_PUBLIC_BASE_URL ||
	(typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
