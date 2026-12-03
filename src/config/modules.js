import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
  Plus,
  Compass,
  Map,
  TrendingUp,
  FileText,
  LineChart,
  BarChart3,
  Ticket,
  Users,
  BookOpen,
  Settings,
  Calculator,
  Globe,
  ClipboardCheck,
  Sprout,
  ListChecks,
  Banknote,
  ListOrdered,
  Filter,
  ClipboardList,
  Trophy,
  Grid2x2,
  Layers,
  Receipt,
  Scale,
  Waves,
  Gauge,
  PieChart,
  CalendarRange,
  Sparkles,
  Radar,
  ShieldAlert,
  History,
  Waypoints,
  Gem,
  NotebookPen,
  MessagesSquare,
} from "lucide-react";

// ============================================================
// Registro central de módulos de la aplicación.
//
// Cada módulo agrupa las pantallas (páginas) que le pertenecen. Este registro
// alimenta tanto el selector de módulos (ModuleLauncher) como el menú lateral,
// que ahora se acota a las páginas del módulo activo.
//
// - key: identificador único del módulo. Se usará también para el control de
//   acceso por usuario (Fase 2).
// - status: 'ready' (disponible) | 'in-development' (aún no desarrollado).
// - adminOnly: solo visible para administradores.
// - home: página a la que entra el módulo desde el selector.
// - pages: elementos del menú lateral dentro del módulo. `external` marca un
//   enlace que abre en pestaña nueva (ej. la documentación HTML).
//
// El orden del arreglo es el orden en pantalla (selector, empresas, equipo).
// ============================================================

