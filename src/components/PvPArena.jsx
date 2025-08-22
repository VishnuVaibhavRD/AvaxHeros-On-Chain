import React, { useEffect, useState } from "react";
import { ethers, formatEther, parseEther } from "ethers";
import arenaAbi from "../abi/PvPArena.json";
import heroAbi from "../abi/HeroNFT.json";
import dungeonAbi from "../abi/DungeonQuest.json";
import heroCardBg from "../assets/hero-card-bg.png";
import { useWallet } from "./WalletContext";
import "./PvPArena.css";

const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

export default function PvPArena() {
  const { walletAddress } = useWallet();
  const [provider, setProvider] = useState(null);
  const [arena, setArena] = useState(null);
  const [heroContract, setHeroContract] = useState(null);
  const [dungeon, setDungeon] = useState(null);

  const [heroes, setHeroes] = useState([]);
  const [selectedHero, setSelectedHero] = useState(null);
  const [stake, setStake] = useState("0.05");
  const [openMatches, setOpenMatches] = useState([]);
  const [matchIds, setMatchIds] = useState([]);
  const [matchHistory, setMatchHistory] = useState([]);
  const [activeTab, setActiveTab] = useState("matches");
  const [statusMessage, setStatusMessage] = useState("");
  const [isToastVisible, setIsToastVisible] = useState(false);


    const showStatus = (msg) => {
  setStatusMessage(msg);
  setIsToastVisible(true);
};

const hideStatus = () => {
  setIsToastVisible(false);
  setTimeout(() => setStatusMessage(""), 500); // wait for fade-out
};

    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));


  useEffect(() => {
    async function init() {
      if (!window.okxwallet || !walletAddress) return;
      const p = new ethers.BrowserProvider(window.okxwallet);
      await p.send("eth_requestAccounts", []);
      const signer = await p.getSigner();

      setProvider(p);
      setArena(new ethers.Contract(ARENA_ADDRESS, arenaAbi.abi, signer));
      setHeroContract(new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer));
      setDungeon(new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer));
    }
    init();
  }, [walletAddress]);

  useEffect(() => {
    if (heroContract && dungeon && walletAddress) refetchHeroes();
  }, [heroContract, dungeon, walletAddress]);

  useEffect(() => {
  if (!arena || !walletAddress) return;

  // 🔹 First fetch immediately
  fetchOpenMatches();
  fetchMatchHistory();

  // 🔁 Then setup auto-refetch every 30s
  const interval = setInterval(() => {
    fetchOpenMatches();
    fetchMatchHistory();
  }, 30000);

  return () => clearInterval(interval);
}, [arena, walletAddress]);



  const convertIPFSToURL = (url) => url.replace("ipfs://", "https://ipfs.io/ipfs/");

  const refetchHeroes = async () => {
  try {
    const ids = await heroContract.getTokensOfOwner(walletAddress);
    const heroList = await Promise.all(
      ids.map(async (id) => {
        const [level, uri, onChainName] = await Promise.all([
          dungeon.getHeroLevel(id),
          heroContract.tokenURI(id),
          heroContract.heroNames(id), // ✅ fetch renamed name
        ]);

        const metadataUrl = convertIPFSToURL(uri);
        let metadata = { name: `Hero #${id}`, image: "" };

        try {
          const res = await fetch(metadataUrl);
          metadata = await res.json();
        } catch (err) {
          console.warn("❌ Error loading metadata for token", id, metadataUrl);
        }

        return {
          id: id.toString(),
          level: level.toString(),
          name: onChainName || metadata.name || `Hero #${id}`, // ✅ prioritize on-chain name
          image: metadata.image ? convertIPFSToURL(metadata.image) : "",
        };
      })
    );

    setHeroes(heroList);
  } catch (err) {
    console.error("Failed to load heroes:", err);
  }
};


  const fetchOpenMatches = async () => {
    const [matches, ids] = await arena.getActiveMatches();
    setOpenMatches(matches);
    setMatchIds(ids.map((x) => Number(x)));
  };

  const fetchMatchHistory = async () => {
    try {
      const [matches, ids] = await arena.getMyBattles(walletAddress);
      const lowerWallet = walletAddress.toLowerCase();

      const formatted = matches.map((m, i) => {
        const isPlayer1 = m.player1.toLowerCase() === lowerWallet;
        const myHero = isPlayer1 ? m.hero1.toString() : m.hero2.toString();
        const opponentHero = isPlayer1 ? m.hero2.toString() : m.hero1.toString();

        let result;
        if (!m.resolved) {
          result = "Pending";
        } else if (m.winner.toLowerCase() === lowerWallet) {
          result = "Win";
        } else {
          result = "Loss";
        }

        return {
          id: ids[i].toString(),
          hero1: myHero,
          hero2: opponentHero,
          stake: m.stake,
          winner: m.winner,
          resolved: m.resolved,
          result,
        };
      });

      setMatchHistory(formatted.reverse());
    } catch (e) {
      console.error("Failed to load match history", e);
    }
  };

  const createMatch = async () => {
  if (!selectedHero) {
    showStatus("⚠️ Please select a hero to host a match");
    await delay(2000);
    hideStatus();
    return;
  }
  if (!stake || isNaN(stake)) {
    showStatus("⚠️ Enter a valid stake amount");
    await delay(2000);
    hideStatus();
    return;
  }

  try {
    showStatus("⚔️ Creating match...");
    const tx = await arena.createBattle(selectedHero, { value: parseEther(stake) });
    await tx.wait();
    showStatus("✅ Match created!");
    await fetchOpenMatches();
    await delay(2500);
    hideStatus();
  } catch (e) {
    showStatus("❌ Failed to create match");
    console.error(e);
    await delay(2500);
    hideStatus();
  }
};


  const joinMatch = async (matchId, stakeVal) => {
  if (!selectedHero) {
    showStatus("⚠️ Please select a hero to join the match");
    await delay(2000);
    hideStatus();
    return;
  }

  try {
    showStatus("⚔️ Joining match...");
    const tx = await arena.joinBattle(matchId, selectedHero, { value: stakeVal });
    await tx.wait();

    showStatus("🩸 Hero is doing blood bath...");
    await delay(700);

    await fetchOpenMatches();
    await fetchMatchHistory();

    const match = await arena.battles(matchId);
    const didWin = match.winner.toLowerCase() === walletAddress.toLowerCase();

    showStatus(didWin ? "🏆 You Won!" : "💀 You Lost");
    await delay(3500);
    hideStatus();
  } catch (e) {
    showStatus("❌ Failed to join match");
    console.error(e);
    await delay(2500);
    hideStatus();
  }
};


  return (
    <div className="pvp-arena-layout">
      {/* Left Panel — PvP Panel */}
      <div className="pvp-left-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 className="pvp-section-title">🎮 PvP Panel</h3>
          <button
  onClick={() => {
    fetchOpenMatches();
    fetchMatchHistory();
    showStatus("🔁 Refetched");
    setTimeout(() => hideStatus(), 1500); // auto-dismiss in 1.5 sec
  }}
  className="refetch-btn"
  title="Refetch"
  style={{
    color: "#ff4444",
    fontSize: "20px",
    background: "transparent",
    border: "none",
    cursor: "pointer"
  }}
>
  🔄
</button>
        </div>
        <div className="tab-buttons">
          <button
            className={`tab-btn ${activeTab === "matches" ? "active" : ""}`}
            onClick={() => setActiveTab("matches")}
          >
            Open Matches
          </button>
          <button
            className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
            onClick={() => setActiveTab("history")}
          >
            Battle History
          </button>
        </div>

        {activeTab === "matches" && (
          <>
            {openMatches.length === 0 && <p>No matches yet</p>}
            {openMatches.map((m, i) => (
              <div key={matchIds[i]} className="pvp-match-card">
                <p>ID: {matchIds[i]}</p>
                <p>Hero: #{m.hero1}</p>
                <p>Stake: {m.stake ? formatEther(m.stake) : "0.00"} AVAX</p>
                <button
                  onClick={() => joinMatch(matchIds[i], m.stake)}
                  className="glow-button"
                >
                  Join
                </button>
              </div>
            ))}
          </>
        )}

        {activeTab === "history" && (
          <>
            {matchHistory.length === 0 && <p>No past battles.</p>}
            {matchHistory.map((m) => (
              <div
                key={m.id}
                className="pvp-match-card"
                style={{
                  borderColor:
                    m.result === "Win"
                      ? "#00ff88"
                      : m.result === "Loss"
                      ? "#ff4444"
                      : "#999999",
                  boxShadow:
                    m.result === "Win"
                      ? "0 0 10px #00ff88"
                      : m.result === "Loss"
                      ? "0 0 10px #ff4444"
                      : "0 0 6px #888",
                }}
              >
                <p>Match ID: {m.id}</p>
                <p>You: #{m.hero1}</p>
                <p>Foe: #{m.hero2}</p>
                <p>Stake: {formatEther(m.stake)} AVAX</p>
                <p style={{ fontWeight: "bold" }}>
                  Result:{" "}
                  <span
                    style={{
                      color:
                        m.result === "Win"
                          ? "#00ff88"
                          : m.result === "Loss"
                          ? "#ff4444"
                          : "#cccccc",
                    }}
                  >
                    {m.result === "Pending" ? "Result Pending" : m.result}
                  </span>
                </p>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Center Panel — Your Heroes */}
      <div className="pvp-center-panel">
        <h2 className="pvp-section-title">🧙 Your Heroes</h2>
        <div className="pvp-hero-grid">
          {heroes.map((h) => (
            <div
              key={h.id}
              className={`pvp-hero-card ${selectedHero === h.id ? "selected" : ""}`}
              onClick={() => setSelectedHero(h.id)}
              style={{ backgroundImage: `url(${heroCardBg})` }}
            >
              <img src={h.image} alt={h.name} className="pvp-hero-img" />
              <h4 className="pvp-hero-title">{h.name}</h4>
              <p className="pvp-hero-token">ID: #{h.id}</p>
              <p className="pvp-hero-level">⭐ Level {h.level}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Panel — Host Match */}
      <div className="pvp-right-panel">
        <h2 className="pvp-section-title">⚔️ Host Match</h2>
        {selectedHero ? (
          <p style={{ fontSize: "14px", marginBottom: "10px" }}>
            Selected Hero: <strong>#{selectedHero}</strong>
          </p>
        ) : (
          <p style={{ fontSize: "14px", marginBottom: "10px" }}>Select a hero</p>
        )}
        <label htmlFor="stake-input">Stake (AVAX):</label>
        <input
          id="stake-input"
          type="number"
          value={stake}
          onChange={(e) => setStake(e.target.value)}
        />
        <button onClick={createMatch} className="glow-button">Host</button>
      </div>

      {/* Toast Notification */}
            {/* Toast Notification with Fade Animation */}
      {statusMessage && (
        <div className={`pvp-toast ${isToastVisible ? "fade-in" : "fade-out"}`}>
          {statusMessage}
        </div>
      )}
    </div>
  );
}
