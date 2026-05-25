/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize server-side Gemini client
const apiKeyVal = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKeyVal || "dummy-key-to-prevent-crash",
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const APP_SCHEMA = {
  type: Type.OBJECT,
  description: "Structure describing the parsed and generated interactive application mockup based on a README.md file.",
  properties: {
    appName: {
      type: Type.STRING,
      description: "Name of the application, derived from the README."
    },
    appDescription: {
      type: Type.STRING,
      description: "A compact description summarizing what the app does."
    },
    themeColor: {
      type: Type.OBJECT,
      description: "Vibrant Tailwind styling color classes matching the app's mood.",
      properties: {
        primary: { type: Type.STRING, description: "Tailwind background class for primary elements, e.g. 'bg-emerald-600' or 'bg-blue-600'" },
        primaryHover: { type: Type.STRING, description: "Tailwind hover background class, e.g. 'hover:bg-emerald-700' or 'hover:bg-blue-700'" },
        accent: { type: Type.STRING, description: "The general name of the accent color, e.g. 'emerald', 'sky', 'indigo', 'amber'" },
        background: { type: Type.STRING, description: "Tailwind bg color, recommend neutral off-white 'bg-slate-50' or dark 'bg-slate-950/40'" },
        cardBg: { type: Type.STRING, description: "Tailwind white card state, e.g., 'bg-white' or 'bg-slate-900'" },
        textDark: { type: Type.STRING, description: "Color for regular text, e.g. 'text-slate-900' or 'text-slate-100'" },
        textLight: { type: Type.STRING, description: "Color for secondary captions, e.g. 'text-slate-400' or 'text-slate-500'" }
      },
      required: ["primary", "primaryHover", "accent", "background", "cardBg", "textDark", "textLight"]
    },
    techStack: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Technologies extracted from README (e.g. React, TypeScript, Tailwind, LocalStorage, etc.)"
    },
    features: {
      type: Type.ARRAY,
      description: "Feature checklist based on the requirements listed in the README.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          isImplemented: { type: Type.BOOLEAN, description: "True as we represent them fully in the interactive mockup" }
        },
        required: ["name", "description", "isImplemented"]
      }
    },
    mockDataState: {
      type: Type.OBJECT,
      description: "Key-value of state lists initialized with 3 detailed item rows per list. Keys must match the targetStateKey in UIComponents (e.g. 'tasks', 'expenses' or 'trainings'). Each item should contain standard sequential IDs (1, 2, 3), labels, values, statuses, dates, and other relevant fields."
    },
    uiComponents: {
      type: Type.ARRAY,
      description: "An array of standard visual components to render in the direct live mockup interface.",
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: "Unique widget identifier, e.g., 'header-widget', 'stats-summary', 'item-inputs', 'items-list'" },
          type: {
            type: Type.STRING,
            description: "Must be one of the standard schema strings: 'header', 'statCard', 'inputForm', 'listTable', 'chart', 'textBlock', 'buttonGroup'"
          },
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          properties: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING },
              
              // stats configuration
              stats: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  description: "Definition of metric card calculators running dynamically over custom state variables.",
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    iconName: { type: Type.STRING, description: "Lucide icon name suitable for the stat (e.g., CheckSquare, DollarSign, Activity, Flame, Clock)" },
                    calcType: { type: Type.STRING, description: "Must be 'count', 'sum', 'average' or 'percentage'" },
                    stateKey: { type: Type.STRING, description: "State list array key, e.g. 'tasks'" },
                    filterField: { type: Type.STRING, description: "Optional field to filter items, e.g. 'priority' or 'status' or 'completed'" },
                    filterValue: { type: Type.STRING, description: "Value to match, e.g. 'Alta', 'Despesa' or true" },
                    calcField: { type: Type.STRING, description: "For 'sum' or 'average', specify field name to calculate, e.g. 'amount' or 'charge'" },
                    suffix: { type: Type.STRING },
                    prefix: { type: Type.STRING }
                  },
                  required: ["id", "label", "calcType", "stateKey"]
                }
              },
              
              // Form structure
              fields: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    type: { type: Type.STRING, description: "Can be 'text', 'number', 'select', 'date', 'checkbox'" },
                    stateKey: { type: Type.STRING, description: "The object field name, e.g. 'title' or 'amount'" },
                    placeholder: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Required for 'select' type input fields" }
                  },
                  required: ["id", "label", "type", "stateKey"]
                }
              },
              submitButtonText: { type: Type.STRING },
              actionType: { type: Type.STRING, description: "Set to 'ADD_ENTRY'" },
              targetStateKey: { type: Type.STRING, description: "Which key of mockDataState to load inside list, e.g. 'tasks'" },
              
              // List details
              columns: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    key: { type: Type.STRING, description: "Data object attribute to retrieve, e.g. 'title', 'completed', 'category', 'amount'" },
                    label: { type: Type.STRING },
                    type: { type: Type.STRING, description: "Column element style: 'text', 'number', 'boolean', 'date', 'badge'" }
                  },
                  required: ["key", "label", "type"]
                }
              },
              stateKey: { type: Type.STRING, description: "Target key representing the state list to load, e.g., 'tasks'" },
              actions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    type: { type: Type.STRING, description: "Value can be 'toggle_boolean' or 'delete'" },
                    stateKeyTarget: { type: Type.STRING, description: "The property inside list object to toggle, e.g. 'completed'" },
                    iconName: { type: Type.STRING, description: "Lucide icon, e.g., Check, Trash, Trash2" }
                  },
                  required: ["id", "label", "type"]
                }
              },
              emptyText: { type: Type.STRING },

              // Chart structure
              chartType: { type: Type.STRING, description: "Display metric chart, e.g. 'bar', 'pie', 'line'" },
              groupByField: { type: Type.STRING, description: "Which property in objects to group, e.g., 'category' or 'priority'" },
              measureField: { type: Type.STRING },
              measureType: { type: Type.STRING, description: "Can be 'count' or 'sum'" },
              xAxisLabel: { type: Type.STRING },
              yAxisLabel: { type: Type.STRING }
            }
          },
          required: ["id", "type"]
        }
      }
    },
    suggestedFiles: {
      type: Type.ARRAY,
      description: "Array of simulated core source code components for users wishing to view full source structures.",
      items: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING },
          content: { type: Type.STRING, description: "Unescaped standard pristine React code with Tailwind styling, no Markdown wrapping." },
          language: { type: Type.STRING }
        },
        required: ["path", "content", "language"]
      }
    }
  },
  required: ["appName", "appDescription", "themeColor", "techStack", "features", "mockDataState", "uiComponents", "suggestedFiles"]
};

