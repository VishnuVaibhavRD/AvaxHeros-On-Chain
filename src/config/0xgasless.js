// 0xGasless Configuration for Avalanche Fuji Testnet
export const ZEROXGASLESS_CONFIG = {
  // Network Configuration
  network: {
    chainId: 43113, // Avalanche Fuji Testnet
    rpcUrl: "https://api.avax-test.network/ext/bc/C/rpc",
    name: "Avalanche Fuji Testnet",
    currency: "AVAX",
    explorer: "https://testnet.snowtrace.io"
  },

  // 0xGasless SDK Configuration
  sdk: {
    apiKey: import.meta.env.VITE_0XGASLESS_API_KEY || "",
    environment: "testnet", // or "mainnet"
    paymasterUrl: import.meta.env.VITE_0XGASLESS_PAYMASTER_URL || "",
    bundlerUrl: import.meta.env.VITE_0XGASLESS_BUNDLER_URL || "",
  },

  // Smart Account Configuration
  smartAccount: {
    factoryAddress: import.meta.env.VITE_SMART_ACCOUNT_FACTORY || "",
    entryPointAddress: import.meta.env.VITE_ENTRY_POINT_ADDRESS || "",
    gasLimit: 500000,
    maxFeePerGas: "20000000000", // 20 gwei
    maxPriorityFeePerGas: "2000000000", // 2 gwei
  },

  // Game Contract Addresses (from your existing .env)
  contracts: {
    heroNFT: import.meta.env.VITE_HERO_NFT_ADDRESS,
    lootNFT: import.meta.env.VITE_LOOT_NFT_ADDRESS,
    bossRaid: import.meta.env.VITE_BOSS_RAID_ADDRESS,
    dungeonQuest: import.meta.env.VITE_DUNGEON_QUEST_ADDRESS,
    pvpArena: import.meta.env.VITE_PVP_ARENA_ADDRESS,
    heroMarketplace: import.meta.env.VITE_HERO_MARKETPLACE_ADDRESS,
  },

  // AI Agent Configuration
  aiAgent: {
    enabled: true,
    maxRetries: 3,
    timeout: 30000, // 30 seconds
    autoApprove: false, // Require user approval for transactions
    constraints: {
      maxTransactionValue: "1000000000000000000", // 1 AVAX
      allowedContracts: [], // Empty array means all contracts allowed
      dailyTransactionLimit: 10,
    }
  }
};

// Default gasless transaction settings
export const DEFAULT_GASLESS_SETTINGS = {
  gasLimit: 500000,
  maxFeePerGas: "20000000000",
  maxPriorityFeePerGas: "2000000000",
  paymasterAndData: "0x",
  preVerificationGas: 100000,
  verificationGasLimit: 200000,
  callGasLimit: 200000,
};

// Error messages for common 0xGasless issues
export const ERROR_MESSAGES = {
  INSUFFICIENT_BALANCE: "Insufficient balance for gasless transaction",
  PAYMASTER_ERROR: "Paymaster service temporarily unavailable",
  BUNDLER_ERROR: "Transaction bundling failed",
  USER_OP_FAILED: "User operation failed on-chain",
  NETWORK_ERROR: "Network connection error",
  TIMEOUT: "Transaction timeout",
};