export const MODULES = [
  {
    // Mapa de dependencia (VIA · Modo Director · Semana 1): el empresario
    // registra una semana de actividades y de decisiones que le llegan; la
    // app calcula la línea base y el asistente redacta el diagnóstico.
    // Va primero a propósito: el orden de este arreglo es el orden en que se
    // ven los módulos en el selector y en las listas de módulos.
    key: "dependency",
    nameKey: "moduleDependency",
    descKey: "moduleDependencyDesc",
    icon: Waypoints,
    accent: "text-violet-500",
    bg: "bg-violet-500/15",
    status: "ready",
    home: "DependencyHome",
    pages: [
      { pageKey: "DependencyHome", nameKey: "navDependencyHome", icon: Waypoints },
      { pageKey: "DependencyLog", nameKey: "navDependencyLog", icon: NotebookPen },
      { pageKey: "DependencyDecisions", nameKey: "navDependencyDecisions", icon: MessagesSquare },
      // Tres pasos (capturar, capturar, analizar) y dos resultados, como las
      // hojas del método: Línea base y Mapa de dependencia.
      { pageKey: "DependencyAnalysis", nameKey: "navDependencyAnalysis", icon: Sparkles },
      { pageKey: "DependencyBaseline", nameKey: "navDependencyBaseline", icon: BarChart3 },
      { pageKey: "DependencyMap", nameKey: "navDependencyMap", icon: Waypoints },
    ],
  },
  {
    key: "risk",
    nameKey: "moduleRisk",
    descKey: "moduleRiskDesc",
    icon: ShieldCheck,
    accent: "text-emerald-500",
    bg: "bg-emerald-500/15",
    status: "ready",
    home: "Dashboard",
    pages: [
      { pageKey: "Dashboard", nameKey: "dashboard", icon: LayoutDashboard },
      { pageKey: "Perspectives", nameKey: "perspectives", icon: Layers },
      { pageKey: "AllRisks", nameKey: "allRisks", icon: ShieldCheck },
      { pageKey: "AddRisk", nameKey: "addRisk", icon: Plus },
      // Accesibles por URL y desde Perspectivas/asistente, sin aparecer en el menú.
      // Deben seguir registradas aquí para que mantengan el menú del módulo activo.
      { pageKey: "Departments", hidden: true },
      { pageKey: "PerspectiveRisks", hidden: true },
      { pageKey: "PerspectiveMigration", hidden: true },
      { pageKey: "DepartmentRisks", hidden: true },
      { pageKey: "AddDepartment", hidden: true },
    ],
  },
  {
    // Análisis financiero: la sección histórica del modelo financiero.
    // Distinto de la planeación financiera (proyección); va antes de la
    // planeación estratégica en el flujo.
    key: "fin-analysis",
    nameKey: "moduleFinAnalysis",
    descKey: "moduleFinAnalysisDesc",
    icon: Calculator,
    accent: "text-cyan-500",
    bg: "bg-cyan-500/15",
    status: "ready",
    home: "FinAnalysisHome",
    // Modelo MP-AFH1: captura (estados financieros), resultados (razones e
    // informe) y análisis opcionales (segmentos, desglose del gasto,
    // estacionalidad). El grupo de la página activa se abre solo.
    groups: [
      { key: "captura", nameKey: "navGroupFinCapture" },
      { key: "resultados", nameKey: "navGroupFinResults" },
      { key: "opcionales", nameKey: "navGroupFinOptional" },
    ],
    pages: [
      { pageKey: "FinAnalysisHome", nameKey: "navFinAnalysisHome", icon: Calculator },
      { pageKey: "FinAnalysisData", nameKey: "navFinAnalysisData", icon: Building2, group: "captura" },
      { pageKey: "FinAnalysisIncome", nameKey: "navFinAnalysisIncome", icon: FileText, group: "captura" },
      { pageKey: "FinAnalysisBalance", nameKey: "navFinAnalysisBalance", icon: Scale, group: "captura" },
      { pageKey: "FinAnalysisCashflow", nameKey: "navFinAnalysisCashflow", icon: Waves, group: "captura" },
      { pageKey: "FinAnalysisRatios", nameKey: "navFinAnalysisRatios", icon: Gauge, group: "resultados" },
      { pageKey: "FinAnalysisReport", nameKey: "navFinAnalysisReport", icon: BarChart3, group: "resultados" },
      { pageKey: "FinAnalysisCuts", nameKey: "navFinAnalysisCuts", icon: History, group: "resultados" },
      { pageKey: "FinAnalysisSegments", nameKey: "navFinAnalysisSegments", icon: PieChart, group: "opcionales" },
      { pageKey: "FinAnalysisExpenses", nameKey: "navFinAnalysisExpenses", icon: Receipt, group: "opcionales" },
      { pageKey: "FinAnalysisSeasonality", nameKey: "navFinAnalysisSeasonality", icon: CalendarRange, group: "opcionales" },
    ],
  },
  {
    key: "strategic",
    nameKey: "moduleStrategic",
    descKey: "moduleStrategicDesc",
    icon: Compass,
    accent: "text-blue-500",
    bg: "bg-blue-500/15",
    status: "ready",
    home: "StrategicPlanning",
    // Secciones plegables del menú lateral (los items con `group` se agrupan
    // bajo estos encabezados; el grupo de la página activa se abre solo).
    groups: [
      { key: "analysis", nameKey: "navGroupAnalysis" },
      { key: "strategy", nameKey: "navGroupStrategy" },
      { key: "action", nameKey: "navGroupAction" },
    ],
    pages: [
      { pageKey: "StrategicPlanning", nameKey: "navStrategicHome", icon: Compass },
      { pageKey: "CustomerAnalysis", nameKey: "navCustomerAnalysis", icon: Users, group: "analysis" },
      { pageKey: "MarketAnalysis", nameKey: "navMarketAnalysis", icon: Globe, group: "analysis" },
      { pageKey: "MarketOpportunities", nameKey: "navMarketOpportunities", icon: Waves, group: "analysis" },
      { pageKey: "MarketConclusions", nameKey: "navMarketConclusions", icon: ClipboardCheck, group: "analysis" },
      { pageKey: "OpportunityAnalysis", nameKey: "navOpportunityAnalysis", icon: Sprout, group: "analysis" },
      { pageKey: "OpportunityConclusions", nameKey: "navOpportunityConclusions", icon: ListChecks, group: "analysis" },
      { pageKey: "FinancialStrategies", nameKey: "navFinancialStrategies", icon: Banknote, group: "analysis" },
      { pageKey: "ExternalDiagnosis", nameKey: "navExternalDiagnosis", icon: Radar, group: "analysis" },
      { pageKey: "Foda", nameKey: "navFoda", icon: Grid2x2, group: "strategy" },
      { pageKey: "StrategicSummary", nameKey: "navStrategicSummary", icon: ListOrdered, group: "strategy" },
      { pageKey: "StrategicRisks", nameKey: "navStrategicRisks", icon: ShieldAlert, group: "strategy" },
      { pageKey: "StrategicMap", nameKey: "navStrategicMap", icon: Map, group: "strategy" },
      { pageKey: "StrategicMapCalibrated", nameKey: "navStrategicMapCalibrated", icon: Filter, group: "strategy" },
      { pageKey: "StrategicIdentity", nameKey: "navStrategicIdentity", icon: Gem, group: "action" },
      { pageKey: "StrategicInitiatives", nameKey: "navStrategicInitiatives", icon: ClipboardList, group: "action" },
      { pageKey: "ScoreCard", nameKey: "navScoreCard", icon: Trophy, group: "action" },
      // Mockups anteriores; accesibles por URL sin aparecer en el menú.
      { pageKey: "SwotAnalysis", hidden: true },
      { pageKey: "BusinessAnalysis", hidden: true },
    ],
  },
  {
    key: "financial",
    nameKey: "moduleFinancial",
    descKey: "moduleFinancialDesc",
    icon: TrendingUp,
    accent: "text-orange-500",
    bg: "bg-orange-500/15",
    status: "in-development",
    home: "FinanceDashboard",
    pages: [
      { pageKey: "FinanceDashboard", nameKey: "navFinancialPlanning", icon: TrendingUp },
      { pageKey: "FinancialCurrent", nameKey: "navFinCurrent", icon: FileText },
      { pageKey: "FinancialProjection", nameKey: "navFinProjection", icon: LineChart },
      { pageKey: "FinancialHistory", nameKey: "navFinHistory", icon: BarChart3 },
    ],
  },
  {
    key: "admin",
    nameKey: "moduleAdmin",
    descKey: "moduleAdminDesc",
    icon: Settings,
    accent: "text-accent",
    bg: "bg-accent/15",
    status: "ready",
    adminOnly: true,
    home: "InvitationCodes",
    pages: [
      { pageKey: "InvitationCodes", nameKey: "invitationCodes", icon: Ticket },
      { pageKey: "UserManagement", nameKey: "userManagement", icon: Users },
      { pageKey: "Companies", nameKey: "navCompanies", icon: Building2 },
      // Asignación por usuario: la sustituye «Empresas» (los módulos son de la
      // empresa). La ruta sigue viva mientras la base no tenga empresas.
      { pageKey: "ModuleAccess", hidden: true },
      { pageKey: "IaUsage", nameKey: "navIaUsage", icon: Sparkles },
      { pageKey: "Documentation", nameKey: "documentation", icon: BookOpen, external: "/documentacion.html" },
      { pageKey: "AddInvitationCode", hidden: true },
    ],
  },
];

