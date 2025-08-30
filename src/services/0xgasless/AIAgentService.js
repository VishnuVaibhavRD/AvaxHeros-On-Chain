import { actionService } from './ActionService';
import { smartAccountManager } from './SmartAccountManager';
import { ZEROXGASLESS_CONFIG } from '../../config/0xgasless';

class AIAgentService {
  constructor() {
    this.isActive = false;
    this.currentStrategy = null;
    this.executionHistory = [];
    this.constraints = ZEROXGASLESS_CONFIG.aiAgent.constraints;
  }

  /**
   * Initialize the AI agent service
   */
  async initialize() {
    try {
      if (!actionService.isReady()) {
        throw new Error('Action Service not ready');
      }

      console.log('AI Agent Service initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize AI Agent Service:', error);
      throw error;
    }
  }

  /**
   * Start the AI agent
   */
  start() {
    if (!this.isActive) {
      this.isActive = true;
      console.log('AI Agent started');
      this.monitorAndExecute();
    }
  }

  /**
   * Stop the AI agent
   */
  stop() {
    this.isActive = false;
    console.log('AI Agent stopped');
  }

  /**
   * Set execution constraints
   * @param {Object} constraints - New constraints
   */
  setConstraints(constraints) {
    this.constraints = { ...this.constraints, ...constraints };
    console.log('AI Agent constraints updated:', this.constraints);
  }

  /**
   * Execute a game strategy
   * @param {Object} strategy - Strategy object
   */
  async executeStrategy(strategy) {
    try {
      if (!this.isActive) {
        throw new Error('AI Agent is not active');
      }

      this.currentStrategy = strategy;
      console.log('Executing strategy:', strategy.name);

      const result = await this.executeStrategySteps(strategy.steps);
      
      this.executionHistory.push({
        strategy: strategy.name,
        timestamp: Date.now(),
        result,
        success: !result.error
      });

      return result;
    } catch (error) {
      console.error('Error executing strategy:', error);
      return { error: error.message };
    }
  }

  /**
   * Execute strategy steps
   * @param {Array} steps - Array of strategy steps
   */
  async executeStrategySteps(steps) {
    const results = [];

    for (const step of steps) {
      try {
        console.log(`Executing step: ${step.action}`);
        
        const result = await this.executeStep(step);
        results.push({ step: step.action, result, success: true });
        
        // Check if step failed and strategy should stop
        if (step.stopOnFailure && result.error) {
          console.log(`Step failed, stopping strategy: ${step.action}`);
          break;
        }

        // Wait between steps if specified
        if (step.delay) {
          await this.delay(step.delay);
        }

      } catch (error) {
        console.error(`Step failed: ${step.action}`, error);
        results.push({ step: step.action, error: error.message, success: false });
        
        if (step.stopOnFailure) {
          break;
        }
      }
    }

    return results;
  }

  /**
   * Execute a single step
   * @param {Object} step - Step object
   */
  async executeStep(step) {
    switch (step.action) {
      case 'check_balance':
        return await this.checkBalance(step.params);
      
      case 'transfer':
        return await this.transfer(step.params);
      
      case 'swap':
        return await this.swap(step.params);
      
      case 'execute_contract':
        return await this.executeContract(step.params);
      
      case 'wait_for_transaction':
        return await this.waitForTransaction(step.params);
      
      case 'conditional_action':
        return await this.conditionalAction(step.params);
      
      default:
        throw new Error(`Unknown action: ${step.action}`);
    }
  }

