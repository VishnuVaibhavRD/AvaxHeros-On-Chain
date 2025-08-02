import { useEffect } from "react";
import { Outlet, Link } from "react-router-dom";
import { ethers } from "ethers";
import { useWallet } from "../components/WalletContext";
import "./Layout.css";
import { useState } from "react";

export default function Layout() {
  const {
    walletAddress,
    setWalletAddress,
    heroes,
    setHeroes,
    loot,
    setLoot,
    questHistory,
    setQuestHistory,
  } = useWallet();
  const [menuOpen, setMenuOpen] = useState(false);

  async function connectWallet() {
    if (!window.okxwallet) return alert("OKX Wallet not found!");
    const provider = new ethers.BrowserProvider(window.okxwallet);
    const signer = await provider.getSigner();
    const address = await signer.getAddress();
    setWalletAddress(address);
  }

  useEffect(() => {
    (async () => {
      if (window.okxwallet) {
        const provider = new ethers.BrowserProvider(window.okxwallet);
        const accounts = await provider.listAccounts();
        if (accounts.length > 0) {
          const address = accounts[0].address;
          setWalletAddress(address);
        }
      }
    })();
  }, []);

  return (
    <>
      <nav className="navbar">
        <div className="navbar-title">⚔️ Quai Heros</div>

        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)}>
          ☰
        </button>

        <div className={`navbar-links ${menuOpen ? "show" : ""}`}>
          <Link to="/mint" className="nav-link">Mint</Link>
          {walletAddress && (
            <>
              <Link to="/my-heroes" className="nav-link">My Heroes</Link>
              <Link to="/history" className="nav-link">History</Link>
              <Link to="/loots" className="nav-link">Loots</Link>
              <Link to="/marketplace" className="nav-link">Marketplace</Link>

              {/* ⚔️ PvP Arena Dropdown */}
              <div className="dropdown">
                <button className="dropbtn">⚔️ PvP Arena ▾</button>
                <div className="dropdown-content">
                  <Link to="/arena">🗡️ Battle</Link>
                  <Link to="/pvp-history">📜 History</Link>
                </div>
              </div>

              {/* 👹 Boss Raid Dropdown */}
              <div className="dropdown">
                <button className="dropbtn">👹 Boss Raid ▾</button>
                <div className="dropdown-content">
                  <Link to="/boss-raid">🗡️ Boss Fight</Link>
                  <Link to="/boss-leaderboard">🏆 Leaderboard</Link>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="navbar-wallet">
          {walletAddress ? (
            <span className="wallet-address">
              {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
            </span>
          ) : (
            <button onClick={connectWallet} className="connect-wallet-btn">🔌 Connect Wallet</button>
          )}
        </div>
      </nav>

      <div className="layout-content">
        <Outlet />
      </div>
    </>
  );
}
