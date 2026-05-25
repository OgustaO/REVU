/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { GeneratedApp, UIComponent } from "../types";
import { 
  Play, 
  Settings, 
  FileCode, 
  ListTodo, 
  CheckCircle2, 
  X, 
  Plus, 
  Trash2, 
  Check, 
  Square,
  Sparkles,
  Layers,
  Copy,
  FolderOpen,
  Monitor,
  CheckSquare,
  RefreshCw
} from "lucide-react";

interface MainPreviewProps {
  app: GeneratedApp;
  activeState: Record<string, any[]>;
  onStateUpdate: (key: string, data: any[]) => void;
  isLoading: boolean;
}

export default function MainPreview({
  app,
  activeState,
  onStateUpdate,
  isLoading,
}: MainPreviewProps) {
  const [activeTab, setActiveTab] = useState<"live" | "spec" | "code">("live");
  const [formInputs, setFormInputs] = useState<Record<string, any>>({});
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [copiedIndex, setCopiedIndex] = useState(false);
  const [activeFeatureFilter, setActiveFeatureFilter] = useState<"all" | "implemented" | "pending">("all");

  const color = app.themeColor;

  // Initialize form default values
  useEffect(() => {
    const defaults: Record<string, any> = {};
    app.uiComponents.forEach((comp) => {
      if (comp.type === "inputForm" && comp.properties?.fields) {
        comp.properties.fields.forEach((f) => {
          defaults[f.id] = f.defaultValue !== undefined ? f.defaultValue : "";
        });
      }
    });
    setFormInputs(defaults);
  }, [app]);

  // Copy code handler
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(true);
    setTimeout(() => setCopiedIndex(false), 2000);
  };

  // Metric aggregator
  const calcStat = (stat: any) => {
    const list = activeState[stat.stateKey] || [];
    let itemsToProcess = list;
    if (stat.filterField) {
      itemsToProcess = list.filter((item: any) => {
        let itemVal = item[stat.filterField];
        if (typeof itemVal === "boolean") {
          return itemVal === (stat.filterValue === true || stat.filterValue === "true" || stat.filterValue === 1);
        }
        return String(itemVal).toLowerCase() === String(stat.filterValue).toLowerCase();
      });
    }

    if (stat.calcType === "count") {
      return itemsToProcess.length;
    }

    if (stat.calcType === "percentage") {
      if (list.length === 0) return "0%";
      const pct = Math.round((itemsToProcess.length / list.length) * 100);
      return `${pct}%`;
    }

    if (stat.calcType === "sum" || stat.calcType === "average") {
      if (itemsToProcess.length === 0) return 0;
      const total = itemsToProcess.reduce((acc: number, cur: any) => {
        const parsedVal = parseFloat(cur[stat.calcField || ""]);
        return acc + (isNaN(parsedVal) ? 0 : parsedVal);
      }, 0);
      if (stat.calcType === "average") {
        return Math.round((total / itemsToProcess.length) * 10) / 10;
      }
      return total;
    }
    return 0;
  };

  // Form submission handler
  const handleFormSubmit = (comp: UIComponent, e: React.FormEvent) => {
    e.preventDefault();
    const targetKey = comp.properties?.targetStateKey;
    if (!targetKey) return;
    const fields = comp.properties?.fields || [];
    const newEntry: Record<string, any> = { id: Date.now() };
    
    fields.forEach((f) => {
      const val = formInputs[f.id];
      if (f.type === "number") {
        newEntry[f.stateKey] = parseFloat(val) || 0;
      } else if (f.type === "checkbox") {
        newEntry[f.stateKey] = !!val;
      } else {
        newEntry[f.stateKey] = val === undefined || val === "" ? f.options?.[0] || "" : val;
      }
    });

    onStateUpdate(targetKey, [...(activeState[targetKey] || []), newEntry]);
    
    // Reset inputs
    const reset = { ...formInputs };
    fields.forEach((f) => {
      reset[f.id] = f.type === "checkbox" ? false : "";
    });
    setFormInputs(reset);
  };

  // Form field change handler
  const handleFieldChange = (fieldId: string, val: any) => {
    setFormInputs({
      ...formInputs,
      [fieldId]: val
    });
  };

  // Row removal handler
  const handleRemoveItem = (stateKey: string, id: any) => {
    const list = activeState[stateKey] || [];
    onStateUpdate(stateKey, list.filter((item) => item.id !== id));
  };

  // Row toggle boolean handler
  const handleToggleItem = (stateKey: string, id: any, fieldKey: string) => {
    const list = activeState[stateKey] || [];
    onStateUpdate(
      stateKey,
      list.map((item) => {
        if (item.id === id) {
          return { ...item, [fieldKey]: !item[fieldKey] };
        }
        return item;
      })
    );
  };

  // Dynamic Chart calculations
  const calculateChartStats = (comp: UIComponent) => {
    const listKey = comp.properties?.stateKey || "";
    const list = activeState[listKey] || [];
    const labelField = comp.properties?.groupByField || "";
    const measureField = comp.properties?.measureField || "";
    const measureType = comp.properties?.measureType || "count";

    const groups: Record<string, number> = {};
    list.forEach((item: any) => {
      const val = item[labelField];
      const keyVal = val === true ? "Concluído" : val === false ? "Pendente" : String(val ?? "Outros");
      let valToAdd = 1;
      if (measureType === "sum" && measureField) {
        valToAdd = parseFloat(item[measureField]) || 0;
      }
      groups[keyVal] = (groups[keyVal] || 0) + valToAdd;
    });

    const dataArray = Object.entries(groups).map(([label, value]) => ({ label, value }));
    const maxVal = Math.max(...dataArray.map(d => d.value), 1);
    
    return { dataArray, maxVal };
  };
  return (
    <div id="main-preview-panel" className="flex-1 flex flex-col bg-[#050506] overflow-hidden relative">
      {/* Upper Navigation bar */}
      <div className="h-14 border-b border-white/5 bg-[#0A0A0C]/80 backdrop-blur-md px-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs font-mono font-medium">Visualizador</span>
          </div>
          <h2 className="text-sm font-sans text-slate-300 font-semibold hidden sm:block">
            {app.appName}
          </h2>
        </div>

        {/* Tab triggers */}
        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/5">
          <button
            id="tab-interactive-live"
            onClick={() => setActiveTab("live")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-sans font-semibold transition-all cursor-pointer ${
              activeTab === "live"
                ? "bg-indigo-650 text-white shadow-[0_0_15px_rgba(79,70,229,0.35)]"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            Protótipo Vivo
          </button>
          <button
            id="tab-architecture-spec"
            onClick={() => setActiveTab("spec")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-sans font-semibold transition-all cursor-pointer ${
              activeTab === "spec"
                ? "bg-indigo-650 text-white shadow-[0_0_15px_rgba(79,70,229,0.35)]"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Metas do README
          </button>
          <button
            id="tab-code-explorer"
            onClick={() => setActiveTab("code")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-sans font-semibold transition-all cursor-pointer ${
              activeTab === "code"
                ? "bg-indigo-650 text-white shadow-[0_0_15px_rgba(79,70,229,0.35)]"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            Código-Fonte
          </button>
        </div>
      </div>

      {/* Main Container Viewport */}
      <div className="flex-1 overflow-y-auto p-5 sm:p-7 relative">
        {/* Glow Spheres in the back */}
        <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-indigo-600/10 blur-[100px] pointer-events-none rounded-full"></div>
        <div className="absolute -top-20 -left-20 w-80 h-80 bg-purple-600/5 blur-[100px] pointer-events-none rounded-full"></div>

        {isLoading && (
          <div className="absolute inset-0 bg-[#050506]/85 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 text-center">
            <div className="p-6 bg-[#0F0F12] border border-white/5 rounded-2xl flex flex-col items-center shadow-2xl max-w-sm">
              <RefreshCw className="w-10 h-10 text-indigo-400 animate-spin mb-4" />
              <h3 className="font-sans font-semibold text-white mb-1.5 text-base">Processando com Inteligência Artificial</h3>
              <p className="text-xs text-slate-400 leading-relaxed font-sans px-2">
                O modelo Gemini está re-arquitetando a configuração do protótipo e escrevendo os códigos de base. Aguarde um instante...
              </p>
            </div>
          </div>
        )}

        {/* 1. PROTOYPE TAB */}
        {activeTab === "live" && (
          <div className="max-w-4xl mx-auto space-y-6 relative z-10">
            {app.uiComponents.map((comp) => {
              switch (comp.type) {
                // RENDER HEADER
                case "header":
                  return (
                    <div id={`widget-${comp.id}`} key={comp.id} className="p-8 rounded-2xl bg-gradient-to-br from-indigo-900/15 via-[#0F0F12] to-[#0A0A0C] border border-indigo-500/25 relative overflow-hidden shadow-[0_0_30px_rgba(79,70,229,0.06)]">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-550/10 rounded-full blur-3xl pointer-events-none"></div>
                      <h1 className="text-2xl sm:text-3xl font-sans font-bold text-white tracking-tight leading-tight">
                        {comp.title || app.appName}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-400 font-sans mt-2.5 max-w-2xl leading-relaxed">
                        {comp.subtitle || app.appDescription}
                      </p>
                    </div>
                  );

                // RENDER STAT CARDS
                case "statCard":
                  return (
                    <div id={`widget-${comp.id}`} key={comp.id} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {comp.properties?.stats?.map((stat) => {
                        const calculatedVal = calcStat(stat);
                        return (
                          <div key={stat.id} className="bg-[#0F0F12] border border-white/5 p-5 rounded-2xl flex items-center justify-between shadow-lg hover:border-white/10 transition-all">
                            <div className="space-y-1">
                              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#6366f1]">
                                {stat.label}
                              </span>
                              <p className="text-2xl font-mono font-bold text-white leading-tight mt-0.5">
                                {stat.prefix || ""}
                                {calculatedVal}
                                {stat.suffix || ""}
                              </p>
                            </div>
                            <div className="p-2.5 bg-indigo-600/10 border border-indigo-500/10 rounded-xl text-indigo-400">
                              <Sparkles className="w-5 h-5 text-indigo-400 fill-indigo-400/20" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );

                // RENDER INPUT FORM
                case "inputForm":
                  return (
                    <div id={`widget-${comp.id}`} key={comp.id} className="bg-[#0F0F12] border border-white/5 rounded-2xl shadow-xl p-6 max-w-2xl">
                      <h3 className="font-sans font-bold text-sm text-white tracking-tight border-b border-white/5 pb-3 mb-4 flex items-center gap-2">
                        <Plus className="w-4 h-4 text-[#6366f1]" />
                        {comp.title || "Inserir Novo Registro"}
                      </h3>
                      <form onSubmit={(e) => handleFormSubmit(comp, e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {comp.properties?.fields?.map((field) => (
                          <div key={field.id} className={`${field.type === "checkbox" ? "sm:col-span-2 flex items-center gap-2.5 pt-2" : "space-y-1.5"}`}>
                            {field.type !== "checkbox" && (
                              <label className="text-xs font-sans text-slate-300 font-semibold">
                                {field.label}
                              </label>
                            )}
                            
                            {field.type === "text" && (
                              <input
                                id={`input-field-${field.id}`}
                                type="text"
                                value={formInputs[field.id] || ""}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                placeholder={field.placeholder || "Digite..."}
                                required
                                className="w-full text-xs font-sans bg-black/40 border border-white/5 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-650 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-colors"
                              />
                            )}

                            {field.type === "number" && (
                              <input
                                id={`input-field-${field.id}`}
                                type="number"
                                step="any"
                                value={formInputs[field.id] || ""}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                placeholder={field.placeholder || "0.00"}
                                required
                                className="w-full text-xs font-sans bg-black/40 border border-white/5 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-650 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/50 transition-colors"
                              />
                            )}

                            {field.type === "select" && (
                              <select
                                id={`input-field-${field.id}`}
                                value={formInputs[field.id] || ""}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                className="w-full text-xs font-sans bg-black/40 border border-white/5 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-indigo-500/50 transition-colors cursor-pointer"
                              >
                                <option value="" disabled className="bg-[#0F0F12] text-slate-400">Selecione...</option>
                                {field.options?.map((opt) => (
                                  <option key={opt} value={opt} className="bg-[#0F0F12] text-white">
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            )}

                            {field.type === "date" && (
                              <input
                                id={`input-field-${field.id}`}
                                type="date"
                                value={formInputs[field.id] || ""}
                                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                className="w-full text-xs font-sans bg-black/40 border border-white/5 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-indigo-500/50 transition-colors"
                              />
                            )}

                            {field.type === "checkbox" && (
                              <>
                                <input
                                  id={`input-field-${field.id}`}
                                  type="checkbox"
                                  checked={!!formInputs[field.id]}
                                  onChange={(e) => handleFieldChange(field.id, e.target.checked)}
                                  className="w-4 h-4 rounded border-white/10 text-indigo-600 bg-black/40 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                                />
                                <label htmlFor={`input-field-${field.id}`} className="text-xs font-sans text-slate-350 hover:text-slate-200 font-medium cursor-pointer select-none">
                                  {field.label}
                                </label>
                              </>
                            )}
                          </div>
                        ))}

                        <div className="sm:col-span-2 pt-3 border-t border-white/5 mt-1 flex justify-end">
                          <button
                            id={`btn-submit-${comp.id}`}
                            type="submit"
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-550 active:scale-[0.98] font-bold font-sans text-xs text-white rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-[0_0_15px_rgba(79,70,229,0.3)] hover:shadow-[0_0_20px_rgba(79,70,229,0.45)]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {comp.properties?.submitButtonText || "Adicionar"}
                          </button>
                        </div>
                      </form>
                    </div>
                  );

                // RENDER LIST/TABLE
                case "listTable":
                  const itemsList = activeState[comp.properties?.stateKey || ""] || [];
                  return (
                    <div id={`widget-${comp.id}`} key={comp.id} className="bg-[#0F0F12] border border-white/5 rounded-2xl shadow-xl overflow-hidden min-w-full">
                      <div className="p-5 border-b border-white/5 flex items-center justify-between bg-black/25">
                        <h3 className="font-sans font-bold text-sm text-white tracking-tight flex items-center gap-2">
                          <ListTodo className="w-4 h-4 text-[#6366f1]" />
                          {comp.title || "Tabela de Lançamentos"}
                        </h3>
                        <span className="text-[9px] font-mono bg-white/5 border border-white/10 text-slate-400 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                          {itemsList.length} instâncias
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-slate-350 border-collapse table-auto">
                          <thead>
                            <tr className="bg-black/15 border-b border-white/5 text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest leading-none">
                              {comp.properties?.columns?.map((col) => (
                                <th key={col.key} className="py-3 px-5">{col.label}</th>
                              ))}
                              {comp.properties?.actions && <th className="py-3 px-5 text-right">Ações</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 text-xs">
                            {itemsList.length === 0 ? (
                              <tr>
                                <td colSpan={10} className="py-8 text-center font-sans text-slate-500 italic">
                                  {comp.properties?.emptyText || "Nenhum registro encontrado."}
                                </td>
                              </tr>
                            ) : (
                              itemsList.map((row) => (
                                <tr key={row.id} className="hover:bg-white/5 transition-colors duration-150">
                                  {comp.properties?.columns?.map((col) => {
                                    const value = row[col.key];
                                    
                                    // Column custom templates
                                    return (
                                      <td key={col.key} className="py-3 px-5 font-sans">
                                        {col.type === "boolean" ? (
                                          <button
                                            id={`btn-row-bool-toggle-${row.id}-${col.key}`}
                                            onClick={() => handleToggleItem(comp.properties?.stateKey || "", row.id, col.key)}
                                            className="flex items-center gap-1.5 focus:outline-none cursor-pointer group"
                                          >
                                            {value ? (
                                              <span className="flex items-center gap-1.5 text-emerald-400 font-mono text-[10px] bg-emerald-500/10 border border-emerald-500/20 py-0.5 px-2 rounded-md font-bold">
                                                <Check className="w-3 h-3 text-emerald-400" /> Completo
                                              </span>
                                            ) : (
                                              <span className="flex items-center gap-1.5 text-slate-400 font-mono text-[11px] bg-white/5 border border-white/10 py-0.5 px-2 rounded-md group-hover:border-slate-500 transition-colors">
                                                <Square className="w-3 h-3" /> Pendente
                                              </span>
                                            )}
                                          </button>
                                        ) : col.type === "badge" ? (
                                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-widest uppercase ${
                                            value === "Alta" || value === "Despesa"
                                              ? "bg-[#ef4444]/10 text-rose-400 border border-rose-500/20"
                                              : value === "Média" || value === "Lazer"
                                              ? "bg-[#f59e0b]/10 text-amber-400 border border-amber-500/20"
                                              : "bg-[#10b981]/10 text-emerald-400 border border-emerald-500/20"
                                          }`}>
                                            {String(value)}
                                          </span>
                                        ) : col.type === "number" ? (
                                          <span className="font-mono font-medium text-white">
                                            {typeof value === "number" ? value.toLocaleString([], { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(value)}
                                          </span>
                                        ) : (
                                          <span className="text-white font-medium">
                                            {String(value ?? "")}
                                          </span>
                                        )}
                                      </td>
                                    );
                                  })}

                                  {/* Row item actions */}
                                  {comp.properties?.actions && (
                                    <td className="py-3 px-5 text-right space-x-1.5 whitespace-nowrap">
                                      {comp.properties.actions.map((act) => {
                                        if (act.type === "toggle_boolean" && act.stateKeyTarget) {
                                          return (
                                            <button
                                              id={`btn-row-act-${row.id}-${act.id}`}
                                              key={act.id}
                                              onClick={() => handleToggleItem(comp.properties?.stateKey || "", row.id, act.stateKeyTarget!)}
                                              title={act.label}
                                              className="p-1 px-2 border border-white/10 rounded-lg text-slate-400 hover:text-[#6366f1] hover:bg-white/5 transition-colors align-middle cursor-pointer inline-flex items-center gap-1"
                                            >
                                              <CheckSquare className="w-3.5 h-3.5" />
                                              <span className="text-[10px] font-sans font-medium">{act.label === "Toggle" ? "Alternar" : act.label}</span>
                                            </button>
                                          );
                                        }

                                        if (act.type === "delete") {
                                          return (
                                            <button
                                              id={`btn-row-act-${row.id}-${act.id}`}
                                              key={act.id}
                                              onClick={() => handleRemoveItem(comp.properties?.stateKey || "", row.id)}
                                              title={act.label}
                                              className="p-1.5 border border-[#ef4444]/20 rounded-lg text-rose-450 text-rose-400 hover:text-white hover:bg-rose-500/20 transition-colors align-middle cursor-pointer inline-flex items-center justify-center"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          );
                                        }
                                        return null;
                                      })}
                                    </td>
                                  )}
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );

                // RENDER CHART GRAPH
                case "chart":
                  const { dataArray, maxVal } = calculateChartStats(comp);
                  return (
                    <div id={`widget-${comp.id}`} key={comp.id} className="bg-[#0F0F12] border border-white/5 p-6 rounded-2xl max-w-2xl shadow-xl">
                      <h3 className="font-sans font-bold text-sm text-white tracking-tight pb-2 mb-4 border-b border-white/5">
                        {comp.title || "Distribuição de Dados"}
                      </h3>
                      {dataArray.length === 0 ? (
                        <div className="h-32 flex items-center justify-center text-slate-500 font-sans text-xs italic">
                          Insira registros nas tabelas para visualizar o gráfico.
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {dataArray.map((bucket, i) => {
                             const pctWidth = Math.max(Math.round((bucket.value / maxVal) * 100), 4);
                             return (
                               <div key={i} className="space-y-1.5">
                                 <div className="flex items-center justify-between text-xs font-sans">
                                   <span className="text-slate-300 font-medium">{bucket.label}</span>
                                   <span className="font-mono font-bold text-[#6366f1]">{bucket.value}</span>
                                 </div>
                                 <div className="h-2.5 w-full bg-black/40 border border-white/5 rounded-full overflow-hidden">
                                   <div
                                     id={`chart-bar-${comp.id}-${i}`}
                                     className={`h-full rounded-full transition-all duration-500 bg-indigo-500 shadow-[0_0_12px_rgba(99,102,241,0.7)]`}
                                     style={{ width: `${pctWidth}%` }}
                                   />
                                 </div>
                                </div>
                             );
                          })}
                        </div>
                      )}
                    </div>
                  );

                default:
                  return null;
              }
            })}
          </div>
        )}

        {/* 2. SPEC CHECKLIST TAB */}
        {activeTab === "spec" && (
          <div className="max-w-3xl mx-auto space-y-6 relative z-10">
            <div className="p-6 rounded-2xl bg-[#0F0F12] border border-white/5 shadow-xl">
              <h2 className="text-lg font-sans font-semibold text-white tracking-tight flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-5 h-5 text-[#6366f1]" />
                Especificações e Funcionalidades Extraídas
              </h2>
              <p className="text-xs text-slate-400 font-sans leading-relaxed">
                Essas são as funcionalidades e requisitos lógicos mapeados pela inteligência artificial após ler e estruturar o seu documento README.md. Seu protótipo vivo simula todas elas.
              </p>
              
              {/* Feature checkboxes list */}
              <div className="mt-5 space-y-3 border-t border-white/5 pt-4">
                {app.features.map((feature, i) => (
                  <div key={i} className="flex items-start gap-4 p-3.5 bg-black/35 rounded-xl border border-white/5">
                    <span className="mt-0.5 p-1 bg-indigo-600/10 border border-indigo-500/10 rounded text-indigo-400">
                      <Check className="w-3.5 h-3.5 text-indigo-400" />
                    </span>
                    <div>
                      <h4 className="text-xs font-sans font-semibold text-white">{feature.name}</h4>
                      <p className="text-[11px] text-slate-450 font-sans leading-relaxed mt-1">{feature.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Architecture breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 bg-[#0F0F12] border border-white/5 rounded-2xl space-y-3 shadow-xl">
                <h3 className="text-[10px] font-mono font-bold uppercase text-[#6366f1] tracking-widest">
                  Pilha Tecnológica (Tech Stack)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {app.techStack.map((tech, i) => (
                    <span key={i} className="px-2.5 py-1 bg-black/45 border border-white/5 rounded-lg text-xs font-mono text-slate-300">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-5 bg-[#0F0F12] border border-white/5 rounded-2xl space-y-3 shadow-xl">
                <h3 className="text-[10px] font-mono font-bold uppercase text-[#6366f1] tracking-widest">
                  Estrutura Lógica do Banco de Dados
                </h3>
                <div className="text-xs font-mono text-slate-450 space-y-2">
                  {Object.entries(activeState).map(([key, list]) => (
                    <div key={key} className="flex items-center justify-between border-b border-white/5 pb-1.5 last:border-b-0">
                      <span className="text-slate-300 font-bold">{key}[]</span>
                      <span className="text-[#6366f1] font-bold">{list.length} instâncias</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. CODE CODE TAB */}
        {activeTab === "code" && (
          <div className="max-w-4xl mx-auto flex flex-col h-[520px] overflow-hidden rounded-2xl border border-white/5 bg-[#0F0F12] shadow-2xl relative z-10">
            {/* Top Toolbar Explorer */}
            <div className="h-11 bg-[#0A0A0C] px-4 flex items-center justify-between border-b border-white/5 shrink-0">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-slate-500" />
                <span className="text-xs font-mono text-slate-300 font-semibold">Explorador de Arquivos</span>
              </div>
              <button
                id="btn-copy-code-block"
                onClick={() => copyToClipboard(app.suggestedFiles[selectedFileIndex]?.content || "")}
                className="flex items-center gap-1.5 px-3 py-1 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full text-[10px] font-mono font-semibold text-white transition-all cursor-pointer"
              >
                {copiedIndex ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar Código
                  </>
                )}
              </button>
            </div>

            {/* Sub file tab bar */}
            <div className="flex bg-black/25 border-b border-white/5 overflow-x-auto shrink-0 scrollbar-none">
              {app.suggestedFiles.map((file, i) => (
                <button
                  id={`btn-file-tab-${i}`}
                  key={i}
                  onClick={() => setSelectedFileIndex(i)}
                  className={`py-2.5 px-4 text-xs font-mono border-r border-white/5 transition-colors cursor-pointer flex items-center gap-1.5 ${
                    selectedFileIndex === i
                      ? "bg-[#0F0F12] text-[#6366f1] border-b-2 border-indigo-500 font-semibold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5" />
                  {file.path.split("/").pop()}
                </button>
              ))}
            </div>

            {/* Pristine code block container with JetBrains Mono */}
            <div className="flex-1 overflow-auto p-5 bg-black/45 text-xs font-mono leading-relaxed select-text selection:bg-indigo-500/20">
              <pre className="text-indigo-200 whitespace-pre">
                {app.suggestedFiles[selectedFileIndex]?.content}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