  /**
   * Check balance action
   * @param {Object} params - Parameters
   */
  async checkBalance(params) {
    try {
      const { tokenSymbols } = params;
      const result = await actionService.getBalance(tokenSymbols);
      return { balance: result };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Transfer action
   * @param {Object} params - Parameters
   */
  async transfer(params) {
    try {
      const { to, tokenSymbol, amount } = params;
      
      // Check constraints
      if (!this.checkTransferConstraints(amount)) {
        return { error: 'Transfer exceeds constraints' };
      }

      const result = await actionService.transfer(to, tokenSymbol, amount);
      return { transfer: result };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Swap action
   * @param {Object} params - Parameters
   */
  async swap(params) {
    try {
      const { fromToken, toToken, amount, slippagePercentage } = params;
      
      // Check constraints
      if (!this.checkSwapConstraints(amount)) {
        return { error: 'Swap exceeds constraints' };
      }

      const result = await actionService.swap(fromToken, toToken, amount, slippagePercentage);
      return { swap: result };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Execute contract action
   * @param {Object} params - Parameters
   */
  async executeContract(params) {
    try {
      const { to, data, value } = params;
      
      // Check constraints
      if (!this.checkContractConstraints(value)) {
        return { error: 'Contract execution exceeds constraints' };
      }

      const result = await actionService.executeTransaction(to, data, value);
      return { contractExecution: result };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Wait for transaction action
   * @param {Object} params - Parameters
   */
  async waitForTransaction(params) {
    try {
      const { userOpHash, maxWaitTime = 60000 } = params;
      
      const startTime = Date.now();
      let status = 'pending';
      
      while (status === 'pending' && (Date.now() - startTime) < maxWaitTime) {
        const result = await actionService.checkTransaction(userOpHash);
        
        if (result.includes('Transaction confirmed!')) {
          status = 'confirmed';
          return { status: 'confirmed', result };
        } else if (result.includes('Transaction failed!')) {
          status = 'failed';
          return { status: 'failed', result };
        }
        
        // Wait before checking again
        await this.delay(5000);
      }
      
      return { status: 'timeout', error: 'Transaction check timeout' };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Conditional action
   * @param {Object} params - Parameters
   */
  async conditionalAction(params) {
    try {
      const { condition, trueAction, falseAction } = params;
      
      // Evaluate condition
      const conditionMet = await this.evaluateCondition(condition);
      
      if (conditionMet) {
        return await this.executeStep(trueAction);
      } else if (falseAction) {
        return await this.executeStep(falseAction);
      }
      
      return { skipped: 'Condition not met' };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Evaluate a condition
   * @param {Object} condition - Condition object
   */
  async evaluateCondition(condition) {
    switch (condition.type) {
      case 'balance_greater_than':
        const balance = await actionService.getBalance([condition.token]);
        const balanceValue = parseFloat(balance.split(': ')[1] || '0');
        return balanceValue > condition.value;
      
      case 'transaction_count_less_than':
        return this.executionHistory.length < condition.value;
      
      case 'time_between':
        const lastExecution = this.executionHistory[this.executionHistory.length - 1];
        if (!lastExecution) return true;
        
        const timeSince = Date.now() - lastExecution.timestamp;
        return timeSince > condition.value;
      
      default:
        return false;
    }
  }

  /**
   * Check transfer constraints
   * @param {string} amount - Transfer amount
   */
  checkTransferConstraints(amount) {
    const amountValue = parseFloat(amount);
    const maxValue = parseFloat(this.constraints.maxTransactionValue);
    
    if (amountValue > maxValue) {
      console.log(`Transfer amount ${amountValue} exceeds constraint ${maxValue}`);
      return false;
    }
    
    return true;
  }

  /**
   * Check swap constraints
   * @param {string} amount - Swap amount
   */
  checkSwapConstraints(amount) {
    return this.checkTransferConstraints(amount);
  }

  /**
   * Check contract execution constraints
   * @param {string} value - Contract execution value
   */
  checkContractConstraints(value) {
    const valueNum = parseFloat(value || '0');
    const maxValue = parseFloat(this.constraints.maxTransactionValue);
    
    if (valueNum > maxValue) {
      console.log(`Contract value ${valueNum} exceeds constraint ${maxValue}`);
      return false;
    }
    
    return true;
  }

  /**
   * Monitor and execute strategies
   */
  async monitorAndExecute() {
    if (!this.isActive) return;

    try {
      // Check for new strategies or conditions
      await this.checkForOpportunities();
      
      // Wait before next check
      await this.delay(30000); // 30 seconds
      
      // Continue monitoring
      this.monitorAndExecute();
    } catch (error) {
      console.error('Error in monitoring loop:', error);
      this.stop();
    }
  }

  /**
   * Check for opportunities to execute strategies
   */
  async checkForOpportunities() {
    // This would typically check for market conditions, game events, etc.
    // For now, it's a placeholder for future implementation
    console.log('Checking for opportunities...');
  }

  /**
   * Delay utility function
   * @param {number} ms - Milliseconds to delay
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get execution history
   */
  getExecutionHistory() {
    return this.executionHistory;
  }

  /**
   * Get current strategy
   */
  getCurrentStrategy() {
    return this.currentStrategy;
  }

  /**
   * Get agent status
   */
  getStatus() {
    return {
      isActive: this.isActive,
      currentStrategy: this.currentStrategy?.name || 'None',
      executionCount: this.executionHistory.length,
      constraints: this.constraints
    };
  }
}

// Export singleton instance
export const aiAgentService = new AIAgentService();
export default AIAgentService;
