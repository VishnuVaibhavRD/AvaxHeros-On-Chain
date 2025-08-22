// src/pages/MyHeroes.jsx (or src/components/MyHeroes.jsx)
import { useState, useEffect } from "react";
import { ethers } from "ethers";
import heroAbi from "../abi/HeroNFT.json";
import dungeonAbi from "../abi/DungeonQuest.json";
import marketAbi from "../abi/HeroMarketplace.json";
import heroCardBg from "../assets/hero-card-bg.png";
import "./MyHeroes.css";
import { useWallet } from "../components/WalletContext";

// ====== Hard-coded addresses ======
const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

// ====== Ethers v5/v6-compatible helpers ======
function getInjected() { return window.okxwallet || window.ethereum || null; }

async function ensureConnected(provider) {
  try {
    if ("send" in provider) {
      await provider.send("eth_requestAccounts", []);
    } else if ("request" in provider) {
      await provider.request({ method: "eth_requestAccounts" });
    }
  } catch (_) {}
}

async function getProvider() {
  const injected = getInjected();
  if (!injected) throw new Error("No injected wallet found (OKX/MetaMask).");
  const provider =
    "BrowserProvider" in ethers
      ? new ethers.BrowserProvider(injected)            // v6
      : new ethers.providers.Web3Provider(injected);    // v5
  await ensureConnected(provider);
  return provider;
}

async function getSigner() {
  const provider = await getProvider();
  return await provider.getSigner();
}

const parseEther = (v) =>
  "parseEther" in ethers ? ethers.parseEther(v) : ethers.utils.parseEther(v);
const formatEther = (v) =>
  "formatEther" in ethers ? ethers.formatEther(v) : ethers.utils.formatEther(v);

// ===================================================

