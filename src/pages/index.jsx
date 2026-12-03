import React from "react";
import Layout from "./Layout.jsx";

import Dashboard from "./Dashboard";

import Departments from "./Departments";

import Perspectives from "./Perspectives";

import PerspectiveRisks from "./PerspectiveRisks";

import PerspectiveMigration from "./PerspectiveMigration";

import AddDepartment from "./AddDepartment";

import AddRisk from "./AddRisk";

import DepartmentRisks from "./DepartmentRisks";

import AllRisks from "./AllRisks";

import Register from "./Register";

import InvitationCodes from "./InvitationCodes";

import AddInvitationCode from "./AddInvitationCode";

import UserManagement from "./UserManagement";

import ForgotPassword from "./ForgotPassword";

import UpdatePassword from "./UpdatePassword";

import FinanceDashboard from "./FinanceDashboard";

import StrategicPlanning from "./StrategicPlanning";

import CustomerAnalysis from "./CustomerAnalysis";

import MarketAnalysis from "./MarketAnalysis";

import StrategicInitiatives from "./StrategicInitiatives";
import StrategicIdentity from "./StrategicIdentity";

import ScoreCard from "./ScoreCard";

import MarketConclusions from "./MarketConclusions";
import MarketOpportunities from "./MarketOpportunities";
import ExternalDiagnosis from "./ExternalDiagnosis";
import StrategicRisks from "./StrategicRisks";

import OpportunityAnalysis from "./OpportunityAnalysis";

import OpportunityConclusions from "./OpportunityConclusions";

import FinancialStrategies from "./FinancialStrategies";

import StrategicSummary from "./StrategicSummary";

import StrategicMap from "./StrategicMap";

import StrategicMapCalibrated from "./StrategicMapCalibrated";

import FodaAnalysis from "./FodaAnalysis";

import BusinessAnalysis from "./BusinessAnalysis";

import SwotAnalysis from "./SwotAnalysis";

import FinancialHistory from "./FinancialHistory";

import FinancialProjection from "./FinancialProjection";

import FinancialCurrent from "./FinancialCurrent";

import FinAnalysisHome from "./FinAnalysisHome";

import FinAnalysisData from "./FinAnalysisData";

import FinAnalysisIncome from "./FinAnalysisIncome";

import FinAnalysisBalance from "./FinAnalysisBalance";

import FinAnalysisCashflow from "./FinAnalysisCashflow";

import FinAnalysisRatios from "./FinAnalysisRatios";

import FinAnalysisReport from "./FinAnalysisReport";
import FinAnalysisCuts from "./FinAnalysisCuts";

import FinAnalysisSegments from "./FinAnalysisSegments";

import FinAnalysisExpenses from "./FinAnalysisExpenses";

import FinAnalysisSeasonality from "./FinAnalysisSeasonality";
import DependencyHome from "./DependencyHome";
import DependencyLog from "./DependencyLog";
import DependencyDecisions from "./DependencyDecisions";
import DependencyAnalysis from "./DependencyAnalysis";
import DependencyBaseline from "./DependencyBaseline";
import DependencyMap from "./DependencyMap";

import OAuthConsent from "./OAuthConsent";

import ModuleLauncher from "./ModuleLauncher";
import CompanyTeam from "./CompanyTeam";
import ChangeLog from "./ChangeLog";
import AdminCompanies from "./AdminCompanies";

import ModuleInDevelopment from "./ModuleInDevelopment";

import ModuleAccessAdmin from "./ModuleAccessAdmin";

import ExecutiveSummary from "./ExecutiveSummary";

import IaUsageAdmin from "./IaUsageAdmin";

import { ModuleAccessProvider } from "@/components/ModuleAccessContext";

import { BrowserRouter as Router, Route, Routes, useLocation, Navigate } from 'react-router-dom';

