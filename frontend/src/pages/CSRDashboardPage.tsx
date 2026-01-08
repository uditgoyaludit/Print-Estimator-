import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { orderApi, Order } from '../services/api';
import { AlertTriangle, CheckCircle, XCircle, Clock, ArrowRight } from 'lucide-react';

const CSRDashboardPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [csrNotes, setCsrNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  // Fetch all orders
  const { data: ordersData, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => orderApi.getOrders(),
    refetchInterval: 5000, // Auto-refresh every 5 seconds
  });

  // Filter orders that need CSR review
  const ordersNeedingReview = ordersData?.data?.orders?.filter((order: Order) => {
    // Orders with validation status "needs_review" or orders in "validated" state with issues
    return (
      order.status === 'validated' &&
      order.validationResult?.status === 'needs_review' &&
      order.validationResult?.issues &&
      order.validationResult.issues.length > 0
    );
  }) || [];

  const approveMutation = useMutation({
    mutationFn: ({ orderId, notes }: { orderId: string; notes: string }) =>
      orderApi.approveOrder(orderId, 'csr', notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setSelectedOrderId(null);
      setCsrNotes('');
      alert('Order approved successfully!');
    },
    onError: (error: any) => {
      alert(`Failed to approve order: ${error.message}`);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) =>
      orderApi.rejectOrder(orderId, reason, 'csr'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setSelectedOrderId(null);
      setRejectionReason('');
      alert('Order rejected successfully!');
    },
    onError: (error: any) => {
      alert(`Failed to reject order: ${error.message}`);
    },
  });

  const handleApprove = (orderId: string) => {
    if (!csrNotes.trim()) {
      alert('Please add notes for approval');
      return;
    }
    if (window.confirm('Are you sure you want to approve this order?')) {
      approveMutation.mutate({ orderId, notes: csrNotes });
    }
  };

  const handleReject = (orderId: string) => {
    if (!rejectionReason.trim()) {
      alert('Please provide a reason for rejection');
      return;
    }
    if (window.confirm('Are you sure you want to reject this order?')) {
      rejectMutation.mutate({ orderId, reason: rejectionReason });
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-gray-600">Loading CSR Dashboard...</div>
      </div>
    );
  }

  const selectedOrder = ordersNeedingReview.find((o: Order) => o.id === selectedOrderId);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">CSR Dashboard</h1>
              <p className="text-gray-600 mt-1">Review and manage orders requiring attention</p>
            </div>
            <Link
              to="/"
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition"
            >
              Back to Home
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Pending Review</p>
                <p className="text-3xl font-bold text-orange-600">{ordersNeedingReview.length}</p>
              </div>
              <AlertTriangle className="h-12 w-12 text-orange-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Orders</p>
                <p className="text-3xl font-bold text-blue-600">{ordersData?.data?.orders?.length || 0}</p>
              </div>
              <Clock className="h-12 w-12 text-blue-600 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Quick Action</p>
                <p className="text-sm font-medium text-gray-900">Review Next Order</p>
              </div>
              <ArrowRight className="h-12 w-12 text-green-600 opacity-20" />
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Orders List */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Orders Needing Review</h2>

            {ordersNeedingReview.length === 0 ? (
              <div className="text-center py-12">
                <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
                <p className="text-gray-600 text-lg font-medium">All caught up!</p>
                <p className="text-gray-500 text-sm">No orders requiring review at the moment.</p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[600px] overflow-y-auto">
                {ordersNeedingReview.map((order: Order) => (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrderId(order.id)}
                    className={`border rounded-lg p-4 cursor-pointer transition ${
                      selectedOrderId === order.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">Order #{order.id.slice(0, 8)}</p>
                        <p className="text-sm text-gray-600">
                          {order.customerName} - {order.customerEmail}
                        </p>
                      </div>
                      <span className="px-2 py-1 text-xs font-medium rounded-full bg-orange-100 text-orange-800">
                        Needs Review
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-sm text-gray-700">
                        <span className="font-medium">Product:</span>{' '}
                        {order.extractedSpec?.productType || 'N/A'}
                      </p>
                      <p className="text-sm text-gray-700">
                        <span className="font-medium">Quantity:</span>{' '}
                        {order.extractedSpec?.quantity || 'N/A'}
                      </p>
                      <p className="text-sm text-gray-700">
                        <span className="font-medium">Price:</span> $
                        {order.pricingBreakdown?.totalPrice
                          ? Number(order.pricingBreakdown.totalPrice).toFixed(2)
                          : 'N/A'}
                      </p>
                    </div>

                    {order.validationResult?.issues && order.validationResult.issues.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <p className="text-xs font-medium text-red-600 mb-1">
                          {order.validationResult.issues.length} Issue(s):
                        </p>
                        {order.validationResult.issues.map((issue: any, idx: number) => (
                          <p key={idx} className="text-xs text-red-600">
                            • {issue.message}
                          </p>
                        ))}
                      </div>
                    )}

                    <p className="text-xs text-gray-500 mt-2">
                      Created: {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Order Details & Actions */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            {!selectedOrder ? (
              <div className="text-center py-12">
                <AlertTriangle className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">Select an order to review</p>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-gray-900">Order Details</h2>
                  <Link
                    to={`/orders/${selectedOrder.id}`}
                    className="text-sm text-blue-600 hover:text-blue-700"
                  >
                    View Full Details →
                  </Link>
                </div>

                {/* Customer Info */}
                <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <h3 className="font-semibold text-gray-900 mb-2">Customer Information</h3>
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">Name:</span> {selectedOrder.customerName || 'N/A'}
                  </p>
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">Email:</span> {selectedOrder.customerEmail || 'N/A'}
                  </p>
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">Phone:</span> {selectedOrder.customerPhone || 'N/A'}
                  </p>
                </div>

                {/* Validation Issues */}
                {selectedOrder.validationResult?.issues && (
                  <div className="mb-6 p-4 bg-red-50 rounded-lg border border-red-200">
                    <h3 className="font-semibold text-red-900 mb-2 flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      Validation Issues
                    </h3>
                    {selectedOrder.validationResult.issues.map((issue: any, idx: number) => (
                      <div key={idx} className="mb-2 last:mb-0">
                        <p className="text-sm font-medium text-red-800">{issue.message}</p>
                        <p className="text-xs text-red-600">
                          Field: {issue.field} | Severity: {issue.severity}
                        </p>
                        {issue.suggestedAction && (
                          <p className="text-xs text-red-700 mt-1">
                            💡 {issue.suggestedAction}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Order Specs */}
                <div className="mb-6 p-4 bg-blue-50 rounded-lg">
                  <h3 className="font-semibold text-gray-900 mb-2">Order Specifications</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <p className="text-gray-700">
                      <span className="font-medium">Product:</span>{' '}
                      {selectedOrder.extractedSpec?.productType}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-medium">Quantity:</span>{' '}
                      {selectedOrder.extractedSpec?.quantity}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-medium">Size:</span> {selectedOrder.extractedSpec?.size}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-medium">Paper:</span>{' '}
                      {selectedOrder.extractedSpec?.paperType}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-medium">Color:</span>{' '}
                      {selectedOrder.extractedSpec?.colorMode}
                    </p>
                    <p className="text-gray-700">
                      <span className="font-medium">Price:</span> $
                      {Number(selectedOrder.pricingBreakdown?.totalPrice).toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* CSR Notes Input */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    CSR Notes (Required for Approval)
                  </label>
                  <textarea
                    value={csrNotes}
                    onChange={(e) => setCsrNotes(e.target.value)}
                    placeholder="Add notes about this review, any customer contact made, or changes agreed upon..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                  />
                </div>

                {/* Rejection Reason Input */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Rejection Reason (Required for Rejection)
                  </label>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Explain why this order cannot be processed..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500"
                    rows={3}
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex gap-4">
                  <button
                    onClick={() => handleApprove(selectedOrder.id)}
                    disabled={approveMutation.isPending || !csrNotes.trim()}
                    className="flex-1 px-6 py-3 bg-green-600 text-white font-medium rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition"
                  >
                    <CheckCircle className="h-5 w-5" />
                    Approve Order
                  </button>

                  <button
                    onClick={() => handleReject(selectedOrder.id)}
                    disabled={rejectMutation.isPending || !rejectionReason.trim()}
                    className="flex-1 px-6 py-3 bg-red-600 text-white font-medium rounded-md hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition"
                  >
                    <XCircle className="h-5 w-5" />
                    Reject Order
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CSRDashboardPage;

