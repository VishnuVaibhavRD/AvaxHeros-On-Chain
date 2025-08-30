import { ZeroXgaslessSmartAccount } from '@0xgasless/smart-account';
import { ZEROXGASLESS_CONFIG, DEFAULT_GASLESS_SETTINGS } from '../../config/0xgasless';

class SmartAccountManager {
  constructor() {
    this.smartAccount = null;
    this.isInitialized = false;
    this.provider = null;
    this.signer = null;
  }

  /**
   * Initialize the smart account manager
   * @param {Object} provider - Web3 provider
   * @param {Object} signer - Web3 signer
   */
  async initialize(provider, signer) {
    try {
      this.provider = provider;
      this.signer = signer;

      // Create or get existing smart account
      this.smartAccount = await this.createOrGetSmartAccount();
      this.isInitialized = true;

      console.log('Smart Account Manager initialized successfully');
      return this.smartAccount;
    } catch (error) {
      console.error('Failed to initialize Smart Account Manager:', error);
      throw error;
    }
  }

  /**
   * Create a new smart account or get existing one
   */
  async createOrGetSmartAccount() {
    try {
      // Check if user already has a smart account
      const existingAccount = await this.getExistingSmartAccount();
      
      if (existingAccount) {
        console.log('Using existing smart account:', existingAccount.address);
        return existingAccount;
      }

      // Create new smart account
      console.log('Creating new smart account...');
      const newAccount = await this.createNewSmartAccount();
      console.log('New smart account created:', newAccount.address);
      
      return newAccount;
    } catch (error) {
      console.error('Error in createOrGetSmartAccount:', error);
      throw error;
    }
  }

  /**
   * Get existing smart account if available
   */
  async getExistingSmartAccount() {
    try {
      // This would typically check for existing smart accounts
      // For now, we'll return null to always create a new one
      return null;
    } catch (error) {
      console.error('Error getting existing smart account:', error);
      return null;
    }
  }

  /**
   * Create a new smart account
   */
  async createNewSmartAccount() {
    try {
      const accountConfig = {
        chainId: ZEROXGASLESS_CONFIG.network.chainId,
        rpcUrl: ZEROXGASLESS_CONFIG.network.rpcUrl,
        factoryAddress: ZEROXGASLESS_CONFIG.smartAccount.factoryAddress,
        entryPointAddress: ZEROXGASLESS_CONFIG.smartAccount.entryPointAddress,
        ...DEFAULT_GASLESS_SETTINGS
      };

      // Create smart account using 0xGasless SDK
      const smartAccount = new ZeroXgaslessSmartAccount(
        this.provider,
        this.signer,
        accountConfig
      );

      // Initialize the account
      await smartAccount.initialize();
      
      return smartAccount;
    } catch (error) {
      console.error('Error creating new smart account:', error);
      throw error;
    }
  }

  /**
   * Get the current smart account
   */
  getSmartAccount() {
    if (!this.isInitialized) {
      throw new Error('Smart Account Manager not initialized');
    }
    return this.smartAccount;
  }

  /**
   * Get smart account address
   */
  getSmartAccountAddress() {
    if (!this.smartAccount) {
      return null;
    }
    return this.smartAccount.address;
  }

  /**
   * Check if smart account is ready
   */
  isReady() {
    return this.isInitialized && this.smartAccount !== null;
  }

  /**
   * Get account balance
   */
  async getBalance() {
    try {
      if (!this.isReady()) {
        throw new Error('Smart account not ready');
      }

      const balance = await this.smartAccount.getBalance();
      return balance;
    } catch (error) {
      console.error('Error getting balance:', error);
      throw error;
    }
  }

  /**
   * Get token balance
   */
  async getTokenBalance(tokenAddress) {
    try {
      if (!this.isReady()) {
        throw new Error('Smart account not ready');
      }

      const balance = await this.smartAccount.getTokenBalance(tokenAddress);
      return balance;
    } catch (error) {
      console.error('Error getting token balance:', error);
      throw error;
    }
  }

  /**
   * Send transaction using smart account
   */
  async sendTransaction(transaction) {
    try {
      if (!this.isReady()) {
        throw new Error('Smart account not ready');
      }

      const tx = await this.smartAccount.sendTransaction(transaction);
      return tx;
    } catch (error) {
      console.error('Error sending transaction:', error);
      throw error;
    }
  }

  /**
   * Sign message using smart account
   */
  async signMessage(message) {
    try {
      if (!this.isReady()) {
        throw new Error('Smart account not ready');
      }

      const signature = await this.smartAccount.signMessage(message);
      return signature;
    } catch (error) {
      console.error('Error signing message:', error);
      throw error;
    }
  }

  /**
   * Deploy smart account (if needed)
   */
  async deploySmartAccount() {
    try {
      if (!this.isReady()) {
        throw new Error('Smart account not ready');
      }

      const deployment = await this.smartAccount.deploy();
      return deployment;
    } catch (error) {
      console.error('Error deploying smart account:', error);
      throw error;
    }
  }

  /**
   * Check if smart account is deployed
   */
  async isDeployed() {
    try {
      if (!this.smartAccount) {
        return false;
      }

      const deployed = await this.smartAccount.isDeployed();
      return deployed;
    } catch (error) {
      console.error('Error checking deployment status:', error);
      return false;
    }
  }

  /**
   * Get transaction status
   */
  async getTransactionStatus(userOpHash) {
    try {
      if (!this.isReady()) {
        throw new Error('Smart account not ready');
      }

      const status = await this.smartAccount.getTransactionStatus(userOpHash);
      return status;
    } catch (error) {
      console.error('Error getting transaction status:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const smartAccountManager = new SmartAccountManager();
export default SmartAccountManager;
