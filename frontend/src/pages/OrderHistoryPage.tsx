import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { orderApi } from '../services/api';
import { format } from 'date-fns';
import { Loader2, Eye, Package, TrendingUp, Clock, CheckCircle, XCircle, FileText } from 'lucide-react';

function OrderHistoryPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['orders'],
    queryFn: () => orderApi.getOrders(100, 0),
  });

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center h-96">
        <Loader2 className="h-12 w-12 animate-spin text-indigo-600 mb-4" />
        <p className="text-gray-600 font-medium">Loading your orders...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto mt-8">
        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-8 text-center">
          <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <p className="text-red-700 font-semibold text-lg">Error loading orders</p>
          <p className="text-red-600 text-sm mt-2">{(error as Error).message}</p>
        </div>
      </div>
    );
  }

  const orders = data?.data.orders || [];

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'approved':
        return { 
          bg: 'from-green-50 to-emerald-50', 
          text: 'text-green-700', 
          badge: 'bg-gradient-to-r from-green-500 to-emerald-500',
          icon: CheckCircle
        };
      case 'rejected':
        return { 
          bg: 'from-red-50 to-pink-50', 
          text: 'text-red-700', 
          badge: 'bg-gradient-to-r from-red-500 to-pink-500',
          icon: XCircle
        };
      case 'in_workflow':
        return { 
          bg: 'from-blue-50 to-indigo-50', 
          text: 'text-blue-700', 
          badge: 'bg-gradient-to-r from-blue-500 to-indigo-500',
          icon: Clock
        };
      case 'validated':
        return { 
          bg: 'from-purple-50 to-pink-50', 
          text: 'text-purple-700', 
          badge: 'bg-gradient-to-r from-purple-500 to-pink-500',
          icon: CheckCircle
        };
      default:
        return { 
          bg: 'from-gray-50 to-slate-50', 
          text: 'text-gray-700', 
          badge: 'bg-gradient-to-r from-gray-500 to-slate-500',
          icon: FileText
        };
    }
  };

  // Stats calculation
  const stats = {
    total: orders.length,
    approved: orders.filter((o: any) => o.status === 'approved').length,
    pending: orders.filter((o: any) => o.status === 'in_workflow' || o.status === 'validated').length,
    rejected: orders.filter((o: any) => o.status === 'rejected').length,
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-3xl shadow-2xl p-8 mb-8">
        <h1 className="text-4xl font-bold text-white mb-4 flex items-center gap-3">
          <Package className="h-10 w-10" />
          Your Orders
        </h1>
        <p className="text-indigo-100 text-lg">
          Track and manage all your print orders in one place
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-gradient-to-br from-white to-blue-50 rounded-2xl shadow-lg p-6 border border-blue-100 transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-600 uppercase">Total Orders</p>
              <p className="text-3xl font-bold text-indigo-600 mt-1">{stats.total}</p>
            </div>
            <div className="p-3 bg-indigo-100 rounded-xl">
              <Package className="h-8 w-8 text-indigo-600" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-green-50 rounded-2xl shadow-lg p-6 border border-green-100 transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-600 uppercase">Approved</p>
              <p className="text-3xl font-bold text-green-600 mt-1">{stats.approved}</p>
            </div>
            <div className="p-3 bg-green-100 rounded-xl">
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-yellow-50 rounded-2xl shadow-lg p-6 border border-yellow-100 transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-600 uppercase">Pending</p>
              <p className="text-3xl font-bold text-yellow-600 mt-1">{stats.pending}</p>
            </div>
            <div className="p-3 bg-yellow-100 rounded-xl">
              <Clock className="h-8 w-8 text-yellow-600" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-white to-red-50 rounded-2xl shadow-lg p-6 border border-red-100 transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-600 uppercase">Rejected</p>
              <p className="text-3xl font-bold text-red-600 mt-1">{stats.rejected}</p>
            </div>
            <div className="p-3 bg-red-100 rounded-xl">
              <XCircle className="h-8 w-8 text-red-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Orders Grid */}
      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-xl p-16 text-center border border-gray-100">
          <div className="p-6 bg-gray-100 rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
            <Package className="h-12 w-12 text-gray-400" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900 mb-2">No Orders Yet</h3>
          <p className="text-gray-600 mb-6">Start by creating your first print order</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold px-8 py-3 rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all transform hover:scale-105"
          >
            <FileText className="h-5 w-5" />
            Create New Order
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {orders.map((order: any) => {
            const statusConfig = getStatusConfig(order.status);
            const StatusIcon = statusConfig.icon;
            
            return (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="group bg-white rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden border border-gray-100 transform hover:scale-105"
              >
                {/* Card Header with Gradient */}
                <div className={`bg-gradient-to-r ${statusConfig.bg} p-6 border-b border-gray-100`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Order #{order.id.substring(0, 8)}
                    </span>
                    <div className={`${statusConfig.badge} text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5`}>
                      <StatusIcon className="h-3 w-3" />
                      {order.status.replace('_', ' ').toUpperCase()}
                    </div>
                  </div>
                  
                  {order.extractedSpec && (
                    <div className="space-y-1">
                      <p className="font-bold text-gray-900 text-lg">
                        {order.extractedSpec.productType?.replace('_', ' ')}
                      </p>
                      {order.extractedSpec.quantity && (
                        <p className="text-sm text-gray-600 font-medium">
                          Qty: {order.extractedSpec.quantity}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-6">
                  <div className="space-y-3">
                    {order.pricingBreakdown && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-600">Total Price:</span>
                        <span className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                          ${Number(order.pricingBreakdown.totalPrice).toFixed(2)}
                        </span>
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Customer:</span>
                      <span className="font-semibold text-gray-900">
                        {order.customerEmail?.split('@')[0] || 'N/A'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Created:</span>
                      <span className="font-medium text-gray-700">
                        {format(new Date(order.createdAt), 'MMM dd, yyyy')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100">
                    <div className="flex items-center justify-center gap-2 text-indigo-600 font-semibold text-sm group-hover:gap-3 transition-all">
                      <Eye className="h-4 w-4" />
                      View Details
                      <TrendingUp className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default OrderHistoryPage;
