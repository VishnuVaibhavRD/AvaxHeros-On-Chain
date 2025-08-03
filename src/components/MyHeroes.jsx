import { useState, useEffect } from "react";
import { ethers } from "ethers";
import heroAbi from "../abi/HeroNFT.json";
import dungeonAbi from "../abi/DungeonQuest.json";
import marketAbi from "../abi/HeroMarketplace.json";
import heroCardBg from "../assets/hero-card-bg.png";
import "./MyHeroes.css";
import { useWallet } from "../components/WalletContext";

const HERO_NFT_ADDRESS = "0x2D4bb596c53bb7320B5Ac03F740449580b5E5d59";
const DUNGEON_CONTRACT = "0x10D3d213B06De1da18409d17821e075A92162d25";
const MARKETPLACE_ADDRESS = "0xAF7894752291b79287F1CdE18c11BA15Bc424Ab0";

export default function MyHeroes() {
  const { walletAddress, heroes, setHeroes, resetTimes, setResetTimes, refreshToken } = useWallet();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [activeHeroId, setActiveHeroId] = useState(null);
  const [resetErrorByHero, setResetErrorByHero] = useState({});
  const [showQuestAnimation, setShowQuestAnimation] = useState(false);
  const [questResultText, setQuestResultText] = useState("");

  function convertIPFSToURL(ipfsUrl) {
    return ipfsUrl.replace("ipfs://", "https://ipfs.io/ipfs/");
  }

  function formatTimeLeft(timestamp) {
    const now = Math.floor(Date.now() / 1000);
    const diff = timestamp - now;
    if (diff <= 0) return "Available now";
    const h = String(Math.floor(diff / 3600)).padStart(2, "0");
    const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
    const s = String(diff % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  useEffect(() => {
    const timer = setInterval(() => {
      setResetTimes((prev) => ({ ...prev }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!walletAddress) return;
    refetchHeroes();
  }, [walletAddress, refreshToken]);

  async function refetchHeroes() {
  if (!walletAddress) return;
  setLoading(true);

  const provider = new ethers.BrowserProvider(window.okxwallet);
  const signer = await provider.getSigner();

  const heroContract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
  const questContract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
  const marketContract = new ethers.Contract(MARKETPLACE_ADDRESS, marketAbi.abi, signer);

  try {
    const [tokenIds, listedTokenIds] = await Promise.all([
      heroContract.getTokensOfOwner(walletAddress),       // ✅ your smart contract function
      marketContract.getActiveListings()                  // exclude listed NFTs
    ]);

    const listedSet = new Set(listedTokenIds.map(id => Number(id)));
    const owned = [];
    const resets = {};

    const tokenURIPromises = tokenIds.map(id => heroContract.tokenURI(id));
    const tokenURIs = await Promise.all(tokenURIPromises);

    const fetchPromises = tokenIds.map(async (tokenIdRaw, i) => {
  const tokenId = Number(tokenIdRaw);
  if (listedSet.has(tokenId)) return null;

  try {
    const res = await fetch(convertIPFSToURL(tokenURIs[i]));
    const metadata = await res.json();

    const [questCount, xp, level, resetTime, onChainName] = await Promise.all([
      questContract.getHeroQuestsToday(tokenId),
      questContract.getHeroXP(tokenId),
      questContract.getHeroLevel(tokenId),
      questContract.getHeroResetTime(tokenId),
      heroContract.heroNames(tokenId)  // ⬅️ This is the on-chain name
    ]);

    resets[tokenId] = Number(resetTime);
    return {
      id: tokenId,
      name: onChainName || metadata.name || `Hero #${tokenId}`, // ⬅️ Prioritize renamed name
      description: metadata.description || "",
      image: convertIPFSToURL(metadata.image),
      quests: Number(questCount),
      xp: Number(xp),
      level: Number(level),
    };
  } catch (err) {
    console.warn(`⚠️ Failed to load Hero #${tokenId}:`, err.message);
    return null;
  }
});

    const finalData = (await Promise.all(fetchPromises)).filter(Boolean);
    setResetTimes(resets);
    setHeroes(finalData);
  } catch (err) {
    console.error("Failed to fetch heroes:", err);
  } finally {
    setLoading(false);
  }
}


  async function sendToQuest(heroId) {
    setActiveHeroId(heroId);
    setStatus(`🛡️ Approving Hero #${heroId} for quest...`);
    setShowQuestAnimation(true);
    setQuestResultText("🗡️ Your hero is venturing into the dungeon...");

    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const user = await signer.getAddress();
      const heroContract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const questContract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);

      // ✅ Check and approve if needed
      const isApproved = await heroContract.isApprovedForAll(user, DUNGEON_CONTRACT);
      if (!isApproved) {
        const approvalTx = await heroContract.setApprovalForAll(DUNGEON_CONTRACT, true);
        await approvalTx.wait();
      }

      // ✅ Start the quest
      const tx = await questContract.startQuest(heroId, { value: ethers.parseEther("0.05") });
      await tx.wait();

      const [outcome, reward] = await questContract.getLastOutcome(user);
      const rewardAvax = ethers.formatEther(reward);

      setQuestResultText(`🎯 Hero #${heroId} → ${outcome} (Reward: ${rewardAvax} AVAX)`);

      const [newCount, newXP, newLevel, newReset] = await Promise.all([
        questContract.getHeroQuestsToday(heroId),
        questContract.getHeroXP(heroId),
        questContract.getHeroLevel(heroId),
        questContract.getHeroResetTime(heroId),
      ]);

      setResetTimes((prev) => ({ ...prev, [heroId]: Number(newReset) }));
      setHeroes((prev) =>
        prev.map((h) =>
          h.id === heroId
            ? { ...h, quests: Number(newCount), xp: Number(newXP), level: Number(newLevel) }
            : h
        )
      );

      setStatus(`✅ Quest complete for Hero #${heroId}`);
    } catch (err) {
      setQuestResultText("❌ Quest failed: " + (err.reason || err.message));
      setStatus("❌ Quest failed.");
    } finally {
      setTimeout(() => {
        setShowQuestAnimation(false);
        setQuestResultText("");
      }, 4000);
      setActiveHeroId(null);
    }
  }

  async function resetQuestLimit(heroId) {
    setActiveHeroId(heroId);
    setStatus(`🔁 Resetting Hero #${heroId}...`);
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const questContract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);

      const tx = await questContract.resetHeroLimit(heroId, {
        value: ethers.parseEther("0.02"),
      });
      await tx.wait();

      const [newCount, newReset] = await Promise.all([
        questContract.getHeroQuestsToday(heroId),
        questContract.getHeroResetTime(heroId),
      ]);

      setHeroes((prev) =>
        prev.map((h) => (h.id === heroId ? { ...h, quests: Number(newCount) } : h))
      );
      setResetTimes((prev) => ({ ...prev, [heroId]: Number(newReset) }));
      setStatus(`✅ Reset successful`);
    } catch (err) {
      const message = err?.reason || err?.data?.message || err?.message || "Reset failed.";
      setResetErrorByHero((prev) => ({ ...prev, [heroId]: message }));
      setStatus("❌ Reset failed.");
    } finally {
      setActiveHeroId(null);
    }
  }

  return (
    <div className="my-heroes-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="hero-heading">🧙‍♂️ My Hero NFTs</h2>
        <button className="glow-button" onClick={refetchHeroes}>🔄 Refetch</button>
      </div>

      {status && <p className="status-text">{status}</p>}
      {loading && <p>Loading your heroes...</p>}

      {!loading && heroes?.length > 0 && (
        <div className="page-scroll-wrapper">
          <div className="heroes-grid">
            {heroes.map((hero) => {
              const xpFull = hero.xp % 50 === 0 && hero.xp !== 0;
              const questsFull = hero.quests === 3;
              return (
                <div key={hero.id} className="hero-card" style={{ backgroundImage: `url(${heroCardBg})` }}>
                  <img src={hero.image} alt={hero.name} className="hero-image" />
                  <h4 className="hero-title">{hero.name}</h4>
                  <p className="hero-desc">{hero.description}</p>
                  <p className="hero-token">NFT ID: {hero.id}</p>
                  <p className="hero-level">🧠 Level {hero.level}</p>
                  <p className="hero-xp">{hero.xp % 50} / 50 XP</p>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill" style={{ width: `${(hero.xp % 50) * 2}%`, background: xpFull ? "#f6ad55" : "#68d391" }} />
                  </div>
                  <p className="quest-count">Quests today: {hero.quests}/3</p>
                  <div className="progress-bar-bg">
                    <div className="progress-bar-fill" style={{ width: `${(hero.quests / 3) * 100}%`, background: questsFull ? "#e53e3e" : "#6b46c1" }} />
                  </div>
                  <p className="quest-timer">⏳ Resets in: {resetTimes[hero.id] ? formatTimeLeft(resetTimes[hero.id]) : "Loading..."}</p>
                  {hero.quests >= 3 ? (
                    <button onClick={() => resetQuestLimit(hero.id)} disabled={activeHeroId === hero.id} className="glow-button">
                      {activeHeroId === hero.id ? "⏳ Resetting..." :
                        resetErrorByHero[hero.id] ? `❌ ${resetErrorByHero[hero.id].slice(0, 25)}` :
                          "🔁 Reset Limit (0.02 AVAX)"}
                    </button>
                  ) : (
                    <button onClick={() => sendToQuest(hero.id)} disabled={activeHeroId === hero.id} className="glow-button">
                      {activeHeroId === hero.id ? "⏳ Questing..." : "⚔️ Send to Quest"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showQuestAnimation && (
        <div className="quest-overlay">
          <div className="quest-animation-content">
            <div className="quest-animation-text">{questResultText}</div>
          </div>
        </div>
      )}
    </div>
  );
}
