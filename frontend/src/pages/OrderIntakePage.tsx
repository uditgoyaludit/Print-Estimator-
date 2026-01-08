import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { orderApi } from '../services/api';
import { Upload, FileText, Mail, Image as ImageIcon, Loader2, Sparkles, Zap, CheckCircle2 } from 'lucide-react';

function OrderIntakePage() {
  const navigate = useNavigate();
  const [inputType, setInputType] = useState<'text' | 'email' | 'pdf' | 'image'>('text');
  const [textContent, setTextContent] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const createEstimateMutation = useMutation({
    mutationFn: (formData: FormData) => orderApi.createEstimate(formData),
    onSuccess: (data) => {
      navigate(`/orders/${data.data.orderId}`);
    },
  });

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append('type', inputType);

    if (customerName) formData.append('customerName', customerName);
    if (customerEmail) formData.append('customerEmail', customerEmail);
    if (customerPhone) formData.append('customerPhone', customerPhone);

    if (inputType === 'text' || inputType === 'email') {
      formData.append('content', textContent);
    } else if (file) {
      formData.append('file', file);
    }

    createEstimateMutation.mutate(formData);
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-3xl shadow-2xl p-8 mb-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-white/10 backdrop-blur-sm"></div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
              <Sparkles className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-4xl font-bold text-white">Create New Order</h1>
          </div>
          <p className="text-xl text-indigo-100 max-w-2xl">
            Submit your print requirements and let our AI-powered system generate an instant quote
          </p>
          <div className="flex gap-6 mt-6">
            <div className="flex items-center gap-2 text-white">
              <CheckCircle2 className="h-5 w-5 text-green-300" />
              <span className="text-sm font-medium">AI Extraction</span>
            </div>
            <div className="flex items-center gap-2 text-white">
              <CheckCircle2 className="h-5 w-5 text-green-300" />
              <span className="text-sm font-medium">Instant Pricing</span>
            </div>
            <div className="flex items-center gap-2 text-white">
              <CheckCircle2 className="h-5 w-5 text-green-300" />
              <span className="text-sm font-medium">Smart Validation</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto">
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          {/* Input Type Selection */}
          <div className="bg-gradient-to-br from-gray-50 to-blue-50 p-8 border-b border-gray-200">
            <label className="block text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Zap className="h-5 w-5 text-indigo-600" />
              Choose Your Input Method
            </label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { type: 'text' as const, icon: FileText, label: 'Text Input', color: 'indigo' },
                { type: 'email' as const, icon: Mail, label: 'Email Body', color: 'purple' },
                { type: 'pdf' as const, icon: Upload, label: 'PDF Upload', color: 'pink' },
                { type: 'image' as const, icon: ImageIcon, label: 'Image/Artwork', color: 'blue' }
              ].map(({ type, icon: Icon, label, color }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setInputType(type)}
                  className={`group flex flex-col items-center p-6 border-2 rounded-xl transition-all duration-300 transform hover:scale-105 ${
                    inputType === type
                      ? `border-${color}-500 bg-gradient-to-br from-${color}-50 to-white shadow-lg scale-105`
                      : 'border-gray-200 hover:border-gray-300 bg-white hover:shadow-md'
                  }`}
                >
                  <div className={`p-3 rounded-xl mb-3 transition-all ${
                    inputType === type 
                      ? `bg-gradient-to-br from-${color}-500 to-${color}-600` 
                      : 'bg-gray-100 group-hover:bg-gray-200'
                  }`}>
                    <Icon className={`h-6 w-6 ${inputType === type ? 'text-white' : 'text-gray-600'}`} />
                  </div>
                  <span className={`text-sm font-semibold ${inputType === type ? `text-${color}-700` : 'text-gray-700'}`}>
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-8 space-y-6">
            {/* Customer Information */}
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl p-6 border border-indigo-100">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <div className="p-1.5 bg-indigo-600 rounded-lg">
                  <Mail className="h-4 w-4 text-white" />
                </div>
                Your Contact Information
              </h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="John Doe"
                    required
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white group-hover:border-indigo-200"
                  />
                </div>
                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="john@example.com"
                    required
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white group-hover:border-indigo-200"
                  />
                </div>
                <div className="group md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 (555) 123-4567"
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white group-hover:border-indigo-200"
                  />
                </div>
              </div>
            </div>

            {/* Text/Email Input */}
            {(inputType === 'text' || inputType === 'email') && (
              <div>
                <label className="block text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-600" />
                  Describe Your Print Order
                </label>
                <textarea
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder="Example: I need 500 business cards, glossy finish, full color, with rounded corners. Standard 3.5x2 inch size. Need them in 2 weeks."
                  rows={8}
                  required
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none bg-white hover:border-indigo-200"
                />
                <p className="mt-2 text-sm text-gray-500 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-500" />
                  Our AI will automatically extract specifications and generate pricing
                </p>
              </div>
            )}

            {/* File Upload */}
            {(inputType === 'pdf' || inputType === 'image') && (
              <div>
                <label className="block text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <Upload className="h-5 w-5 text-indigo-600" />
                  Upload Your File
                </label>
                <div
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  className={`relative border-3 border-dashed rounded-2xl p-12 text-center transition-all duration-300 ${
                    dragActive
                      ? 'border-indigo-500 bg-indigo-50 scale-105'
                      : file
                      ? 'border-green-400 bg-green-50'
                      : 'border-gray-300 bg-gray-50 hover:border-indigo-400 hover:bg-indigo-50'
                  }`}
                >
                  <input
                    type="file"
                    id="file-upload"
                    onChange={handleFileChange}
                    accept={inputType === 'pdf' ? '.pdf' : 'image/*'}
                    className="hidden"
                    required={!file}
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer flex flex-col items-center"
                  >
                    {file ? (
                      <>
                        <div className="p-4 bg-green-100 rounded-full mb-4">
                          <CheckCircle2 className="h-12 w-12 text-green-600" />
                        </div>
                        <p className="text-lg font-semibold text-green-700 mb-2">
                          {file.name}
                        </p>
                        <p className="text-sm text-gray-600">
                          ({(file.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setFile(null);
                          }}
                          className="mt-4 text-sm text-red-600 hover:text-red-700 font-medium"
                        >
                          Remove file
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="p-4 bg-indigo-100 rounded-full mb-4">
                          <Upload className="h-12 w-12 text-indigo-600" />
                        </div>
                        <p className="text-lg font-semibold text-gray-700 mb-2">
                          Drop your file here or click to browse
                        </p>
                        <p className="text-sm text-gray-500">
                          {inputType === 'pdf' ? 'PDF files only' : 'JPG, PNG, or GIF'}
                        </p>
                      </>
                    )}
                  </label>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={createEstimateMutation.isPending}
              className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white font-bold py-4 px-8 rounded-xl hover:from-indigo-700 hover:via-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-[1.02] hover:shadow-xl flex items-center justify-center gap-3 text-lg"
            >
              {createEstimateMutation.isPending ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin" />
                  Processing Your Order...
                </>
              ) : (
                <>
                  <Sparkles className="h-6 w-6" />
                  Get Instant Quote
                  <Sparkles className="h-6 w-6" />
                </>
              )}
            </button>

            {createEstimateMutation.isError && (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4">
                <p className="text-red-700 font-medium">
                  Error: {(createEstimateMutation.error as Error).message}
                </p>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default OrderIntakePage;