// Devuelve el módulo que contiene una página dada (o null si no pertenece a
// ninguno, ej. el propio selector de módulos).
export function findModuleByPage(pageName) {
  return MODULES.find((m) => m.pages.some((p) => p.pageKey === pageName)) || null;
}

// ¿El usuario tiene acceso a este módulo?
// - Los administradores tienen acceso a todos los módulos.
// - Los módulos adminOnly solo son para administradores.
// - Para el resto, el acceso depende de los módulos concedidos al usuario
//   (Fase 2). `grantedModules` es un arreglo de keys (ej. ['risk','strategic']).
export function canAccessModule(module, { isAdmin, grantedModules = [] }) {
  if (!module) return false;
  if (isAdmin) return true;
  if (module.adminOnly) return false;
  return grantedModules.includes(module.key);
}

// Devuelve los módulos visibles para el usuario, según su rol y los módulos
// que se le concedieron.
export function getVisibleModules({ isAdmin, grantedModules = [] }) {
  return MODULES.filter((m) => canAccessModule(m, { isAdmin, grantedModules }));
}

// Lista de módulos que un admin puede asignar a un usuario: todos menos los
// adminOnly (esos van implícitos con el rol de administrador).
export function getAssignableModules() {
  return MODULES.filter((m) => !m.adminOnly);
}
