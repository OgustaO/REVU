/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { README_TEMPLATES } from "../data/templates";
import { Message, GeneratedApp } from "../types";
import { Sparkles, Send, FileText, Code2, AlertCircle, RefreshCw } from "lucide-react";

interface SidebarProps {
  onGenerate: (readme: string) => Promise<void>;
  onUpdateApp: (prompt: string) => Promise<void>;
  isLoading: boolean;
  activeTemplateId: string;
  setActiveTemplateId: (id: string) => void;
  generatedApp: GeneratedApp | null;
  messages: Message[];
}

export default function Sidebar({
  onGenerate,
  onUpdateApp,
  isLoading,
  activeTemplateId,
  setActiveTemplateId,
  generatedApp,
  messages,
}: SidebarProps) {
  const [customReadme, setCustomReadme] = useState("");
  const [activeTab, setActiveTab] = useState<"templates" | "custom">("templates");
  const [chatInput, setChatInput] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const handleTemplateSelect = (id: string) => {
    setActiveTemplateId(id);
    const selected = README_TEMPLATES.find((t) => t.id === id);
    if (selected) {
      onGenerate(selected.content);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customReadme.trim()) {
      onGenerate(customReadme);
    }
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isUpdating) return;
    const prompt = chatInput;
    setChatInput("");
    setIsUpdating(true);
    await onUpdateApp(prompt);
    setIsUpdating(false);
  };

  return (
    <div id="sidebar-container" className="w-full lg:w-96 border-b lg:border-b-0 lg:border-r border-white/5 bg-[#0A0A0C] flex flex-col h-full overflow-hidden">
      {/* Sidebar Header */}
      <div className="p-5 border-b border-white/5 shrink-0 bg-[#0F0F12]/30">
        <div className="flex items-center gap-2 mb-1">
          <div className="p-2 bg-indigo-600/10 rounded-lg text-indigo-400 border border-indigo-500/10 shadow-[0_0_15px_rgba(79,70,229,0.15)]">
            <Code2 className="w-5 h-5" />
          </div>
          <span className="font-sans font-bold text-base text-white tracking-tight">
            README<span className="text-indigo-400">Editor</span>
          </span>
          <span className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-full text-[9px] font-mono text-indigo-300 font-bold tracking-wider">
            v1.2
          </span>
        </div>
        <p className="text-xs text-slate-400 font-sans mt-1.5 leading-relaxed">
          Gere protótipos interativos em tempo real estruturados de arquivos Markdown.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/5 shrink-0 bg-black/25">
        <button
          id="btn-tab-templates"
          onClick={() => setActiveTab("templates")}
          className={`flex-1 py-3 text-xs font-semibold font-sans border-b-2 transition-all cursor-pointer ${
            activeTab === "templates"
              ? "border-indigo-500 text-white bg-white/5"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          Modelos
        </button>
        <button
          id="btn-tab-custom"
          onClick={() => setActiveTab("custom")}
          className={`flex-1 py-3 text-xs font-semibold font-sans border-b-2 transition-all cursor-pointer ${
            activeTab === "custom"
              ? "border-indigo-500 text-white bg-white/5"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          Personalizado
        </button>
      </div>

      {/* Scrollable Content Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {activeTab === "templates" ? (
          <div className="space-y-3">
            <label className="text-[10px] font-mono font-bold uppercase text-indigo-400 tracking-widest block">
              Selecione um Modelo:
            </label>
            <div className="grid grid-cols-1 gap-2.5">
              {README_TEMPLATES.map((template) => (
                <button
                  id={`btn-template-${template.id}`}
                  key={template.id}
                  onClick={() => handleTemplateSelect(template.id)}
                  disabled={isLoading}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    activeTemplateId === template.id
                      ? "border-indigo-500 bg-[#0F0F12] text-white shadow-[0_0_15px_rgba(79,70,229,0.1)]"
                      : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10 text-slate-300"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span className="text-base leading-none mt-0.5">{template.emoji}</span>
                    <div>
                      <h4 className="font-sans font-semibold text-xs text-white leading-snug">
                        {template.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 font-sans mt-1 leading-normal">
                        {template.description}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleCustomSubmit} className="space-y-4">
            <div>
              <label className="text-[10px] font-mono font-bold uppercase text-indigo-400 tracking-widest block mb-2">
                Conteúdo Markdown (README.md):
              </label>
              <textarea
                id="textarea-custom-readme"
                value={customReadme}
                onChange={(e) => setCustomReadme(e.target.value)}
                placeholder={`# Meu Lindo Aplicativo\n\nDescreva as metas do aplicativo, suas colunas, formulários, botões e faturamento aqui...`}
                rows={12}
                disabled={isLoading}
                className="w-full text-xs font-mono p-3 bg-black/40 border border-white/5 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 transition-all font-mono"
              />
            </div>
            <button
              id="btn-submit-custom"
              type="submit"
              disabled={isLoading || !customReadme.trim()}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 font-bold font-sans text-xs text-white rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_20px_rgba(79,70,229,0.3)] hover:shadow-[0_0_25px_rgba(79,70,229,0.45)] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300 animate-pulse" />
              )}
              {isLoading ? "Processando README..." : "Construir App do README"}
            </button>
          </form>
        )}

        {/* AI Vibe Coding Chat Interface */}
        {generatedApp && (
          <div className="pt-5 border-t border-white/5 space-y-4 flex flex-col">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-mono font-bold uppercase text-indigo-400 tracking-widest flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                  Design & Vibe Ajustes
                </label>
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-[9px] font-mono text-slate-400 uppercase tracking-widest">Ativo</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed font-sans">
                Ajuste cores, fontes, configure regras, adicione botões e simule novos fluxos em português.
              </p>
            </div>

            {/* Chat Thread */}
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl max-w-[90%] text-xs font-sans leading-relaxed ${
                    msg.sender === "ai"
                      ? "bg-[#0F0F12] border border-white/5 text-slate-300 shadow-md"
                      : "bg-indigo-600/10 border border-indigo-500/20 text-white ml-auto"
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1 justify-between">
                    <span className="font-bold text-[9px] uppercase tracking-wider font-mono text-indigo-400">
                      {msg.sender === "ai" ? "Assistente Forge" : "Você"}
                    </span>
                    <span className="text-[9px] text-slate-500 font-mono">
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="font-sans leading-normal">{msg.text}</p>
                </div>
              ))}
            </div>

            {/* Prompt input Form */}
            <form onSubmit={handleChatSubmit} className="flex gap-2 relative">
              <input
                id="input-chat-prompt"
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Exemplo: 'Adicione uma coluna faturamento'..."
                disabled={isLoading || isUpdating}
                className="flex-1 bg-black/40 border border-white/5 rounded-xl px-3 py-2 text-xs font-sans text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 pr-9 transition-all"
              />
              <button
                id="btn-chat-send"
                type="submit"
                disabled={!chatInput.trim() || isLoading || isUpdating}
                className="absolute right-1 text-slate-500 hover:text-indigo-400 p-1.5 disabled:opacity-40 transition-colors cursor-pointer"
                title="Enviar instrução"
              >
                {isUpdating ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Connection Info Footer */}
      <div className="p-4 border-t border-white/5 bg-[#050506] flex items-center justify-between text-[10px] text-slate-500 font-mono shrink-0">
        <span className="flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-indigo-400" />
          {generatedApp ? "APP PRONTO" : "SINCRONIZANDO"}
        </span>
        <span className="flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-indigo-400" />
          PORT: 3000
        </span>
      </div>
    </div>
  );
}
