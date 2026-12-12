import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { lazy, Suspense } from "react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import ProtectedRoute from "@/components/ProtectedRoute";
import { AuthProvider } from "@/lib/auth";
import { RouteMetadataDefaults } from "@/components/RouteMetadata";

const MarginSimulator = lazy(() => import("@/pages/MarginSimulator"));
const InferenceHome = lazy(() => import("@/pages/QuoteHome"));
const Benchmarks = lazy(() => import("@/pages/Benchmarks"));
const QuoteBuilder = lazy(() => import("@/pages/QuoteBuilder"));
const AgentsPage = lazy(() => import("@/pages/AgentsPage"));
const CostPerUser = lazy(() => import("@/pages/CostPerUser"));
const BudgetPlanner = lazy(() => import("@/pages/BudgetPlanner"));
const Pricing = lazy(() => import("@/pages/Pricing"));
const Terms = lazy(() => import("@/pages/Terms"));
const Privacy = lazy(() => import("@/pages/Privacy"));
const Contact = lazy(() => import("@/pages/Contact"));
const ResearchGuide = lazy(() => import("@/pages/ResearchGuide"));
const Blog = lazy(() => import("@/pages/Blog"));
const BlogCostPerUser = lazy(() => import("@/pages/BlogCostPerUser"));
const BlogBudgetPlanning = lazy(() => import("@/pages/BlogBudgetPlanning"));
const BlogSupportChatbotPricing = lazy(() => import("@/pages/BlogSupportChatbotPricing"));
const BlogAiAutomationRetainer = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.AiAutomationRetainer })));
const BlogAiAutomationProposal = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.AiAutomationProposal })));
const BlogAiCreditsPricing = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.AiCreditsPricing })));
const BlogLlmBudgetManagement = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.LlmBudgetManagement })));
const BlogAiAutomationRoi = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.AiAutomationRoi })));
const BlogAiAgentCostPerTask = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.AiAgentCostPerTask })));
const BlogAiAutomationAgencyPricing = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.AiAutomationAgencyPricing })));
const BlogAiAgentDevelopmentCost = lazy(() => import("@/pages/BlogPricingGuides").then((page) => ({ default: page.AiAgentDevelopmentCost })));
const CompareIndex = lazy(() => import("@/pages/CompareIndex"));
const ComparePage = lazy(() => import("@/pages/ComparePage"));
const ToolsIndex = lazy(() => import("@/pages/ToolsIndex"));
const AcquisitionToolPage = lazy(() => import("@/pages/AcquisitionToolPage"));
const LlmPricingPage = lazy(() => import("@/pages/LlmPricingPage"));
const SignInPage = lazy(() => import("@/pages/SignInPage"));
const SignUpPage = lazy(() => import("@/pages/SignUpPage"));
const AccountPage = lazy(() => import("@/pages/AccountPage"));

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function LoadingSpinner() {
  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-background">
      <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
    </div>
  );
}

function Router() {
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <Navigation />
      <main className="flex-1">
        <Suspense fallback={<LoadingSpinner />}>
          <Switch>
            <Route path="/" component={InferenceHome} />
            <Route path="/benchmarks" component={Benchmarks} />
            <Route path="/margin-calculator" component={MarginSimulator} />
            <Route path="/ai-service-pricing-calculator" component={QuoteBuilder} />
            <Route path="/quote/:id" component={QuoteBuilder} />
            <Route path="/agents" component={AgentsPage} />
            <Route path="/cost-per-user" component={CostPerUser} />
            <Route path="/budget-planner" component={BudgetPlanner} />
            <Route path="/pricing" component={Pricing} />
            <Route path="/terms" component={Terms} />
            <Route path="/privacy" component={Privacy} />
            <Route path="/contact" component={Contact} />
            <Route path="/blog" component={Blog} />
            <Route path="/blog/how-to-calculate-llm-cost-per-user" component={BlogCostPerUser} />
            <Route path="/blog/ai-api-budget-planning-for-startups" component={BlogBudgetPlanning} />
            <Route path="/blog/how-to-price-ai-support-chatbot" component={BlogSupportChatbotPricing} />
            <Route path="/blog/ai-automation-retainer-pricing" component={BlogAiAutomationRetainer} />
            <Route path="/blog/ai-automation-proposal-template" component={BlogAiAutomationProposal} />
            <Route path="/blog/how-to-price-ai-credits" component={BlogAiCreditsPricing} />
            <Route path="/blog/llm-budget-management" component={BlogLlmBudgetManagement} />
            <Route path="/blog/ai-automation-roi" component={BlogAiAutomationRoi} />
            <Route path="/blog/ai-agent-cost-per-task" component={BlogAiAgentCostPerTask} />
            <Route path="/blog/ai-automation-agency-pricing" component={BlogAiAutomationAgencyPricing} />
            <Route path="/blog/ai-agent-development-cost" component={BlogAiAgentDevelopmentCost} />
            <Route path="/llm-pricing" component={LlmPricingPage} />
            <Route path="/compare" component={CompareIndex} />
            <Route path="/compare/:slug" component={ComparePage} />
            <Route path="/tools" component={ToolsIndex} />
            <Route path="/tools/:slug" component={AcquisitionToolPage} />
            <Route path="/sign-in" component={SignInPage} />
            <Route path="/sign-up" component={SignUpPage} />
            <Route path="/account">
              <ProtectedRoute>
                <AccountPage />
              </ProtectedRoute>
            </Route>
            <Route path="/blog/:slug">{({ slug }) => <ResearchGuide slug={slug} />}</Route>
            <Route component={NotFound} />
          </Switch>
          <RouteMetadataDefaults />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Router />
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </WouterRouter>
  );
}

export default App;
