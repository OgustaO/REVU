/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect } from "react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { Database, AlertCircle, CheckCircle, Copy, Check, Info, RefreshCw, Terminal, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/i18n/LanguageContext";

interface CheckStatus {
  name: string;
  description: string;
  status: "idle" | "checking" | "success" | "error";
  errorMsg?: string;
  fixSql?: string;
}

export function SupabaseSyncHelper() {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [checks, setChecks] = useState<CheckStatus[]>([
    {
      name: "Conexão Supabase / Connection",
      description: "Verifica se as chaves API do Supabase estão configuradas no ambiente.",
      status: "idle",
    },
    {
      name: "Tabela 'profiles' / Users Profiles Table",
      description: "Verifica se a tabela de perfis de usuário foi criada.",
      status: "idle",
      fixSql: `CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
    },
    {
      name: "Tabela 'projects' / Projects Table",
      description: "Verifica se a tabela principal de projetos está presente.",
      status: "idle",
      fixSql: `CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  share_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
    },
    {
      name: "Tabela 'project_images' / Project Images Table",
      description: "Verifica se a tabela de imagens existe.",
      status: "idle",
      fixSql: `CREATE TABLE public.project_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_name TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
    },
    {
      name: "Colunas de Aprovação / Approval Columns",
      description: "Verifica se as novas colunas 'approved' e 'approved_at' existem em 'project_images'.",
      status: "idle",
      fixSql: `ALTER TABLE public.project_images ADD COLUMN approved boolean NOT NULL DEFAULT false;
ALTER TABLE public.project_images ADD COLUMN approved_at timestamp with time zone;`,
    },
  ]);

  const runDiagnostics = async () => {
    if (!isSupabaseConfigured) {
      setChecks(prev =>
        prev.map((c, i) =>
          i === 0
            ? { ...c, status: "error", errorMsg: "VITE_SUPABASE_URL não configurado nos segredos." }
            : { ...c, status: "idle" }
        )
      );
      return;
    }

    setChecking(true);
    const updatedChecks = [...checks];

    // 1. Connection Check
    updatedChecks[0].status = "success";

    // 2. Profiles Table Check
    try {
      const { error } = await supabase.from("profiles").select("id").limit(1).maybeSingle();
      if (error && error.message.includes("does not exist")) {
        updatedChecks[1].status = "error";
        updatedChecks[1].errorMsg = "Tabela 'profiles' não existe no banco de dados.";
      } else {
        updatedChecks[1].status = "success";
        updatedChecks[1].errorMsg = undefined;
      }
    } catch (err: any) {
      updatedChecks[1].status = "error";
      updatedChecks[1].errorMsg = err.message || "Erro desconhecido.";
    }

    // 3. Projects Table Check
    try {
      const { error } = await supabase.from("projects").select("id").limit(1).maybeSingle();
      if (error && error.message.includes("does not exist")) {
        updatedChecks[2].status = "error";
        updatedChecks[2].errorMsg = "Tabela 'projects' não existe no banco de dados.";
      } else {
        updatedChecks[2].status = "success";
        updatedChecks[2].errorMsg = undefined;
      }
    } catch (err: any) {
      updatedChecks[2].status = "error";
      updatedChecks[2].errorMsg = err.message || "Erro desconhecido.";
    }

    // 4. Project Images exist check
    let hasImagesTable = false;
    try {
      const { error } = await supabase.from("project_images").select("id").limit(1).maybeSingle();
      if (error && error.message.includes("does not exist")) {
        updatedChecks[3].status = "error";
        updatedChecks[3].errorMsg = "Tabela 'project_images' não existe.";
      } else {
        updatedChecks[3].status = "success";
        updatedChecks[3].errorMsg = undefined;
        hasImagesTable = true;
      }
    } catch (err: any) {
      updatedChecks[3].status = "error";
      updatedChecks[3].errorMsg = err.message || "Erro desconhecido.";
    }

    // 5. Approval Columns check inside project_images (only check if table exists)
    if (hasImagesTable) {
      try {
        const { error } = await supabase.from("project_images").select("approved").limit(1).maybeSingle();
        if (error && (error.message.includes("approved") || error.message.includes("does not exist"))) {
          updatedChecks[4].status = "error";
          updatedChecks[4].errorMsg = "Colunas 'approved' do projeto ausentes.";
        } else {
          updatedChecks[4].status = "success";
          updatedChecks[4].errorMsg = undefined;
        }
      } catch (err: any) {
        updatedChecks[4].status = "error";
        updatedChecks[4].errorMsg = err.message || "Colunas ausentes.";
      }
    } else {
      updatedChecks[4].status = "error";
      updatedChecks[4].errorMsg = "Verifique a criação da tabela 'project_images' primeiro.";
    }

    setChecks(updatedChecks);
    setChecking(false);
  };

  useEffect(() => {
    runDiagnostics();
  }, []);

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    toast.success("SQL copiado para a área de transferência!");
    setTimeout(() => {
      setCopiedIndex(null);
    }, 2000);
  };

  const copyFullMigration = () => {
    const fullSql = `
-- 1. Create Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Create Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  share_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Create Project Images
CREATE TABLE IF NOT EXISTS public.project_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_name TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Add approval columns
ALTER TABLE public.project_images ADD COLUMN IF NOT EXISTS approved boolean NOT NULL DEFAULT false;
ALTER TABLE public.project_images ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone;
    `.trim();

    navigator.clipboard.writeText(fullSql);
    setCopiedSql(true);
    toast.success("Script SQL completo copiado!");
    setTimeout(() => {
      setCopiedSql(false);
    }, 2500);
  };

  const hasErrors = checks.some(c => c.status === "error");

  return (
    <div id="supabase-sync-helper" className="mb-6 w-full max-w-4xl mx-auto">
      <div className={`p-5 rounded-xl border transition-all duration-300 ${
        hasErrors 
          ? "bg-[#18120e] border-amber-900/40 text-amber-100" 
          : "bg-[#0b0f14] border-slate-800 text-slate-200"
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-lg shrink-0 ${
              hasErrors ? "bg-amber-500/15 text-amber-400" : "bg-emerald-500/15 text-emerald-400"
            }`}>
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-sans font-semibold text-base flex items-center gap-2">
                Conexão Supabase & Alinhamento de Banco
                {hasErrors && (
                  <span className="text-xs bg-amber-500/10 text-amber-400 font-medium px-2 py-0.5 rounded-full border border-amber-500/25 animate-pulse">
                    Ajuste Necessário
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                Este diagnóstico monitora em tempo real se suas tabelas e colunas foram aplicadas no banco ativo do Supabase.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                runDiagnostics();
                toast.info("Executando verificação de tabelas...");
              }}
              disabled={checking}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-slate-200 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
              Verificar Novamente
            </button>
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-505 bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white rounded-lg cursor-pointer transition-all shadow-md shadow-indigo-900/20"
            >
              {isOpen ? "Ocultar Detalhes" : "Como Ajustar / Ver Instruções"}
            </button>
          </div>
        </div>

        {/* Real-time checklist status indicators */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mt-4 pt-4 border-t border-slate-800/60">
          {checks.map((check, index) => (
            <div 
              key={index} 
              className={`p-3 rounded-lg flex flex-col justify-between border ${
                check.status === "success" 
                  ? "bg-emerald-950/20 border-emerald-900/30 text-emerald-200" 
                  : check.status === "error"
                  ? "bg-amber-950/20 border-amber-900/40 text-amber-200"
                  : "bg-slate-900/30 border-slate-850 border-slate-900 text-slate-400"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold tracking-wider uppercase font-sans text-slate-400 truncate">
                    Passo {index + 1}
                  </span>
                  {check.status === "success" ? (
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                  ) : check.status === "error" ? (
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-slate-700 shrink-0" />
                  )}
                </div>
                <div className="text-xs font-semibold mt-1 outline-none truncate" title={check.name}>
                  {check.name.split("/")[0].trim()}
                </div>
                <div className="text-[10px] text-slate-400 mt-1 leading-snug line-clamp-2">
                  {check.description}
                </div>
              </div>

              {check.status === "error" && check.fixSql && (
                <button
                  onClick={() => handleCopy(check.fixSql!, index)}
                  className="mt-2.5 w-full py-1 bg-amber-500/10 hover:bg-amber-500/20 active:bg-amber-500/30 text-[10px] font-bold text-amber-300 hover:text-white rounded flex items-center justify-center gap-1 cursor-pointer transition-colors border border-amber-505 border-amber-500/20"
                >
                  {copiedIndex === index ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copiar SQL Corretivo
                    </>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>

        {isOpen && (
          <div className="mt-5 pt-5 border-t border-slate-800 text-sm space-y-4 animate-fadeIn">
            {/* Standard "Success. No rows returned" explanation banner */}
            <div className="bg-blue-950/30 border border-blue-900/40 text-blue-200 p-4 rounded-lg flex items-start gap-3">
              <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="font-semibold text-blue-300 text-sm">
                  💡 Entendendo o retorno: <code className="bg-black/30 px-1.5 py-0.5 rounded text-blue-100 font-mono text-xs">Success. No rows returned</code>
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Se você colou o comando do <strong>Passo 5</strong> ou rodou os scripts e obteve a mensagem <strong>"Success. No rows returned"</strong>, parabéns! 
                  Isso é o <strong>retorno padrão de sucesso</strong> do Postgres ao alterar estruturas de tabela ou aplicar migrations. Significa que as colunas foram inseridas perfeitamente, apenas que nenhum registro de dados (linha) precisou ser retornado no console. Sua base está pronta!
                </p>
              </div>
            </div>

            <div className="space-y-3 bg-[#070a0e] p-4 rounded-lg border border-slate-900">
              <div className="flex justify-between items-center flex-wrap gap-2">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-indigo-400" />
                  Como aplicar o script completo no painel do Supabase
                </span>
                <button
                  onClick={copyFullMigration}
                  className="px-3 py-1 bg-indigo-600/20 hover:bg-indigo-600 active:bg-indigo-700 text-indigo-300 hover:text-white rounded text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all border border-indigo-505 border-indigo-600/30"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar SQL Completo
                    </>
                  )}
                </button>
              </div>

              <ol className="list-decimal list-inside space-y-2 text-xs text-slate-300 leading-relaxed pl-1">
                <li>
                  Acesse o painel do seu projeto no{" "}
                  <a 
                    href="https://supabase.com/dashboard" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:underline inline-flex items-center gap-0.5 font-semibold"
                  >
                    Supabase Dashboard <ExternalLink className="w-3 h-3 inline" />
                  </a>.
                </li>
                <li>
                  No menu lateral esquerdo, clique no ícone de <strong>SQL Editor</strong> (um ícone de terminal com o texto <code className="font-mono bg-black/40 px-1 py-0.5 rounded">SQL</code>).
                </li>
                <li>
                  Clique em <strong>"New query"</strong> para abrir uma aba em branco.
                </li>
                <li>
                  Copie o <strong>SQL Completo</strong> ou clique no botão do passo ausente acima e cole na tela.
                </li>
                <li>
                  Clique em <strong>Run</strong> (ou aperte <kbd className="bg-slate-800 text-slate-200 px-1.5 py-0.5 text-[10px] rounded border border-slate-700">Cmd + Enter</kbd> / <kbd className="bg-slate-800 text-slate-200 px-1.5 py-0.5 text-[10px] rounded border border-slate-700">Ctrl + Enter</kbd>).
                </li>
                <li>
                  A mensagem <code className="bg-slate-900 border border-slate-800 px-1 py-0.5 rounded text-emerald-400 font-mono">Success. No rows returned</code> aparecerá. Pronto! Clique em <strong>Verificar Novamente</strong> acima no aplicativo para confirmar o sucesso!
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
