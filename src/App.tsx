import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Rooms from "./pages/Rooms";
import TestNotify from "./pages/TestNotify";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Account from "./pages/Account";
import Admin from "./pages/Admin";
import Gallery from "./pages/Gallery";
import RoomsAdmin from "./pages/RoomsAdmin";
import ReviewsTest from "./pages/ReviewsTest";
import Features from "./pages/Features";
import Pricing from "./pages/Pricing";
import FAQ from "./pages/FAQ";
import Demo from "./pages/Demo";
import Shop from "./pages/Shop";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import AdminRoute from "./components/auth/AdminRoute";

const queryClient = new QueryClient();

import ErrorBoundary from '@/components/ErrorBoundary';
import WhatsAppButton from '@/components/layout/WhatsAppButton';
import BackToTopButton from '@/components/layout/BackToTopButton';
import BackOrHomeButton from '@/components/layout/BackOrHomeButton';

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <ErrorBoundary>
        <BrowserRouter>
          <WhatsAppButton />
          <BackToTopButton />
          <BackOrHomeButton />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/sobre" element={<About />} />
            <Route path="/contato" element={<Contact />} />
            <Route path="/quartos" element={<Rooms />} />
            <Route path="/test-notify" element={<TestNotify />} />
            <Route path="/reviews-test" element={<ReviewsTest />} />
            <Route path="/login" element={<Login />} />
            <Route path="/registro" element={<Register />} />
            <Route path="/conta" element={<ProtectedRoute><Account /></ProtectedRoute>} />
            <Route path="/galeria" element={<Gallery />} />
            <Route path="/funcionalidades" element={<Features />} />
            <Route path="/precos" element={<Pricing />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/demo" element={<Demo />} />
            <Route path="/lojinha" element={<Shop />} />
            <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
            <Route path="/admin/quartos" element={<AdminRoute><RoomsAdmin /></AdminRoute>} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