// Endpoints
app.post("/api/generate", async (req, res) => {
  try {
    const { readmeContent } = req.body;
    if (!readmeContent || readmeContent.trim().length === 0) {
      return res.status(400).json({ error: "O conteúdo do README está vazio." });
    }

    if (!apiKeyVal) {
      console.warn("GEMINI_API_KEY environment variable is not defined. Using mock adapter.");
      return res.json(createMockResponseFromReadme(readmeContent));
    }

    const systemPrompt = `Você é um Engenheiro de Software especializado em Vibe Coding e design visual. 
Sua tarefa é analisar o arquivo README.md de um projeto enviado pelo usuário e gerar a estrutura de dados completa de um protótipo de aplicativo web SPA interativo em React de tela única (Single-Screen) que satisfaz as metas do documento.

Ao projetar o layout do protótipo, você deve criar e retornar uma lista de componentes de UI (uiComponents) sofisticados e totalmente funcionais. Crie um protótipo espetacular e rico que o usuário possa interagir:
1. Um componente do tipo 'header' para o título e descrição do app.
2. Um componente do tipo 'statCard' com uma lista de calculadoras de métricas dinâmicas (no campo 'stats') baseadas nos dados listados no estado (por exemplo, total de itens, soma monetária, percentual já concluído).
3. Um componente do tipo 'inputForm' com campos inteligentes para que o usuário possa digitar novos registros interativamente (por exemplo, título, seletor de prioridade, número de séries, seletor de categorias, data).
4. Um componente do tipo 'listTable' para renderizar as linhas de dados, permitindo marcar tarefas como completas com botões de alternância ('toggle_boolean') ou excluir itens ('delete').
5. Se for relevante ao aplicativo, um componente do tipo 'chart' (barras, pizza ou linha) que agrupa os dados de forma visual inteligente.

Adicione também no campo 'suggestedFiles' simulações de arquivos reais (ex: App.tsx, types.ts) para que o usuário possa ver como esse código seria escrito à mão em um projeto React real com Tailwind.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { text: `Aqui está o README.md que você deve converter em protótipo interativo de aplicativo:\n\n${readmeContent}` }
      ],
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: APP_SCHEMA
      }
    });

    const parsedJson = JSON.parse(response.text?.trim() || "{}");
    res.json(parsedJson);
  } catch (error: any) {
    console.error("Erro na rota de geração por IA:", error);
    res.status(500).json({ error: error.message || "Erro desconhecido ao processar o README com IA." });
  }
});

app.post("/api/update", async (req, res) => {
  try {
    const { currentApp, prompt } = req.body;
    if (!currentApp || !prompt) {
      return res.status(400).json({ error: "Faltam parâmetros 'currentApp' ou 'prompt'." });
    }

    if (!apiKeyVal) {
      console.warn("GEMINI_API_KEY environment variable is not defined. Using simple simulated updates.");
      // Just modify the title or color as dummy edit
      const updatedMock = { ...currentApp, appName: currentApp.appName + " (Editado por IA)" };
      return res.json(updatedMock);
    }

    const systemPrompt = `Você é um Engenheiro de Software especializado em Vibe Coding.
Você recebeu o estado de configuração atual de um aplicativo gerado de protótipo e uma instrução de texto do usuário solicitando modificações estruturais ou visuais.
Suas instruções podem incluir: alterar temas, adicionar ou renomear campos em formulários, configurar colunas adicionais, customizar cards de estatísticas, alterar dados iniciais, ou adicionar novos gráficos.

De acordo com o prompt do usuário, altere adequadamente o objeto 'currentApp' fornecido, aplicando modificações precisas de forma que o layout final, as regras de negócio, as métricas e o mockDataState permaneçam totalmente coerentes e funcionais. Re-escreva também o código sugerido em 'suggestedFiles' para continuar refletindo exatamente a estrutura atualizada.`;

    const contentsText = `ESTADO DO APP ATUAL:\n${JSON.stringify(currentApp, null, 2)}\n\nPEDIDO DE MODIFICAÇÃO DO USUÁRIO:\n"${prompt}"`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [{ text: contentsText }],
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: APP_SCHEMA
      }
    });

    const parsedJson = JSON.parse(response.text?.trim() || "{}");
    res.json(parsedJson);
  } catch (error: any) {
    console.error("Erro na rota de edição por IA:", error);
    res.status(500).json({ error: error.message || "Erro ao atualizar a configuração do protótipo com IA." });
  }
});

// Mock fallback generator
function createMockResponseFromReadme(readme: string): any {
  // Simple heuristic for fallback
  const isFinance = readme.toLowerCase().includes("finanç") || readme.toLowerCase().includes("dinheiro") || readme.toLowerCase().includes("orçament");
  const isWorkout = readme.toLowerCase().includes("treino") || readme.toLowerCase().includes("exercíc") || readme.toLowerCase().includes("fit");
  
  if (isFinance) {
    return {
      appName: "Smart Finance Ledger",
      appDescription: "Controle de faturamento, despesas e saldo líquido.",
      themeColor: {
        primary: "bg-indigo-600",
        primaryHover: "hover:bg-indigo-700",
        accent: "indigo",
        background: "bg-slate-900/50",
        cardBg: "bg-slate-900",
        textDark: "text-slate-100",
        textLight: "text-slate-400"
      },
      techStack: ["React", "TypeScript", "Tailwind CSS", "Recharts", "Lucide Icons"],
      features: [
        { name: "Painel Financeiro Geral", description: "Visualizar saldo, despesas e receitas", isImplemented: true },
        { name: "Registro de Lançamentos", description: "Formulário para adicionar novas transações", isImplemented: true },
        { name: "Gráfico de Despesas", description: "Pizza mostrando despesas categorizadas", isImplemented: true }
      ],
      mockDataState: {
        transactions: [
          { id: 1, title: "Salário Mensal", type: "Faturamento", category: "Trabalho", amount: 3500 },
          { id: 2, title: "Supermercado Semanal", type: "Despesa", category: "Alimentação", amount: 480 },
          { id: 3, title: "Mensalidade Academia", type: "Despesa", category: "Saúde", amount: 120 }
        ]
      },
      uiComponents: [
        {
          id: "hdr",
          type: "header",
          title: "Smart Finance Ledger",
          subtitle: "Gerencie o seu fluxo de caixa e saiba para onde vai seu dinheiro."
        },
        {
          id: "stats",
          type: "statCard",
          properties: {
            stats: [
              { id: "inc", label: "Entradas", calcType: "sum", stateKey: "transactions", filterField: "type", filterValue: "Faturamento", calcField: "amount", prefix: "R$ " },
              { id: "exp", label: "Despesas", calcType: "sum", stateKey: "transactions", filterField: "type", filterValue: "Despesa", calcField: "amount", prefix: "R$ " },
              { id: "bal", label: "Saldo Líquido", calcType: "sum", stateKey: "transactions", calcField: "amount", prefix: "R$ " }
            ]
          }
        },
        {
          id: "form",
          type: "inputForm",
          title: "Adicionar Lançamento",
          properties: {
            submitButtonText: "Salvar Lançamento",
            actionType: "ADD_ENTRY",
            targetStateKey: "transactions",
            fields: [
              { id: "f1", label: "Título", type: "text", stateKey: "title", placeholder: "Ex: Gasolina, Aluguel..." },
              { id: "f2", label: "Tipo", type: "select", stateKey: "type", options: ["Faturamento", "Despesa"] },
              { id: "f3", label: "Categoria", type: "select", stateKey: "category", options: ["Trabalho", "Alimentação", "Saúde", "Aluguel", "Eletricidade"] },
              { id: "f4", label: "Valor (R$)", type: "number", stateKey: "amount", placeholder: "Ex: 150" }
            ]
          }
        },
        {
          id: "table",
          type: "listTable",
          title: "Histórico de Transações",
          properties: {
            stateKey: "transactions",
            emptyText: "Nenhuma transação anotada.",
            columns: [
              { key: "title", label: "Item", type: "text" },
              { key: "category", label: "Categoria", type: "badge" },
              { key: "type", label: "Ação", type: "badge" },
              { key: "amount", label: "Valor (R$)", type: "number" }
            ],
            actions: [
              { id: "del", label: "Excluir", type: "delete", iconName: "Trash" }
            ]
          }
        }
      ],
      suggestedFiles: [
        { path: "src/App.tsx", language: "typescript", content: "// Fallback code\nexport default function App() { return <div>App de Finanças</div>; }" }
      ]
    };
  } else if (isWorkout) {
    return {
      appName: "FitPulse Workout Logger",
      appDescription: "Monitore repetições, volume de cargas e séries.",
      themeColor: {
        primary: "bg-red-650",
        primaryHover: "hover:bg-red-700",
        accent: "red",
        background: "bg-slate-900/50",
        cardBg: "bg-slate-900",
        textDark: "text-slate-100",
        textLight: "text-slate-400"
      },
      techStack: ["React", "TypeScript", "Tailwind CSS"],
      features: [
        { name: "Logger de Série", description: "Formulário para registrar novas rotinas", isImplemented: true },
        { name: "Métricas de Carga", description: "Total de peso e séries levantadas", isImplemented: true }
      ],
      mockDataState: {
        workouts: [
          { id: 1, name: "Supino Reto", series: 4, weight: 80, notes: "Série pesada" },
          { id: 2, name: "Agachamento Livre", series: 4, weight: 110, notes: "Foco na amplitude" }
        ]
      },
      uiComponents: [
        { id: "hdr", type: "header", title: "FitPulse Workout Logger", subtitle: "Defina sua rotina de treinamento." },
        {
          id: "stats",
          type: "statCard",
          properties: {
            stats: [
              { id: "e1", label: "Total Exercícios", calcType: "count", stateKey: "workouts" },
              { id: "e2", label: "Total Séries", calcType: "sum", stateKey: "workouts", calcField: "series" },
              { id: "e3", label: "Carga Máxima (kg)", calcType: "sum", stateKey: "workouts", calcField: "weight", suffix: " kg" }
            ]
          }
        },
        {
          id: "list",
          type: "listTable",
          title: "Séries Atuais",
          properties: {
            stateKey: "workouts",
            columns: [
              { key: "name", label: "Exercício", type: "text" },
              { key: "series", label: "Séries", type: "number" },
              { key: "weight", label: "Carga (kg)", type: "number" }
            ],
            actions: [{ id: "del", label: "Remover", type: "delete", iconName: "Trash" }]
          }
        }
      ],
      suggestedFiles: []
    };
  } else {
    // Default setup
    return {
      appName: "Dashboard Lovable Onboarding",
      appDescription: "Onboarding interativo para guiar e revisar metas do seu projeto do Lovable.",
      themeColor: {
        primary: "bg-[#8b5cf6]",
        primaryHover: "hover:bg-[#7c3aed]",
        accent: "violet",
        background: "bg-slate-900/50",
        cardBg: "bg-slate-900",
        textDark: "text-slate-100",
        textLight: "text-slate-400"
      },
      techStack: ["Vite", "TypeScript", "React", "Tailwind CSS", "shadcn-ui"],
      features: [
        { name: "Visualização Integrada", description: "Monitor de progresso do deploy e metas do readme", isImplemented: true },
        { name: "Metas de Desenvolvimento", description: "Checklist funcional para marcar afazeres completos", isImplemented: true },
        { name: "Simulador de Commits", description: "Formulário rápido para planejar envio ao Git", isImplemented: true }
      ],
      mockDataState: {
        goals: [
          { id: 1, title: "Clonar Repositório", completed: true, points: 10 },
          { id: 2, title: "Instalar dependências com 'npm i'", completed: true, points: 10 },
          { id: 3, title: "Subir servidor com 'npm run dev'", completed: false, points: 20 },
          { id: 4, title: "Escrever prompts para a página inicial", completed: false, points: 30 }
        ]
      },
      uiComponents: [
        {
          id: "hdr",
          type: "header",
          title: "Painel Onboarding Lovable",
          subtitle: "Centralize o desenvolvimento, links externos e checklist de afazeres do seu app."
        },
        {
          id: "stats",
          type: "statCard",
          properties: {
            stats: [
              { id: "g1", label: "Progresso Onboarding", calcType: "percentage", stateKey: "goals", filterField: "completed", filterValue: true },
              { id: "g2", label: "Total Pontos Conquistados", calcType: "sum", stateKey: "goals", filterField: "completed", filterValue: true, calcField: "points", suffix: " pts" },
              { id: "g3", label: "Tarefas Pendentes", calcType: "count", stateKey: "goals", filterField: "completed", filterValue: false }
            ]
          }
        },
        {
          id: "form",
          type: "inputForm",
          title: "Adicionar Nova Meta de Desenvolvimento",
          properties: {
            submitButtonText: "Adicionar Meta",
            actionType: "ADD_ENTRY",
            targetStateKey: "goals",
            fields: [
              { id: "f1", label: "Nome do Afazer", type: "text", stateKey: "title", placeholder: "Ex: Adicionar integração com banco..." },
              { id: "f2", label: "Pontos / Dificuldade", type: "select", stateKey: "points", options: ["10", "20", "30", "50"] }
            ]
          }
        },
        {
          id: "table",
          type: "listTable",
          title: "Fases e Requisitos do Onboarding",
          properties: {
            stateKey: "goals",
            columns: [
              { key: "title", label: "Meta de Engenharia", type: "text" },
              { key: "points", label: "Dificuldade (pts)", type: "number" },
              { key: "completed", label: "Status", type: "boolean" }
            ],
            actions: [
              { id: "tog", label: "Alternar Status", type: "toggle_boolean", stateKeyTarget: "completed", iconName: "Check" },
              { id: "del", label: "Excluir", type: "delete", iconName: "Trash" }
            ]
          }
        }
      ],
      suggestedFiles: [
        {
          path: "src/App.tsx",
          language: "typescript",
          content: `import React, { useState } from 'react';
import { Check, ClipboardList, Trash } from 'lucide-react';

export default function App() {
  const [goals, setGoals] = useState([
    { id: 1, title: 'Clonar Repositório', completed: true, points: 10 },
    { id: 2, title: "Instalar dependências com 'npm i'", completed: true, points: 10 },
    { id: 3, title: "Subir servidor com 'npm run dev'", completed: false, points: 20 }
  ]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-50 p-8">
      <h1 className="text-3xl font-bold">Onboarding Lovable</h1>
      {/* ... code structures ... */}
    </div>
  );
}`
        }
      ]
    };
  }
}

// Vite and static build orchestration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting development mode with Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting production mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is booted up and running on port ${PORT}`);
  });
}

startServer();
