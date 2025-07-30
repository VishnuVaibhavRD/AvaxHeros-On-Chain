import { createContext, useContext, useState } from "react";

export const WalletContext = createContext();

export function WalletProvider({ children }) {
  const [walletAddress, setWalletAddress] = useState(null);
  const [heroes, setHeroes] = useState(null);
  const [resetTimes, setResetTimes] = useState({}); // ✅ new
  const [loot, setLoot] = useState(null);
  const [questHistory, setQuestHistory] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  return (
    <WalletContext.Provider value={{
      walletAddress, setWalletAddress,
      heroes, setHeroes,
      resetTimes, setResetTimes, // ✅ added
      loot, setLoot,
      questHistory, setQuestHistory,
      refreshToken, setRefreshToken
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
