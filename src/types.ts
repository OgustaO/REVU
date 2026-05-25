/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Feature {
  name: string;
  description: string;
  isImplemented: boolean;
}

export interface UIField {
  id: string;
  label: string;
  type: "text" | "number" | "select" | "date" | "checkbox";
  stateKey: string;
  placeholder?: string;
  options?: string[]; // for select fields
  defaultValue?: any;
}

export interface UIComponent {
  id: string;
  type: "header" | "statCard" | "inputForm" | "listTable" | "chart" | "textBlock" | "buttonGroup";
  title?: string;
  subtitle?: string;
  properties?: {
    // For Header or Text Block
    text?: string;
    
    // For Stat Cards
    stats?: Array<{
      id: string;
      label: string;
      iconName?: string;
      calcType: "count" | "sum" | "average" | "percentage";
      stateKey: string; // which list array in State to calculate from
      filterField?: string;
      filterValue?: any;
      calcField?: string; // for sum or average
      suffix?: string;
      prefix?: string;
    }>;
    
    // For Input Forms
    fields?: UIField[];
    submitButtonText?: string;
    actionType?: string; // e.g., "ADD_ENTRY"
    targetStateKey?: string; // e.g., "tasks" or "expenses"

    // For Lists/Tables
    columns?: Array<{
      key: string;
      label: string;
      type: "text" | "number" | "boolean" | "date" | "badge";
      badgeColors?: Record<string, string>; // e.g., { "high": "red", "medium": "yellow" }
    }>;
    stateKey?: string; // item list state, e.g. "tasks"
    actions?: Array<{
      id: string;
      label: string;
      type: "toggle_boolean" | "delete" | "increment";
      stateKeyTarget?: string; // field inside object to toggle
      iconName?: string;
    }>;
    emptyText?: string;

    // For Charts
    chartType?: "bar" | "pie" | "line";
    groupByField?: string; // key from objects to group, e.g., "category" or "status"
    measureField?: string; // if summing/averaging instead of count
    measureType?: "count" | "sum";
    xAxisLabel?: string;
    yAxisLabel?: string;
  };
}

export interface GeneratedApp {
  appName: string;
  appDescription: string;
  themeColor: {
    primary: string; // tailwind blue-600, etc.
    primaryHover: string;
    accent: string;
    background: string;
    cardBg: string;
    textDark: string;
    textLight: string;
  };
  techStack: string[];
  features: Feature[];
  mockDataState: Record<string, any[]>; // e.g., { tasks: [...], expenses: [...] }
  uiComponents: UIComponent[];
  suggestedFiles: Array<{
    path: string;
    content: string;
    language: string;
  }>;
}

export interface Message {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: Date;
}

export interface ReadmeTemplate {
  id: string;
  title: string;
  description: string;
  emoji: string;
  content: string;
}
