import { createContext, useContext, useState, useEffect } from "react";
import { ethers } from "ethers";
import { smartAccountManager } from "../services/0xgasless/SmartAccountManager";
import { actionService } from "../services/0xgasless/ActionService";
import { aiAgentService } from "../services/0xgasless/AIAgentService";
import { ZEROXGASLESS_CONFIG } from "../config/0xgasless";

export const WalletContext = createContext();

export function WalletProvider({ children }) {
  const [walletAddress, setWalletAddress] = useState(null);
  const [smartAccountAddress, setSmartAccountAddress] = useState(null);
  const [heroes, setHeroes] = useState(null);
  const [resetTimes, setResetTimes] = useState({});
  const [loot, setLoot] = useState(null);
  const [questHistory, setQuestHistory] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);
  
  // 0xGasless specific state
  const [is0xGaslessReady, setIs0xGaslessReady] = useState(false);
  const [smartAccountBalance, setSmartAccountBalance] = useState("0");
  const [aiAgentStatus, setAiAgentStatus] = useState({
    isActive: false,
    currentStrategy: 'None',
    executionCount: 0
  });

  // Initialize 0xGasless services
  useEffect(() => {
    if (walletAddress && !is0xGaslessReady) {
      initialize0xGasless();
    }
  }, [walletAddress, is0xGaslessReady]);

  // Initialize 0xGasless services
  const initialize0xGasless = async () => {
    try {
      console.log('Initializing 0xGasless services...');
      
      // Initialize smart account manager
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      
      await smartAccountManager.initialize(provider, signer);
      
      // Get smart account address
      const smartAddress = smartAccountManager.getSmartAccountAddress();
      setSmartAccountAddress(smartAddress);
      
      // Initialize action service
      await actionService.initialize();
      
      // Initialize AI agent service
      await aiAgentService.initialize();
      
      // Update balance
      await updateSmartAccountBalance();
      
      setIs0xGaslessReady(true);
      console.log('0xGasless services initialized successfully');
      
    } catch (error) {
      console.error('Failed to initialize 0xGasless services:', error);
      setIs0xGaslessReady(false);
    }
  };

  // Update smart account balance
  const updateSmartAccountBalance = async () => {
    try {
      if (smartAccountManager.isReady()) {
        const balance = await smartAccountManager.getBalance();
        setSmartAccountBalance(balance);
      }
    } catch (error) {
      console.error('Error updating smart account balance:', error);
    }
  };

  // Get token balance using 0xGasless
  const getTokenBalance = async (tokenSymbols = []) => {
    try {
      if (!actionService.isReady()) {
        throw new Error('Action service not ready');
      }
      
      const balance = await actionService.getBalance(tokenSymbols);
      return balance;
    } catch (error) {
      console.error('Error getting token balance:', error);
      throw error;
    }
  };

  // Transfer tokens using 0xGasless
  const transferTokens = async (to, tokenSymbol, amount) => {
    try {
      if (!actionService.isReady()) {
        throw new Error('Action service not ready');
      }
      
      const result = await actionService.transfer(to, tokenSymbol, amount);
      
      // Update balance after transfer
      await updateSmartAccountBalance();
      
      return result;
    } catch (error) {
      console.error('Error transferring tokens:', error);
      throw error;
    }
  };

  // Execute smart contract transaction using 0xGasless
  const executeContractTransaction = async (to, data, value = "0") => {
    try {
      if (!actionService.isReady()) {
        throw new Error('Action service not ready');
      }
      
      const result = await actionService.executeTransaction(to, data, value);
      return result;
    } catch (error) {
      console.error('Error executing contract transaction:', error);
      throw error;
    }
  };

  // Start AI agent
  const startAIAgent = () => {
    try {
      aiAgentService.start();
      setAiAgentStatus(aiAgentService.getStatus());
    } catch (error) {
      console.error('Error starting AI agent:', error);
    }
  };

  // Stop AI agent
  const stopAIAgent = () => {
    try {
      aiAgentService.stop();
      setAiAgentStatus(aiAgentService.getStatus());
    } catch (error) {
      console.error('Error stopping AI agent:', error);
    }
  };

  // Execute AI strategy
  const executeAIStrategy = async (strategy) => {
    try {
      if (!aiAgentService.isActive) {
        throw new Error('AI agent is not active');
      }
      
      const result = await aiAgentService.executeStrategy(strategy);
      
      // Update status after execution
      setAiAgentStatus(aiAgentService.getStatus());
      
      return result;
    } catch (error) {
      console.error('Error executing AI strategy:', error);
      throw error;
    }
  };

  // Get AI agent status
  const getAIAgentStatus = () => {
    return aiAgentService.getStatus();
  };

  // Get AI agent execution history
  const getAIAgentHistory = () => {
    return aiAgentService.getExecutionHistory();
  };

  // Update AI agent constraints
  const updateAIAgentConstraints = (constraints) => {
    try {
      aiAgentService.setConstraints(constraints);
      console.log('AI agent constraints updated');
    } catch (error) {
      console.error('Error updating AI agent constraints:', error);
    }
  };

  // Check transaction status using 0xGasless
  const checkTransactionStatus = async (userOpHash, options = {}) => {
    try {
      if (!actionService.isReady()) {
        throw new Error('Action service not ready');
      }
      
      const result = await actionService.checkTransaction(userOpHash, options);
      return result;
    } catch (error) {
      console.error('Error checking transaction status:', error);
      throw error;
    }
  };

  // Batch transactions using 0xGasless
  const batchTransactions = async (transactions) => {
    try {
      if (!actionService.isReady()) {
        throw new Error('Action service not ready');
      }
      
      const results = await actionService.batchTransactions(transactions);
      return results;
    } catch (error) {
      console.error('Error executing batch transactions:', error);
      throw error;
    }
  };

  return (
    <WalletContext.Provider value={{
      // Existing wallet state
      walletAddress, setWalletAddress,
      heroes, setHeroes,
      resetTimes, setResetTimes,
      loot, setLoot,
      questHistory, setQuestHistory,
      refreshToken, setRefreshToken,
      
      // 0xGasless specific state and functions
      smartAccountAddress,
      is0xGaslessReady,
      smartAccountBalance,
      aiAgentStatus,
      
      // 0xGasless functions
      getTokenBalance,
      transferTokens,
      executeContractTransaction,
      checkTransactionStatus,
      batchTransactions,
      
      // AI Agent functions
      startAIAgent,
      stopAIAgent,
      executeAIStrategy,
      getAIAgentStatus,
      getAIAgentHistory,
      updateAIAgentConstraints,
      
      // Utility functions
      updateSmartAccountBalance,
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
