/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AuthForm } from "@/components/AuthForm";
import { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageToggle } from "@/components/LanguageToggle";

const Auth = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        
        if (session) {
          navigate("/dashboard");
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        navigate("/dashboard");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSignUp = async (email: string, password: string, fullName: string) => {
    const redirectUrl = `${window.location.origin}/dashboard`;
    
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: fullName,
          }
        }
      });

      if (error) {
        toast.error(error.message);
        return { error };
      }

      toast.success(t("accountCreated"));
      return { error: null };
    } catch (err: any) {
      console.error("Erro ao criar conta:", err);
      toast.error(err?.message || "Ocorreu um erro inesperado ao sincronizar com o banco de dados.");
      return { error: err };
    }
  };

  const handleSignIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        toast.error(error.message);
        return { error };
      }

      toast.success(t("loginSuccess"));
      return { error: null };
    } catch (err: any) {
      console.error("Erro ao fazer login:", err);
      toast.error(err?.message || "Ocorreu um erro inesperado ao sincronizar com o banco de dados.");
      return { error: err };
    }
  };

  return (
    <div className="min-h-screen bg-gradient-subtle flex items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <LanguageToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold bg-gradient-primary bg-clip-text text-transparent mb-2 drop-shadow-glow">
            Revu
          </h1>
          <p className="text-muted-foreground">
            {t("modernDesignReview")}
          </p>
        </div>
        
        <AuthForm onSignUp={handleSignUp} onSignIn={handleSignIn} />
      </div>
    </div>
  );
};

export default Auth;