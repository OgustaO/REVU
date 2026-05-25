import React, { useState, useEffect } from "react";
import { AlertCircle, X, Settings, Database } from "lucide-react";
import { isSupabaseConfigured } from "@/integrations/supabase/client";

export function SupabaseConfigWarning() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const isDismissed = localStorage.getItem("dismiss-supabase-warning") === "true";
    setDismissed(isDismissed);
  }, []);

  if (isSupabaseConfigured || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    localStorage.setItem("dismiss-supabase-warning", "true");
    setDismissed(true);
  };

  return (
    <div className="bg-amber-500/10 border-b border-amber-505 border-amber-500/20 text-amber-200 px-4 py-2 text-xs sm:text-sm flex items-center justify-between gap-3 relative z-[9999] backdrop-blur-md">
      <div className="flex items-center gap-2 max-w-4xl mx-auto w-full">
        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="font-sans leading-normal">
          <strong className="font-semibold text-amber-300">Supabase não configurado!</strong> Para conectar este protótipo ao banco de dados e salvar alterações, adicione as variáveis <code className="font-mono bg-black/30 px-1 py-0.5 rounded text-amber-100">VITE_SUPABASE_URL</code> e <code className="font-mono bg-black/30 px-1 py-0.5 rounded text-amber-100">VITE_SUPABASE_PUBLISHABLE_KEY</code> no menu <strong>Settings &rarr; API Keys/Secrets</strong>.
        </span>
      </div>
      <button 
        onClick={handleDismiss}
        className="p-1 hover:bg-white/10 rounded-full transition-colors cursor-pointer text-amber-300 hover:text-white shrink-0"
        title="Fechar"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
