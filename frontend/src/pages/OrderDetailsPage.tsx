import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { orderApi } from '../services/api';
import { format } from 'date-fns';
import {
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  DollarSign,
} from 'lucide-react';

function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading, error } = useQuery({
    queryKey: ['order', id],
    queryFn: () => orderApi.getOrder(id!),
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-700">Error loading order: {(error as Error).message}</p>
        </div>
      </div>
    );
  }

  const order = data?.data.order;
  const timeline = data?.data.timeline || [];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'rejected':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'in_workflow':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'validated':
        return 'text-purple-600 bg-purple-50 border-purple-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return <CheckCircle className="h-5 w-5" />;
      case 'rejected':
        return <XCircle className="h-5 w-5" />;
      case 'in_workflow':
        return <Clock className="h-5 w-5" />;
      default:
        return <Clock className="h-5 w-5" />;
    }
  };

  return (
    <div className="px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold text-gray-900 mb-8">Order Details</h2>

        {/* Order Status */}
        <div className="bg-white shadow rounded-lg p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold">Order #{order.id.substring(0, 8)}</h3>
            <div
              className={`flex items-center gap-2 px-4 py-2 rounded-full border ${getStatusColor(
                order.status
              )}`}
            >
              {getStatusIcon(order.status)}
              <span className="font-medium capitalize">{order.status.replace('_', ' ')}</span>
            </div>
          </div>
          <p className="text-sm text-gray-600 mb-6">
            Created: {format(new Date(order.createdAt), 'PPpp')}
          </p>

          {/* Orders can only be approved/rejected by CSR in the CSR Dashboard */}
          {(order.status === 'validated' || order.status === 'in_workflow') && (
            <div className="border-t pt-6">
              <p className="text-sm text-gray-600 italic">
                ℹ️ Your order is under review. Our team will contact you shortly with updates.
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Extracted Specifications */}
          {order.extractedSpec && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Extracted Specifications</h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-sm font-medium text-gray-500">Product Type</dt>
                  <dd className="text-sm text-gray-900">{order.extractedSpec.productType}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Quantity</dt>
                  <dd className="text-sm text-gray-900">
                    {order.extractedSpec.quantity || 'N/A'}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Size</dt>
                  <dd className="text-sm text-gray-900">{order.extractedSpec.size}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Paper Type</dt>
                  <dd className="text-sm text-gray-900">{order.extractedSpec.paperType}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Color Mode</dt>
                  <dd className="text-sm text-gray-900 capitalize">
                    {order.extractedSpec.colorMode.replace('_', ' ')}
                  </dd>
                </div>
                {order.extractedSpec.finishing?.length > 0 && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Finishing</dt>
                    <dd className="text-sm text-gray-900">
                      {order.extractedSpec.finishing.join(', ')}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Pricing Breakdown */}
          {order.pricingBreakdown && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Pricing Breakdown
              </h3>
              <dl className="space-y-3">
                <div className="flex justify-between">
                  <dt className="text-sm font-medium text-gray-500">Print Method</dt>
                  <dd className="text-sm text-gray-900 capitalize">
                    {order.pricingBreakdown.printMethod}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm font-medium text-gray-500">Material Cost</dt>
                  <dd className="text-sm text-gray-900">
                    ${Number(order.pricingBreakdown.materialCost).toFixed(2)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm font-medium text-gray-500">Setup Cost</dt>
                  <dd className="text-sm text-gray-900">
                    ${Number(order.pricingBreakdown.setupCost).toFixed(2)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm font-medium text-gray-500">Finishing Cost</dt>
                  <dd className="text-sm text-gray-900">
                    ${Number(order.pricingBreakdown.finishingCost).toFixed(2)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm font-medium text-gray-500">Margin</dt>
                  <dd className="text-sm text-gray-900">
                    ${Number(order.pricingBreakdown.margin).toFixed(2)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm font-medium text-gray-500">Rush Multiplier</dt>
                  <dd className="text-sm text-gray-900">
                    {order.pricingBreakdown.rushMultiplier}x
                  </dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-gray-200">
                  <dt className="text-base font-bold text-gray-900">Total Price</dt>
                  <dd className="text-base font-bold text-green-600">
                    ${Number(order.pricingBreakdown.totalPrice).toFixed(2)}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* Validation Result */}
          {order.validationResult && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Validation Result</h3>
              <div
                className={`flex items-center gap-2 px-4 py-2 rounded-md mb-4 ${getStatusColor(
                  order.validationResult.status
                )}`}
              >
                {order.validationResult.status === 'auto_approve' ? (
                  <CheckCircle className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
                <span className="font-medium capitalize">
                  {order.validationResult.status.replace('_', ' ')}
                </span>
              </div>
              {order.validationResult.issues?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">Issues:</p>
                  {order.validationResult.issues.map((issue: any, index: number) => (
                    <div
                      key={index}
                      className="text-sm p-3 bg-yellow-50 border border-yellow-200 rounded-md"
                    >
                      <p className="font-medium text-yellow-800">{issue.message}</p>
                      {issue.suggestedAction && (
                        <p className="text-xs text-yellow-700 mt-1">
                          → {issue.suggestedAction}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Workflow State */}
          {order.workflowState && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Workflow Status</h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-sm font-medium text-gray-500">Workflow Type</dt>
                  <dd className="text-sm text-gray-900 capitalize">
                    {order.workflowState.workflowType.replace(/-/g, ' ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Current Step</dt>
                  <dd className="text-sm text-gray-900 capitalize">
                    {order.workflowState.currentStep}
                  </dd>
                </div>
                {order.workflowState.n8nExecutionId && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Execution ID</dt>
                    <dd className="text-xs text-gray-600 font-mono">
                      {order.workflowState.n8nExecutionId}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>

        {/* Timeline */}
        {timeline.length > 0 && (
          <div className="bg-white shadow rounded-lg p-6 mt-6">
            <h3 className="text-lg font-semibold mb-4">Order Timeline</h3>
            <div className="space-y-4">
              {timeline.map((event: any) => (
                <div key={event.id} className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                      <div className="h-3 w-3 rounded-full bg-blue-600"></div>
                    </div>
                  </div>
                  <div className="flex-grow pb-4 border-b border-gray-200 last:border-0">
                    <p className="text-sm font-medium text-gray-900 capitalize">
                      {event.eventType.replace(/_/g, ' ')}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {format(new Date(event.timestamp), 'PPpp')} • {event.actor}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default OrderDetailsPage;

