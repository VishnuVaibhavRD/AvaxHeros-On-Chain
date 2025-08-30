import React, { useState, useEffect } from 'react';
import { useWallet } from './WalletContext';
import './0xGaslessDashboard.css';

const ZeroXGaslessDashboard = () => {
  const {
    smartAccountAddress,
    is0xGaslessReady,
    smartAccountBalance,
    aiAgentStatus,
    getTokenBalance,
    transferTokens,
    executeAIStrategy,
    startAIAgent,
    stopAIAgent,
    updateAIAgentConstraints,
    getAIAgentHistory
  } = useWallet();

  const [tokenBalances, setTokenBalances] = useState({});
  const [transferForm, setTransferForm] = useState({
    to: '',
    tokenSymbol: 'AVAX',
    amount: ''
  });
  const [aiAgentHistory, setAiAgentHistory] = useState([]);
  const [selectedStrategy, setSelectedStrategy] = useState('auto_quest');
  const [constraints, setConstraints] = useState({
    maxTransactionValue: '1',
    dailyTransactionLimit: '10'
  });

  // Predefined AI strategies
  const strategies = {
    auto_quest: {
      name: 'Auto Quest Completion',
      description: 'Automatically complete quests and claim rewards',
      steps: [
        {
          action: 'check_balance',
          params: { tokenSymbols: ['AVAX'] },
          stopOnFailure: false
        },
        {
          action: 'execute_contract',
          params: {
            to: '0xCf9868B0e3a3E3b0824501A0f74f813287a0571E', // DungeonQuest contract
            data: '0x', // Placeholder for actual function call
            value: '0'
          },
          stopOnFailure: true
        }
      ]
    },
    auto_marketplace: {
      name: 'Auto Marketplace Trading',
      description: 'Automatically trade heroes and loot based on market conditions',
      steps: [
        {
          action: 'check_balance',
          params: { tokenSymbols: ['AVAX'] },
          stopOnFailure: false
        },
        {
          action: 'conditional_action',
          params: {
            condition: {
              type: 'balance_greater_than',
              token: 'AVAX',
              value: 0.1
            },
            trueAction: {
              action: 'execute_contract',
              params: {
                to: '0x7F7b2Da25aBecd88A8ef7Af86Aa69b47a005b247', // Marketplace contract
                data: '0x', // Placeholder for actual function call
                value: '0'
              }
            }
          }
        }
      ]
    },
    auto_boss_raid: {
      name: 'Auto Boss Raid',
      description: 'Automatically participate in boss raids when conditions are met',
      steps: [
        {
          action: 'check_balance',
          params: { tokenSymbols: ['AVAX'] },
          stopOnFailure: false
        },
        {
          action: 'execute_contract',
          params: {
            to: '0x435A481DE4B916dE118fc6f8751E602b97A2C3a6', // BossRaid contract
            data: '0x', // Placeholder for actual function call
            value: '0'
          },
          stopOnFailure: true
        }
      ]
    }
  };

  useEffect(() => {
    if (is0xGaslessReady) {
      loadTokenBalances();
      loadAIAgentHistory();
    }
  }, [is0xGaslessReady]);

  const loadTokenBalances = async () => {
    try {
      const balances = await getTokenBalance(['AVAX', 'USDC', 'USDT']);
      setTokenBalances(balances);
    } catch (error) {
      console.error('Error loading token balances:', error);
    }
  };

  const loadAIAgentHistory = () => {
    const history = getAIAgentHistory();
    setAiAgentHistory(history);
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      const result = await transferTokens(
        transferForm.to,
        transferForm.tokenSymbol,
        transferForm.amount
      );
      console.log('Transfer result:', result);
      
      // Reset form and reload balances
      setTransferForm({ to: '', tokenSymbol: 'AVAX', amount: '' });
      await loadTokenBalances();
    } catch (error) {
      console.error('Transfer failed:', error);
    }
  };

  const handleStrategyExecution = async () => {
    try {
      const strategy = strategies[selectedStrategy];
      const result = await executeAIStrategy(strategy);
      console.log('Strategy execution result:', result);
      
      // Reload history
      loadAIAgentHistory();
    } catch (error) {
      console.error('Strategy execution failed:', error);
    }
  };

  const handleConstraintsUpdate = () => {
    const updatedConstraints = {
      maxTransactionValue: `${constraints.maxTransactionValue}000000000000000000`, // Convert to wei
      dailyTransactionLimit: constraints.dailyTransactionLimit
    };
    
    updateAIAgentConstraints(updatedConstraints);
  };

  if (!is0xGaslessReady) {
    return (
      <div className="zero-x-dashboard">
        <div className="dashboard-header">
          <h2>0xGasless Dashboard</h2>
          <p>Initializing 0xGasless services...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="zero-x-dashboard">
      <div className="dashboard-header">
        <h2>0xGasless Dashboard</h2>
        <p>Smart Account & AI Agent Management</p>
      </div>

      <div className="dashboard-grid">
        {/* Smart Account Info */}
        <div className="dashboard-card">
          <h3>Smart Account</h3>
          <div className="account-info">
            <p><strong>Address:</strong> {smartAccountAddress}</p>
            <p><strong>Balance:</strong> {smartAccountBalance} AVAX</p>
            <p><strong>Status:</strong> <span className="status-active">Active</span></p>
          </div>
        </div>

        {/* Token Balances */}
        <div className="dashboard-card">
          <h3>Token Balances</h3>
          <div className="token-balances">
            {Object.entries(tokenBalances).map(([token, balance]) => (
              <div key={token} className="token-balance">
                <span className="token-symbol">{token}:</span>
                <span className="token-amount">{balance}</span>
              </div>
            ))}
          </div>
          <button onClick={loadTokenBalances} className="refresh-btn">
            Refresh Balances
          </button>
        </div>

        {/* AI Agent Status */}
        <div className="dashboard-card">
          <h3>AI Agent Status</h3>
          <div className="agent-status">
            <p><strong>Status:</strong> 
              <span className={`status-${aiAgentStatus.isActive ? 'active' : 'inactive'}`}>
                {aiAgentStatus.isActive ? 'Active' : 'Inactive'}
              </span>
            </p>
            <p><strong>Current Strategy:</strong> {aiAgentStatus.currentStrategy}</p>
            <p><strong>Executions:</strong> {aiAgentStatus.executionCount}</p>
          </div>
          <div className="agent-controls">
            <button 
              onClick={startAIAgent} 
              className={`control-btn ${aiAgentStatus.isActive ? 'disabled' : ''}`}
              disabled={aiAgentStatus.isActive}
            >
              Start Agent
            </button>
            <button 
              onClick={stopAIAgent} 
              className={`control-btn ${!aiAgentStatus.isActive ? 'disabled' : ''}`}
              disabled={!aiAgentStatus.isActive}
            >
              Stop Agent
            </button>
          </div>
        </div>

        {/* Transfer Form */}
        <div className="dashboard-card">
          <h3>Transfer Tokens</h3>
          <form onSubmit={handleTransfer} className="transfer-form">
            <input
              type="text"
              placeholder="Recipient Address"
              value={transferForm.to}
              onChange={(e) => setTransferForm({...transferForm, to: e.target.value})}
              required
            />
            <select
              value={transferForm.tokenSymbol}
              onChange={(e) => setTransferForm({...transferForm, tokenSymbol: e.target.value})}
            >
              <option value="AVAX">AVAX</option>
              <option value="USDC">USDC</option>
              <option value="USDT">USDT</option>
            </select>
            <input
              type="number"
              placeholder="Amount"
              value={transferForm.amount}
              onChange={(e) => setTransferForm({...transferForm, amount: e.target.value})}
              step="0.000001"
              required
            />
            <button type="submit" className="transfer-btn">Transfer</button>
          </form>
        </div>

        {/* AI Strategy Execution */}
        <div className="dashboard-card">
          <h3>Execute AI Strategy</h3>
          <div className="strategy-selector">
            <select
              value={selectedStrategy}
              onChange={(e) => setSelectedStrategy(e.target.value)}
            >
              {Object.entries(strategies).map(([key, strategy]) => (
                <option key={key} value={key}>{strategy.name}</option>
              ))}
            </select>
            <p className="strategy-description">
              {strategies[selectedStrategy]?.description}
            </p>
            <button 
              onClick={handleStrategyExecution}
              className="execute-strategy-btn"
              disabled={!aiAgentStatus.isActive}
            >
              Execute Strategy
            </button>
          </div>
        </div>

        {/* AI Agent Constraints */}
        <div className="dashboard-card">
          <h3>AI Agent Constraints</h3>
          <div className="constraints-form">
            <div className="constraint-input">
              <label>Max Transaction Value (AVAX):</label>
              <input
                type="number"
                value={constraints.maxTransactionValue}
                onChange={(e) => setConstraints({...constraints, maxTransactionValue: e.target.value})}
                step="0.1"
                min="0"
              />
            </div>
            <div className="constraint-input">
              <label>Daily Transaction Limit:</label>
              <input
                type="number"
                value={constraints.dailyTransactionLimit}
                onChange={(e) => setConstraints({...constraints, dailyTransactionLimit: e.target.value})}
                min="1"
                max="100"
              />
            </div>
            <button onClick={handleConstraintsUpdate} className="update-constraints-btn">
              Update Constraints
            </button>
          </div>
        </div>
      </div>

      {/* AI Agent History */}
      <div className="dashboard-section">
        <h3>AI Agent Execution History</h3>
        <div className="execution-history">
          {aiAgentHistory.length === 0 ? (
            <p>No executions yet</p>
          ) : (
            aiAgentHistory.map((execution, index) => (
              <div key={index} className="execution-item">
                <div className="execution-header">
                  <span className="execution-strategy">{execution.strategy}</span>
                  <span className={`execution-status ${execution.success ? 'success' : 'failed'}`}>
                    {execution.success ? 'Success' : 'Failed'}
                  </span>
                  <span className="execution-time">
                    {new Date(execution.timestamp).toLocaleString()}
                  </span>
                </div>
                <div className="execution-details">
                  <pre>{JSON.stringify(execution.result, null, 2)}</pre>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ZeroXGaslessDashboard;