const PAGES = {

    ModuleLauncher: ModuleLauncher,
    Company: CompanyTeam,
    ChangeLog: ChangeLog,
    Companies: AdminCompanies,

    ModuleInDevelopment: ModuleInDevelopment,

    ModuleAccess: ModuleAccessAdmin,

    ExecutiveSummary: ExecutiveSummary,

    IaUsage: IaUsageAdmin,

    Dashboard: Dashboard,

    Departments: Departments,

    Perspectives: Perspectives,

    PerspectiveRisks: PerspectiveRisks,

    PerspectiveMigration: PerspectiveMigration,

    AddDepartment: AddDepartment,

    AddRisk: AddRisk,

    DepartmentRisks: DepartmentRisks,

    AllRisks: AllRisks,

    InvitationCodes: InvitationCodes,

    AddInvitationCode: AddInvitationCode,

    UserManagement: UserManagement,

    FinanceDashboard: FinanceDashboard,

    StrategicPlanning: StrategicPlanning,

    CustomerAnalysis: CustomerAnalysis,

    MarketAnalysis: MarketAnalysis,

    MarketConclusions: MarketConclusions,
    MarketOpportunities: MarketOpportunities,
    ExternalDiagnosis: ExternalDiagnosis,
    StrategicRisks: StrategicRisks,

    OpportunityAnalysis: OpportunityAnalysis,

    OpportunityConclusions: OpportunityConclusions,

    FinancialStrategies: FinancialStrategies,

    Foda: FodaAnalysis,

    StrategicSummary: StrategicSummary,

    StrategicMap: StrategicMap,

    StrategicMapCalibrated: StrategicMapCalibrated,

    StrategicInitiatives: StrategicInitiatives,
    StrategicIdentity: StrategicIdentity,

    ScoreCard: ScoreCard,

    BusinessAnalysis: BusinessAnalysis,

    SwotAnalysis: SwotAnalysis,

    FinAnalysisHome: FinAnalysisHome,

    FinAnalysisData: FinAnalysisData,

    FinAnalysisIncome: FinAnalysisIncome,

    FinAnalysisBalance: FinAnalysisBalance,

    FinAnalysisCashflow: FinAnalysisCashflow,

    FinAnalysisRatios: FinAnalysisRatios,

    FinAnalysisReport: FinAnalysisReport,
    FinAnalysisCuts: FinAnalysisCuts,

    FinAnalysisSegments: FinAnalysisSegments,

    FinAnalysisExpenses: FinAnalysisExpenses,

    FinAnalysisSeasonality: FinAnalysisSeasonality,
    DependencyHome: DependencyHome,
    DependencyLog: DependencyLog,
    DependencyDecisions: DependencyDecisions,
    DependencyAnalysis: DependencyAnalysis,
    DependencyBaseline: DependencyBaseline,
    DependencyMap: DependencyMap,

    FinancialHistory: FinancialHistory,

    FinancialProjection: FinancialProjection,

    FinancialCurrent: FinancialCurrent,

}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    const [theme, setTheme] = React.useState("dark");

    React.useEffect(() => {
        const savedTheme = localStorage.getItem('app-theme') || 'dark';
        setTheme(savedTheme);
    }, []);

    const toggleTheme = () => {
        setTheme(currentTheme => {
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';
            localStorage.setItem('app-theme', newTheme);
            return newTheme;
        });
    };

    return (
        <Routes>
            {/* Public routes - outside Layout */}
            <Route path="/register" element={<Register theme={theme} toggleTheme={toggleTheme} />} />
            <Route path="/forgot-password" element={<ForgotPassword theme={theme} toggleTheme={toggleTheme} />} />
            <Route path="/update-password" element={<UpdatePassword theme={theme} toggleTheme={toggleTheme} />} />
            <Route path="/oauth/consent" element={<OAuthConsent />} />

            {/* Protected routes - inside Layout */}
            <Route path="/" element={
                <Layout currentPageName={currentPage}>
                    <ModuleLauncher />
                </Layout>
            } />
            <Route path="/ModuleLauncher" element={
                <Layout currentPageName={currentPage}>
                    <ModuleLauncher />
                </Layout>
            } />
            <Route path="/Company" element={
                <Layout currentPageName={currentPage}>
                    <CompanyTeam />
                </Layout>
            } />
            <Route path="/ChangeLog" element={
                <Layout currentPageName={currentPage}>
                    <ChangeLog />
                </Layout>
            } />
            <Route path="/Companies" element={
                <Layout currentPageName={currentPage}>
                    <AdminCompanies />
                </Layout>
            } />
            <Route path="/ModuleInDevelopment" element={
                <Layout currentPageName={currentPage}>
                    <ModuleInDevelopment />
                </Layout>
            } />
            <Route path="/ModuleAccess" element={
                <Layout currentPageName={currentPage}>
                    <ModuleAccessAdmin />
                </Layout>
            } />
            <Route path="/ExecutiveSummary" element={
                <Layout currentPageName={currentPage}>
                    <ExecutiveSummary />
                </Layout>
            } />
            <Route path="/IaUsage" element={
                <Layout currentPageName={currentPage}>
                    <IaUsageAdmin />
                </Layout>
            } />
            <Route path="/Dashboard" element={
                <Layout currentPageName={currentPage}>
                    <Dashboard />
                </Layout>
            } />
            <Route path="/Departments" element={
                <Layout currentPageName={currentPage}>
                    <Departments />
                </Layout>
            } />
            <Route path="/Perspectives" element={
                <Layout currentPageName={currentPage}>
                    <Perspectives />
                </Layout>
            } />
            <Route path="/PerspectiveRisks" element={
                <Layout currentPageName={currentPage}>
                    <PerspectiveRisks />
                </Layout>
            } />
            <Route path="/PerspectiveMigration" element={
                <Layout currentPageName={currentPage}>
                    <PerspectiveMigration />
                </Layout>
            } />
            <Route path="/AddDepartment" element={
                <Layout currentPageName={currentPage}>
                    <AddDepartment />
                </Layout>
            } />
            <Route path="/AddRisk" element={
                <Layout currentPageName={currentPage}>
                    <AddRisk />
                </Layout>
            } />
            <Route path="/DepartmentRisks" element={
                <Layout currentPageName={currentPage}>
                    <DepartmentRisks />
                </Layout>
            } />
            <Route path="/AllRisks" element={
                <Layout currentPageName={currentPage}>
                    <AllRisks />
                </Layout>
            } />
            <Route path="/InvitationCodes" element={
                <Layout currentPageName={currentPage}>
                    <InvitationCodes />
                </Layout>
            } />
            <Route path="/AddInvitationCode" element={
                <Layout currentPageName={currentPage}>
                    <AddInvitationCode />
                </Layout>
            } />
            <Route path="/UserManagement" element={
                <Layout currentPageName={currentPage}>
                    <UserManagement />
                </Layout>
            } />
            <Route path="/FinanceDashboard" element={
                <Layout currentPageName={currentPage}>
                    <FinanceDashboard />
                </Layout>
            } />
            <Route path="/StrategicPlanning" element={
                <Layout currentPageName={currentPage}>
                    <StrategicPlanning />
                </Layout>
            } />
            <Route path="/CustomerAnalysis" element={
                <Layout currentPageName={currentPage}>
                    <CustomerAnalysis />
                </Layout>
            } />
            <Route path="/MarketAnalysis" element={
                <Layout currentPageName={currentPage}>
                    <MarketAnalysis />
                </Layout>
            } />
            <Route path="/MarketOpportunities" element={
                <Layout currentPageName={currentPage}>
                    <MarketOpportunities />
                </Layout>
            } />
            <Route path="/ExternalDiagnosis" element={
                <Layout currentPageName={currentPage}>
                    <ExternalDiagnosis />
                </Layout>
            } />
            <Route path="/StrategicRisks" element={
                <Layout currentPageName={currentPage}>
                    <StrategicRisks />
                </Layout>
            } />
            <Route path="/MarketConclusions" element={
                <Layout currentPageName={currentPage}>
                    <MarketConclusions />
                </Layout>
            } />
            <Route path="/OpportunityAnalysis" element={
                <Layout currentPageName={currentPage}>
                    <OpportunityAnalysis />
                </Layout>
            } />
            <Route path="/OpportunityConclusions" element={
                <Layout currentPageName={currentPage}>
                    <OpportunityConclusions />
                </Layout>
            } />
            <Route path="/FinancialStrategies" element={
                <Layout currentPageName={currentPage}>
                    <FinancialStrategies />
                </Layout>
            } />
            <Route path="/Foda" element={
                <Layout currentPageName={currentPage}>
                    <FodaAnalysis />
                </Layout>
            } />
            <Route path="/StrategicSummary" element={
                <Layout currentPageName={currentPage}>
                    <StrategicSummary />
                </Layout>
            } />
            <Route path="/StrategicMap" element={
                <Layout currentPageName={currentPage}>
                    <StrategicMap />
                </Layout>
            } />
            <Route path="/StrategicMapCalibrated" element={
                <Layout currentPageName={currentPage}>
                    <StrategicMapCalibrated />
                </Layout>
            } />
            <Route path="/StrategicInitiatives" element={
                <Layout currentPageName={currentPage}>
                    <StrategicInitiatives />
                </Layout>
            } />
            <Route path="/StrategicIdentity" element={
                <Layout currentPageName={currentPage}>
                    <StrategicIdentity />
                </Layout>
            } />
            <Route path="/ScoreCard" element={
                <Layout currentPageName={currentPage}>
                    <ScoreCard />
                </Layout>
            } />
            <Route path="/BusinessAnalysis" element={
                <Layout currentPageName={currentPage}>
                    <BusinessAnalysis />
                </Layout>
            } />
            <Route path="/SwotAnalysis" element={
                <Layout currentPageName={currentPage}>
                    <SwotAnalysis />
                </Layout>
            } />
            <Route path="/FinAnalysisHome" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisHome />
                </Layout>
            } />
            <Route path="/FinAnalysisData" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisData />
                </Layout>
            } />
            <Route path="/FinAnalysisIncome" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisIncome />
                </Layout>
            } />
            <Route path="/FinAnalysisBalance" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisBalance />
                </Layout>
            } />
            <Route path="/FinAnalysisCashflow" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisCashflow />
                </Layout>
            } />
            <Route path="/FinAnalysisRatios" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisRatios />
                </Layout>
            } />
            <Route path="/FinAnalysisReport" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisReport />
                </Layout>
            } />
            <Route path="/FinAnalysisCuts" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisCuts />
                </Layout>
            } />
            <Route path="/FinAnalysisSegments" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisSegments />
                </Layout>
            } />
            <Route path="/FinAnalysisExpenses" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisExpenses />
                </Layout>
            } />
            <Route path="/FinAnalysisSeasonality" element={
                <Layout currentPageName={currentPage}>
                    <FinAnalysisSeasonality />
                </Layout>
            } />
            <Route path="/FinancialHistory" element={
                <Layout currentPageName={currentPage}>
                    <FinancialHistory />
                </Layout>
            } />
            <Route path="/FinancialProjection" element={
                <Layout currentPageName={currentPage}>
                    <FinancialProjection />
                </Layout>
            } />
            <Route path="/FinancialCurrent" element={
                <Layout currentPageName={currentPage}>
                    <FinancialCurrent />
                </Layout>
            } />
            <Route path="/DependencyHome" element={
                <Layout currentPageName={currentPage}>
                    <DependencyHome />
                </Layout>
            } />
            <Route path="/DependencyLog" element={
                <Layout currentPageName={currentPage}>
                    <DependencyLog />
                </Layout>
            } />
            <Route path="/DependencyDecisions" element={
                <Layout currentPageName={currentPage}>
                    <DependencyDecisions />
                </Layout>
            } />
            <Route path="/DependencyAnalysis" element={
                <Layout currentPageName={currentPage}>
                    <DependencyAnalysis />
                </Layout>
            } />
            <Route path="/DependencyBaseline" element={
                <Layout currentPageName={currentPage}>
                    <DependencyBaseline />
                </Layout>
            } />
            <Route path="/DependencyMap" element={
                <Layout currentPageName={currentPage}>
                    <DependencyMap />
                </Layout>
            } />
            {/* Cualquier ruta desconocida (por ejemplo, pantallas que ya no existen) vuelve al inicio. */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default function Pages() {
    return (
        <Router>
            <ModuleAccessProvider>
                <PagesContent />
            </ModuleAccessProvider>
        </Router>
    );
}