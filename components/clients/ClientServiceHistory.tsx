import React, { useState } from 'react';
import {
  Calendar, DollarSign, User, Scissors, Clock, ChevronDown, ChevronUp,
  Receipt, Gift, Store
} from 'lucide-react';
import { ClientVisitHistory } from '../../types';

interface ClientServiceHistoryProps {
  history: ClientVisitHistory[];
  clientPhone: string;
}

const ClientServiceHistory: React.FC<ClientServiceHistoryProps> = ({
  history,
  clientPhone
}) => {
  const [expandedVisits, setExpandedVisits] = useState<Set<string>>(new Set());

  const toggleVisit = (visitId: string) => {
    setExpandedVisits(prev => {
      const newSet = new Set(prev);
      if (newSet.has(visitId)) {
        newSet.delete(visitId);
      } else {
        newSet.add(visitId);
      }
      return newSet;
    });
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  if (history.length === 0) {
    return (
      <div className="text-center py-12">
        <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">No Visit History</h3>
        <p className="text-gray-500">This client hasn't had any recorded visits yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-indigo-50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-indigo-700">{history.length}</div>
          <div className="text-sm text-indigo-600">Total Visits</div>
        </div>
        <div className="bg-green-50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-green-700">
            {formatCurrency(history.reduce((sum, v) => sum + v.totalSpent, 0))}
          </div>
          <div className="text-sm text-green-600">Total Revenue</div>
        </div>
        <div className="bg-purple-50 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-purple-700">
            {formatCurrency(history.reduce((sum, v) => sum + v.tipAmount, 0))}
          </div>
          <div className="text-sm text-purple-600">Total Tips</div>
        </div>
      </div>

      {/* Visit List */}
      <div className="space-y-3">
        {history.map((visit, index) => {
          const isExpanded = expandedVisits.has(visit.visitId);
          const isFirst = visit.isFirstVisit || index === history.length - 1;

          return (
            <div
              key={visit.visitId}
              className="border border-gray-200 rounded-lg overflow-hidden hover:border-gray-300 transition-colors"
            >
              {/* Visit Header */}
              <div
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
                onClick={() => toggleVisit(visit.visitId)}
              >
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                      <Scissors className="w-5 h-5 text-indigo-600" />
                    </div>
                    {isFirst && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-yellow-400 rounded-full flex items-center justify-center">
                        <Gift className="w-3 h-3 text-yellow-900" />
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">
                        Visit #{visit.visitNumber}
                      </span>
                      {isFirst && (
                        <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full">
                          First Visit
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-500 mt-0.5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(visit.visitDate)}
                      </span>
                      {visit.staffName && (
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5" />
                          {visit.staffName}
                        </span>
                      )}
                      {visit.storeName && (
                        <span className="flex items-center gap-1">
                          <Store className="w-3.5 h-3.5" />
                          {visit.storeName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-semibold text-gray-900">
                      {formatCurrency(visit.totalSpent)}
                    </div>
                    {visit.tipAmount > 0 && (
                      <div className="text-sm text-green-600">
                        +{formatCurrency(visit.tipAmount)} tip
                      </div>
                    )}
                  </div>
                  <div className="text-gray-400">
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5" />
                    ) : (
                      <ChevronDown className="w-5 h-5" />
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Details */}
              {isExpanded && (
                <div className="border-t border-gray-100 p-4 bg-gray-50">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">Services</h4>
                  <div className="space-y-2">
                    {visit.servicesList.map((service, sIdx) => (
                      <div
                        key={sIdx}
                        className="flex items-center justify-between bg-white rounded-lg px-4 py-2 border border-gray-100"
                      >
                        <div className="flex items-center gap-2">
                          <Scissors className="w-4 h-4 text-gray-400" />
                          <span className="text-gray-800">{service.name}</span>
                        </div>
                        <span className="font-medium text-gray-900">
                          {formatCurrency(service.price)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Visit Stats */}
                  <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200 text-sm text-gray-500">
                    <span className="flex items-center gap-1.5">
                      <Receipt className="w-4 h-4" />
                      {visit.servicesCount} service{visit.servicesCount !== 1 ? 's' : ''}
                    </span>
                    {visit.daysSinceLastVisit && visit.daysSinceLastVisit > 0 && (
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4" />
                        {visit.daysSinceLastVisit} days since previous visit
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ClientServiceHistory;
