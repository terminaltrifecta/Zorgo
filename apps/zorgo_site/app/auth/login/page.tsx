"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthStore, SUPABASE_URL } from "@zorgo/universal";
import { supabase } from "@zorgo/universal/utils/supabase";
import { Loader2 } from "lucide-react";

/**
 * Password sign-in exists only to reach the seeded mixed-role accounts in
 * supabase/seeds/mixed_role_dev.sql — Google is the real and only provider, and
 * signing in with it authenticates a *Google* account, so there is no way to
 * become mixed@zorgo.test through it.
 *
 * Gated on the app not pointing at the production project rather than on
 * NODE_ENV: the thing that makes this safe is which database is behind it, so
 * that is what it tests. A production build reading production constants cannot
 * render the form.
 */
const PRODUCTION_SUPABASE = "https://dhnpoxorllfdobwftkyb.supabase.co";
const DEV_LOGIN = SUPABASE_URL !== PRODUCTION_SUPABASE;

const IconWrapper = ({ icon: Icon, ...props }: { icon: any; [key: string]: any }) => {
  return <Icon {...props} />
}

export default function LoginPage() {
  const loading = AuthStore((state) => state.loading);
  const router = useRouter();
  const [email, setEmail] = useState("mixed@zorgo.test");
  const [password, setPassword] = useState("zorgo-dev-password");
  const [devError, setDevError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    try {
      await AuthStore.getState().signInWithGoogle();
    } catch (error) {
      console.error('Failed to sign in with Google:', error);
    }
  };

  // Goes through the same browser client the OAuth path uses, so @supabase/ssr
  // writes the session cookie itself — middleware then reads it exactly as it
  // reads a Google session, which is the point of testing this way at all.
  const handleDevSignIn = async () => {
    setDevError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return setDevError(error.message);
    router.push("/franchises");
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <IconWrapper icon={Loader2} className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Welcome to Zorgo</CardTitle>
          <CardDescription>
            Sign in to access your franchise dashboard
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button 
            onClick={handleGoogleSignIn}
            className="w-full"
            size="lg"
          >
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </Button>

          {DEV_LOGIN && (
            <div className="mt-6 border-t pt-4">
              <p className="mb-2 text-sm text-muted-foreground">
                Dev sign-in — non-production database
              </p>
              <div className="flex flex-col gap-2">
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email"
                  autoComplete="off"
                />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="password"
                  autoComplete="off"
                />
                <Button variant="secondary" onClick={handleDevSignIn}>
                  Sign in with password
                </Button>
                {devError && <p className="text-sm text-destructive">{devError}</p>}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
