/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Copy, Check, Terminal, Play, GitBranch, Globe } from "lucide-react";

export default function TutorialStep() {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const steps = [
    {
      id: "clone",
      icon: GitBranch,
      title: "1. Clonar seu Repositório Git",
      description: "Baixe a base de arquivos original do Lovable para a sua máquina de trabalho local.",
      commands: [
        "git clone https://github.com/lovable/b4f6ac89-962e-4424-9219-c4a2c78c0dcf.git",
        "cd b4f6ac89-962e-4424-9219-c4a2c78c0dcf"
      ]
    },
    {
      id: "install",
      icon: Terminal,
      title: "2. Instalar as Dependências do Projeto",
      description: "Baixe todas as bibliotecas necessárias declaradas no manifesto package.json utilizando o Gerenciador de Pacotes do Node.",
      commands: ["npm install"]
    },
    {
      id: "run",
      icon: Play,
      title: "3. Iniciar Servidor de Testes Local",
      description: "Consiga uma visualização instantânea em tempo real com compilação inteligente (Vite HMR).",
      commands: ["npm run dev"]
    },
    {
      id: "deploy",
      icon: Globe,
      title: "4. Publicar e Hospedar seu Aplicativo",
      description: "Suas modificações Git push se integram ao Lovable. Para hospedar o app em nuvem pública no domínio gerado, aperte Share -> Publish no Lovable.",
      commands: []
    }
  ];

  const handleCopy = (cmd: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  return (
    <div id="tutorial-step-widget" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
      <div>
        <h3 className="text-sm font-semibold font-sans text-slate-100 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-indigo-400" />
          Guia de Prática: Passos para Vibe Coding Offline
        </h3>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
          Siga o passo a passo a seguir conforme instruido nas diretrizes do README do seu projeto para continuar codificando localmente no seu computador.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {steps.map((st) => {
          const IconComponent = st.icon;
          return (
            <div key={st.id} className="p-4 rounded-xl bg-slate-950 border border-slate-850 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-indigo-600/10 rounded-lg text-indigo-400">
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-sans font-semibold text-slate-100">
                    {st.title}
                  </h4>
                </div>
                <p className="text-[11px] text-slate-400 font-sans leading-normal">
                  {st.description}
                </p>
              </div>

              {st.commands.length > 0 && (
                <div className="mt-3.5 space-y-1.5 pt-3 border-t border-slate-850">
                  {st.commands.map((cmd) => (
                    <div key={cmd} className="flex items-center justify-between bg-slate-900/60 p-2 rounded-lg border border-slate-800/50">
                      <code className="text-[10px] font-mono text-indigo-300 select-all truncate max-w-[85%]">
                        {cmd}
                      </code>
                      <button
                        id="btn-copy-command"
                        onClick={() => handleCopy(cmd)}
                        className="text-slate-500 hover:text-indigo-400 p-1"
                        title="Copiar comando de terminal"
                      >
                        {copiedCmd === cmd ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
