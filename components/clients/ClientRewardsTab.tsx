import React, { useState, useEffect } from 'react';
import { Star, TrendingUp, TrendingDown, Gift, Clock } from 'lucide-react';
import { useAuth } from '../../src/contexts/AuthContext';

interface LoyaltyTransaction {
  transactionId: string;
  type: 'earn' | 'redeem' | 'expire' | 'bonus' | 'adjustment';
  points: number;
  balanceAfter: number;
  referenceType: string;
  billAmount: number;
  description: string;
  createdAt: string;
}

interface ClientRewardsTabProps {
  clientPhone: string;
  currentPoints?: number;
  lifetimePoints?: number;
}

const ClientRewardsTab: React.FC<ClientRewardsTabProps> = ({ clientPhone, currentPoints = 0, lifetimePoints = 0 }) => {
  const { currentUser } = useAuth();
  const businessId = currentUser?.businessId;

  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [pointValue, setPointValue] = useState(1);

  useEffect(() => {
    fetchData();
  }, [clientPhone, businessId]);

  const fetchData = async () => {
    if (!clientPhone || !businessId) return;
    setLoading(true);
    try {
      const [historyRes, balanceRes] = await Promise.all([
        fetch(`/api/loyalty/${encodeURIComponent(clientPhone)}/history?businessId=${businessId}&limit=50`),
        fetch(`/api/loyalty/${encodeURIComponent(clientPhone)}/balance?businessId=${businessId}`)
      ]);
      const historyData = await historyRes.json();
      const balanceData = await balanceRes.json();

      setTransactions(Array.isArray(historyData) ? historyData : []);
      setPointValue(balanceData.pointValue || 1);
    } catch (err) {
      console.error('Failed to fetch rewards data:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'earn': return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'redeem': return <Gift className="w-4 h-4 text-blue-500" />;
      case 'expire': return <Clock className="w-4 h-4 text-red-500" />;
      case 'bonus': return <Star className="w-4 h-4 text-amber-500" />;
      default: return <TrendingDown className="w-4 h-4 text-gray-500" />;
    }
  };

  const getTransactionColor = (type: string) => {
    switch (type) {
      case 'earn': case 'bonus': return 'text-green-600';
      case 'redeem': case 'expire': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Points Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl p-4 border border-amber-200">
          <div className="flex items-center gap-2 mb-1">
            <Star className="w-5 h-5 text-amber-500" />
            <span className="text-sm text-amber-700 font-medium">Available Points</span>
          </div>
          <div className="text-3xl font-black text-amber-600">{currentPoints}</div>
          <div className="text-xs text-amber-500 mt-1">= Rs {Math.floor(currentPoints * pointValue)}</div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-xl p-4 border border-purple-200">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="w-5 h-5 text-purple-500" />
            <span className="text-sm text-purple-700 font-medium">Lifetime Earned</span>
          </div>
          <div className="text-3xl font-black text-purple-600">{lifetimePoints}</div>
          <div className="text-xs text-purple-500 mt-1">Total points ever earned</div>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 border border-green-200">
          <div className="flex items-center gap-2 mb-1">
            <Gift className="w-5 h-5 text-green-500" />
            <span className="text-sm text-green-700 font-medium">Points Redeemed</span>
          </div>
          <div className="text-3xl font-black text-green-600">{lifetimePoints - currentPoints}</div>
          <div className="text-xs text-green-500 mt-1">= Rs {Math.floor((lifetimePoints - currentPoints) * pointValue)} saved</div>
        </div>
      </div>

      {/* Transaction History */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-3">Transaction History</h3>
        {transactions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Star className="w-12 h-12 mx-auto text-gray-300 mb-3" />
            <p className="font-medium">No reward transactions yet</p>
            <p className="text-sm mt-1">Points will appear here after visits</p>
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div key={tx.transactionId} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100 hover:bg-gray-100 transition-colors">
                <div className="p-2 bg-white rounded-lg shadow-sm">
                  {getTransactionIcon(tx.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-900 capitalize">{tx.type}</span>
                    <span className={`text-sm font-bold ${getTransactionColor(tx.type)}`}>
                      {tx.points > 0 ? '+' : ''}{tx.points} pts
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-xs text-gray-500 truncate">{tx.description}</span>
                    <span className="text-xs text-gray-400 ml-2 whitespace-nowrap">Bal: {tx.balanceAfter}</span>
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5">{formatDate(tx.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientRewardsTab;
