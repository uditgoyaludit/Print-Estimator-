import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Printer, FileText, LayoutDashboard, Shield, Sparkles } from 'lucide-react';
import OrderIntakePage from './pages/OrderIntakePage';
import OrderDetailsPage from './pages/OrderDetailsPage';
import OrderHistoryPage from './pages/OrderHistoryPage';
import CSRDashboardPage from './pages/CSRDashboardPage';

function Navigation() {
  const location = useLocation();
  
  const isActive = (path: string) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };
  
  return (
    <nav className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 shadow-xl sticky top-0 z-50 backdrop-blur-sm bg-opacity-95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          {/* Logo */}
          <div className="flex items-center space-x-3 group">
            <div className="relative">
              <div className="absolute inset-0 bg-white rounded-xl blur opacity-75 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative p-2 bg-white rounded-xl shadow-lg transform group-hover:scale-110 transition-all duration-300">
                <Printer className="h-8 w-8 text-indigo-600" />
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                Print<span className="text-pink-200">Estimator</span>
                <Sparkles className="h-4 w-4 text-yellow-300 animate-pulse" />
              </h1>
              <p className="text-xs text-indigo-100 font-medium">AI-Powered Workflow Automation</p>
            </div>
          </div>
          
          {/* Navigation Links */}
          <div className="flex space-x-2">
            <Link
              to="/"
              className={`group flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${
                isActive('/')
                  ? 'bg-white text-indigo-600 shadow-2xl transform scale-105'
                  : 'text-white hover:bg-white/20 hover:scale-105'
              }`}
            >
              <FileText className="h-4 w-4 group-hover:rotate-12 transition-transform" />
              New Order
            </Link>
            <Link
              to="/orders"
              className={`group flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${
                isActive('/orders') && !isActive('/admin/csr')
                  ? 'bg-white text-purple-600 shadow-2xl transform scale-105'
                  : 'text-white hover:bg-white/20 hover:scale-105'
              }`}
            >
              <LayoutDashboard className="h-4 w-4 group-hover:rotate-12 transition-transform" />
              Orders
            </Link>
            <Link
              to="/admin/csr"
              className={`group flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-300 ${
                isActive('/admin/csr')
                  ? 'bg-white text-pink-600 shadow-2xl transform scale-105'
                  : 'text-white hover:bg-white/20 hover:scale-105'
              }`}
            >
              <Shield className="h-4 w-4 group-hover:rotate-12 transition-transform" />
              CSR Dashboard
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
        <Navigation />
        
        <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 pb-20">
          <Routes>
            <Route path="/" element={<OrderIntakePage />} />
            <Route path="/orders" element={<OrderHistoryPage />} />
            <Route path="/orders/:id" element={<OrderDetailsPage />} />
            <Route path="/admin/csr" element={<CSRDashboardPage />} />
          </Routes>
        </main>
        
        {/* Footer */}
        <footer className="bg-gradient-to-r from-gray-900 via-indigo-900 to-purple-900 text-white py-12 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid md:grid-cols-3 gap-8 mb-8">
              <div>
                <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                  <Printer className="h-5 w-5 text-indigo-400" />
                  PrintEstimator
                </h3>
                <p className="text-sm text-gray-300">
                  Enterprise-grade AI-powered print order management and pricing system.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-semibold mb-3 text-indigo-300">Technology Stack</h4>
                <ul className="text-sm text-gray-300 space-y-1">
                  <li>• Node.js + TypeScript</li>
                  <li>• React 18 + Vite</li>
                  <li>• PostgreSQL + TypeORM</li>
                  <li>• n8n Workflow Automation</li>
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold mb-3 text-indigo-300">Features</h4>
                <ul className="text-sm text-gray-300 space-y-1">
                  <li>• AI Specification Extraction</li>
                  <li>• Automated Pricing Engine</li>
                  <li>• Smart Validation Rules</li>
                  <li>• Workflow Orchestration</li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-700 pt-6 text-center">
              <p className="text-sm text-gray-400">
                © 2026 AI Print Estimator • Production-Ready System • Powered by OpenAI & n8n
              </p>
              <p className="text-xs text-gray-500 mt-2">
                Built for enterprise-scale print order processing with intelligent automation
              </p>
            </div>
          </div>
        </footer>
      </div>
    </Router>
  );
}

export default App;
