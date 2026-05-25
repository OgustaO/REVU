/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ReadmeTemplate } from "../types";

export const README_TEMPLATES: ReadmeTemplate[] = [
  {
    id: "lovable-setup",
    title: "Documentação Lovable",
    description: "O arquivo README padrão das instruções de configuração e sincronização do Lovable.",
    emoji: "🚀",
    content: `# Welcome to your Lovable project

## Project info

Esse repositório foi criado a partir das ferramentas Lovable.
**URL**: https://lovable.dev/projects/b4f6ac89-962e-4424-9219-c4a2c78c0dcf

## What technologies are used for this project?

This project is built with:
- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I edit this code?

Existem diversas maneiras de interagir e desenvolver esse app.

1. **Use Lovable**: Visite a plataforma no link acima e use prompts de linguagem natural.
2. **Local IDE**: Clone o repositório, instale dependências com \`npm i\` e inicie o servidor de testes:
\`\`\`sh
npm run dev
\`\`\`
3. **GitHub Codespaces**: Instancie um workspace na nuvem instantaneamente para mexer nos arquivos.

## Metas e Requisitos do App
Queremos construir um painel de controle e onboarding do programador. O app serve para centralizar os links do projeto, monitorar arquivos alterados, simular commits do Git, revisar tarefas do desenvolvimento, e visualizar o andamento de deploy com uma interface moderna e barra de progresso.
`
  },
  {
    id: "task-tracker",
    title: "Organizador de Tarefas e Hábitos",
    description: "Um aplicativo completo de produtividade com controle de prioridades, status e metas diárias.",
    emoji: "📅",
    content: `# Organizador de Produtividade Diária (TaskTracker)

Um aplicativo moderno projetado para otimizar a rotina de trabalho e hábitos de autocuidado. Ideal para pessoas que buscam organizar tarefas diárias em um único lugar sem sobrecarga visual.

## Funcionalidades Principais

1. **Lista de Tarefas Interativa**: Adicione tarefas com título, seletor de prioridade (Alta, Média, Baixa) e data de entrega.
2. **Filtro e Status**: Marcar tarefas como completas de forma reativa.
3. **Métricas Rápidas**: Indicadores de tarefas concluídas, percentual de progresso e tarefas pendentes de alta prioridade.
4. **Gráfico de Distribuição**: Um visualizador em barra que mostra a quantidade de tarefas em cada nível de prioridade para ajudar no planejamento.

## Especificação Técnica
- Interface amigável de uma página (Single-screen SPA).
- Cores confortáveis para leitura prolongada (tons de ardósia, cinza profundo e acentos em verde esmeralda).
- Estado persistente local para registro de tarefas adicionadas.
`
  },
  {
    id: "finance-tracker",
    title: "Livro de Finanças Pessoais",
    description: "Controle financeiro com faturamento, despesas categorizadas e alertas de orçamento.",
    emoji: "💰",
    content: `# Smart Finance Ledger

Um aplicativo de economia e rastreamento de despesas para ajudar usuários a tomar decisões financeiras conscientes. Facilita o registro de transações e a visualização do orçamento mensal.

## Funcionalidades Principais

1. **Gerenciador de Transações**: Formulário para registrar entradas (receitas) ou saídas (despesas) com valor, categoria (Alimentação, Moradia, Transporte, Lazer, Salário) e data.
2. **Cards de Balanço Geral**:
   - Total de Entradas
   - Total de Despesas
   - Saldo Líquido atual (com alerta se o saldo ficar negativo)
3. **Gráfico de Gastos por Categoria**: Gráfico de pizza ou coluna que agrupa quanto foi gasto em cada categoria para facilitar cortes estratégicos.
4. **Banco de Dados Local Inicial**: Dados de exemplo com salário e contas básicas já preenchidas para demonstração.

## Diretrizes de UI
- Design limpo e profissional, semelhante a um dashboard de banco digital moderno, utilizando paleta de cores elegantes (cinza-grafite, azul indigo e acentos em verde-folha e vermelho-coral).
`
  },
  {
    id: "workout-tracker",
    title: "Log de Treinos e Exercícios",
    description: "Rastreador de musculação e cárdio com séries, repetições, peso e calorias.",
    emoji: "💪",
    content: `# FitPulse Tracker

O FitPulse é um assistente de musculação e condicionamento físico para registrar rotinas de treinamento físico, acompanhar calorias queimadas e monitorar progresso semanal.

## Funcionalidades Principais

1. **Painel de Treino**: Formulário com nome do exercício, tipo (Musculação, Cárdio), quantidade de séries e carga (kg).
2. **Histórico de Exercícios**: Tabela com botões interativos para incrementar o peso ou deletar a série.
3. **Indicadores de Esforço**:
   - Total de exercícios executados.
   - Volume total levantado (soma de Repetições × Séries × Cargas).
   - Média de séries por exercício.
4. **Visualizador de Categoria**: Gráfico comparando treinos para monitoração de intensidade.
`
  }
];