export default function MyHeroes() {
  const { walletAddress, heroes, setHeroes, resetTimes, setResetTimes, refreshToken } = useWallet();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [activeHeroId, setActiveHeroId] = useState(null);
  const [resetErrorByHero, setResetErrorByHero] = useState({});
  const [showQuestAnimation, setShowQuestAnimation] = useState(false);
  const [questResultText, setQuestResultText] = useState("");

  function convertIPFSToURL(ipfsUrl = "") {
    return ipfsUrl.startsWith("ipfs://") ? ipfsUrl.replace("ipfs://", "https://ipfs.io/ipfs/") : ipfsUrl;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!walletAddress) return;
    refetchHeroes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletAddress, refreshToken]);

  async function refetchHeroes() {
    if (!walletAddress) return;
    setLoading(true);

    try {
      const signer = await getSigner();
      const provider = await getProvider();

      const heroContract    = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const questContract   = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const marketContract  = new ethers.Contract(MARKETPLACE_ADDRESS, marketAbi.abi, signer);

      const [tokenIds, listedTokenIds] = await Promise.all([
        heroContract.getTokensOfOwner(walletAddress),
        marketContract.getActiveListings()
      ]);

      const listedSet = new Set(listedTokenIds.map((id) => Number(id)));
      const resets = {};

      // Pre-fetch URIs
      const tokenURIPromises = tokenIds.map((id) => heroContract.tokenURI(id));
      const tokenURIs = await Promise.all(tokenURIPromises);

      const fetchPromises = tokenIds.map(async (tokenIdRaw, i) => {
        const tokenId = Number(tokenIdRaw);
        if (listedSet.has(tokenId)) return null;

        try {
          const metaRes = await fetch(convertIPFSToURL(tokenURIs[i]));
          const metadata = await metaRes.json().catch(() => ({}));

          const [questCount, xp, level, resetTime, onChainName] = await Promise.all([
            questContract.getHeroQuestsToday(tokenId),
            questContract.getHeroXP(tokenId),
            questContract.getHeroLevel(tokenId),
            questContract.getHeroResetTime(tokenId),
            heroContract.heroNames(tokenId)
          ]);

          resets[tokenId] = Number(resetTime);
          return {
            id: tokenId,
            name: onChainName || metadata.name || `Hero #${tokenId}`,
            description: metadata.description || "",
            image: convertIPFSToURL(metadata.image),
            quests: Number(questCount),
            xp: Number(xp),
            level: Number(level)
          };
        } catch (err) {
          console.warn(`⚠️ Failed to load Hero #${tokenId}:`, err?.message || err);
          return null;
        }
      });

      const finalData = (await Promise.all(fetchPromises)).filter(Boolean);
      setResetTimes(resets);
      setHeroes(finalData);
    } catch (err) {
      console.error("Failed to fetch heroes:", err);
      setStatus("❌ Failed to fetch heroes.");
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
      const signer = await getSigner();
      const user = await signer.getAddress();

      const heroContract  = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const questContract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);

      // Ensure approval
      const isApproved = await heroContract.isApprovedForAll(user, DUNGEON_CONTRACT);
      if (!isApproved) {
        const approvalTx = await heroContract.setApprovalForAll(DUNGEON_CONTRACT, true);
        await approvalTx.wait();
      }

      // 🔹 Read questFee from-chain (no hardcoding)
      const questFee = await questContract.questFee();

      // Call startQuest with payment
      const tx = await questContract.startQuest(heroId, { value: questFee });
      await tx.wait();

      // Outcome
      const [outcome, reward] = await questContract.getLastOutcome(user);
      const rewardAvax = formatEther(reward);

      setQuestResultText(`🎯 Hero #${heroId} → ${outcome} (Reward: ${rewardAvax} AVAX)`);
      await refetchHeroes();
      setStatus(`✅ Quest complete for Hero #${heroId}`);
    } catch (err) {
      console.error("Quest Error:", err);
      // Give clear hint if treasury empty
      const reason = err?.reason || err?.error?.message || err?.message || "Quest failed.";
      setQuestResultText("❌ " + reason);
      setStatus("❌ Quest failed. " + (reason.includes("Insufficient contract balance")
        ? "Contract treasury has no AVAX to pay rewards."
        : ""));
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
      const signer = await getSigner();
      const questContract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);

      // 🔹 Read resetFee from-chain (no hardcoding)
      const resetFee = await questContract.resetFee();

      const tx = await questContract.resetHeroLimit(heroId, { value: resetFee });
      await tx.wait();

      const [newCount, newReset] = await Promise.all([
        questContract.getHeroQuestsToday(heroId),
        questContract.getHeroResetTime(heroId),
      ]);

      setHeroes((prev) =>
        prev.map((h) => (h.id === heroId ? { ...h, quests: Number(newCount) } : h))
      );
      setResetTimes((prev) => ({ ...prev, [heroId]: Number(newReset) }));
      setResetErrorByHero((prev) => ({ ...prev, [heroId]: "" }));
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
              const hasResetErr = !!resetErrorByHero[hero.id];

              return (
                <div key={hero.id} className="hero-card" style={{ backgroundImage: `url(${heroCardBg})` }}>
                  <img src={hero.image} alt={hero.name} className="hero-image" />
                  <h4 className="hero-title">{hero.name}</h4>
                  <p className="hero-desc">{hero.description}</p>
                  <p className="hero-token">NFT ID: {hero.id}</p>
                  <p className="hero-level">🧠 Level {hero.level}</p>
                  <p className="hero-xp">{hero.xp % 50} / 50 XP</p>
                  <div className="progress-bar-bg">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${(hero.xp % 50) * 2}%`, background: xpFull ? "#f6ad55" : "#68d391" }}
                    />
                  </div>

                  <p className="quest-count">Quests today: {hero.quests}/3</p>
                  <div className="progress-bar-bg">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${(hero.quests / 3) * 100}%`, background: questsFull ? "#e53e3e" : "#6b46c1" }}
                    />
                  </div>

                  <p className="quest-timer">
                    ⏳ Resets in: {resetTimes[hero.id] ? formatTimeLeft(resetTimes[hero.id]) : "Loading..."}
                  </p>

                  {hero.quests >= 3 ? (
                    <button
                      onClick={() => resetQuestLimit(hero.id)}
                      disabled={activeHeroId === hero.id}
                      className="glow-button"
                      title={hasResetErr ? resetErrorByHero[hero.id] : "Pay reset fee to reset quests today"}
                    >
                      {activeHeroId === hero.id
                        ? "⏳ Resetting..."
                        : hasResetErr
                          ? `❌ ${resetErrorByHero[hero.id].slice(0, 28)}`
                          : "🔁 Reset Limit"}
                    </button>
                  ) : (
                    <button
                      onClick={() => sendToQuest(hero.id)}
                      disabled={activeHeroId === hero.id}
                      className="glow-button"
                    >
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
