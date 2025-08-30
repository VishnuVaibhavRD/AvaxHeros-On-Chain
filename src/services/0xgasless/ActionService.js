import { 
  GetBalanceAction, 
  GetTokenDetailsAction, 
  SmartTransferAction, 
  SmartSwapAction,
  CheckTransactionAction,
  GetAddressAction
} from '@0xgasless/agentkit';
import { smartAccountManager } from './SmartAccountManager';
import { ZEROXGASLESS_CONFIG } from '../../config/0xgasless';

class ActionService {
  constructor() {
    this.actions = {};
    this.isInitialized = false;
  }

  /**
   * Initialize the action service
   */
  async initialize() {
    try {
      if (!smartAccountManager.isReady()) {
        throw new Error('Smart Account Manager not ready');
      }

      const smartAccount = smartAccountManager.getSmartAccount();

      // Initialize all available actions
      this.actions = {
        getBalance: new GetBalanceAction(smartAccount),
        getTokenDetails: new GetTokenDetailsAction(smartAccount),
        smartTransfer: new SmartTransferAction(smartAccount),
        smartSwap: new SmartSwapAction(smartAccount),
        checkTransaction: new CheckTransactionAction(smartAccount),
        getAddress: new GetAddressAction(smartAccount),
      };

      this.isInitialized = true;
      console.log('Action Service initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Action Service:', error);
      throw error;
    }
  }

  /**
   * Get user's smart account address
   */
  async getAddress() {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const result = await this.actions.getAddress.run({});
      return result;
    } catch (error) {
      console.error('Error getting address:', error);
      throw error;
    }
  }

  /**
   * Get balance for specified tokens
   * @param {Array} tokenSymbols - Array of token symbols to check
   */
  async getBalance(tokenSymbols = []) {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const result = await this.actions.getBalance.run({ tokenSymbols });
      return result;
    } catch (error) {
      console.error('Error getting balance:', error);
      throw error;
    }
  }

  /**
   * Get token details
   * @param {string} tokenAddress - Token contract address
   */
  async getTokenDetails(tokenAddress) {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const result = await this.actions.getTokenDetails.run({ tokenAddress });
      return result;
    } catch (error) {
      console.error('Error getting token details:', error);
      throw error;
    }
  }

  /**
   * Transfer tokens
   * @param {string} to - Recipient address
   * @param {string} tokenSymbol - Token symbol to transfer
   * @param {string} amount - Amount to transfer
   */
  async transfer(to, tokenSymbol, amount) {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const result = await this.actions.smartTransfer.run({
        to,
        tokenSymbol,
        amount
      });

      return result;
    } catch (error) {
      console.error('Error transferring tokens:', error);
      throw error;
    }
  }

  /**
   * Swap tokens
   * @param {string} fromToken - Token to swap from
   * @param {string} toToken - Token to swap to
   * @param {string} amount - Amount to swap
   * @param {string} slippagePercentage - Slippage tolerance
   */
  async swap(fromToken, toToken, amount, slippagePercentage = "1") {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const result = await this.actions.smartSwap.run({
        fromToken,
        toToken,
        amount,
        slippagePercentage
      });

      return result;
    } catch (error) {
      console.error('Error swapping tokens:', error);
      throw error;
    }
  }

  /**
   * Check transaction status
   * @param {string} userOpHash - User operation hash
   * @param {Object} options - Additional options
   */
  async checkTransaction(userOpHash, options = {}) {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const defaultOptions = {
        confirmations: 1,
        maxDuration: 30000,
        interval: 5000
      };

      const finalOptions = { ...defaultOptions, ...options };

      const result = await this.actions.checkTransaction.run({
        userOpHash,
        ...finalOptions
      });

      return result;
    } catch (error) {
      console.error('Error checking transaction:', error);
      throw error;
    }
  }

  /**
   * Execute a custom transaction
   * @param {string} to - Contract address
   * @param {string} data - Encoded function data
   * @param {string} value - ETH value (optional)
   */
  async executeTransaction(to, data, value = "0") {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const smartAccount = smartAccountManager.getSmartAccount();
      
      const transaction = {
        to,
        data,
        value,
        ...ZEROXGASLESS_CONFIG.smartAccount
      };

      const result = await smartAccount.sendTransaction(transaction);
      return result;
    } catch (error) {
      console.error('Error executing transaction:', error);
      throw error;
    }
  }

  /**
   * Batch multiple transactions
   * @param {Array} transactions - Array of transaction objects
   */
  async batchTransactions(transactions) {
    try {
      if (!this.isInitialized) {
        throw new Error('Action Service not initialized');
      }

      const smartAccount = smartAccountManager.getSmartAccount();
      
      // Execute transactions in sequence
      const results = [];
      for (const tx of transactions) {
        const result = await this.executeTransaction(tx.to, tx.data, tx.value);
        results.push(result);
      }

      return results;
    } catch (error) {
      console.error('Error executing batch transactions:', error);
      throw error;
    }
  }

  /**
   * Get all available actions
   */
  getAvailableActions() {
    return Object.keys(this.actions);
  }

  /**
   * Check if action service is ready
   */
  isReady() {
    return this.isInitialized;
  }

  /**
   * Get action instance by name
   * @param {string} actionName - Name of the action
   */
  getAction(actionName) {
    if (!this.isInitialized) {
      throw new Error('Action Service not initialized');
    }

    if (!this.actions[actionName]) {
      throw new Error(`Action '${actionName}' not found`);
    }

    return this.actions[actionName];
  }
}

// Export singleton instance
export const actionService = new ActionService();
export default ActionService;
