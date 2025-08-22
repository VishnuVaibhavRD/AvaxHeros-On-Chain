import { useEffect, useState } from "react";
import { ethers, formatEther, parseEther } from "ethers";
import bossRaidAbi from "../abi/BossRaid.json";
import heroAbi from "../abi/HeroNFT.json";
import dungeonAbi from "../abi/DungeonQuest.json";
import { useWallet } from "./WalletContext";
import heroCardBg from "../assets/hero-card-bg.png";
import bossImg from "../assets/boss.png";
import slashImg from "../assets/slash.png";
import bloodImg from "../assets/blood.png";
import "./MyHeroes.css";
import "./BossRaid.css";

const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

export default function BossRaid() {
  const { walletAddress } = useWallet();
  const [provider, setProvider] = useState(null);
  const [bossState, setBossState] = useState(null);
  const [heroes, setHeroes] = useState([]);
  const [selectedHero, setSelectedHero] = useState(null);
  const [myDamage, setMyDamage] = useState(0);

  const [toast, setToast] = useState("");
  const [showAttackOverlay, setShowAttackOverlay] = useState(false);
  const [attackMessage, setAttackMessage] = useState("");
  const [showBossShake, setShowBossShake] = useState(false);
  const [showSlash, setShowSlash] = useState(false);
  const [showBlood, setShowBlood] = useState(false);
  const [bloodPos, setBloodPos] = useState({ top: "50%", left: "50%" });

  const [isOwner, setIsOwner] = useState(false);
  const [bossHpInput, setBossHpInput] = useState("100");
  const [bossLevelInput, setBossLevelInput] = useState("1");
  const [minHeroLevelInput, setMinHeroLevelInput] = useState("0");
  const [rewardAmount, setRewardAmount] = useState("0.1");

  useEffect(() => {
    async function init() {
      if (!window.okxwallet || !walletAddress) return;
      const p = new ethers.BrowserProvider(window.okxwallet);
      const signer = await p.getSigner();
      const contract = new ethers.Contract(BOSS_CONTRACT, bossRaidAbi.abi, signer);
      setProvider(p);
      const ownerAddr = await contract.owner();
      setIsOwner(ownerAddr.toLowerCase() === walletAddress.toLowerCase());
    }
    init();
  }, [walletAddress]);

  useEffect(() => {
    if (provider && walletAddress) {
      fetchBossState();
      fetchHeroes();
    }
    const iv = setInterval(fetchBossState, 10000);
    return () => clearInterval(iv);
  }, [provider, walletAddress]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const fetchBossState = async () => {
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(BOSS_CONTRACT, bossRaidAbi.abi, signer);
    const [hp, maxHp, lvl, pool, active, minLvl] = await contract.getBossState();
    const dmg = await contract.getMyDamage();
    setBossState({
      hp: Number(hp),
      maxHp: Number(maxHp),
      level: Number(lvl),
      rewardPool: formatEther(pool),
      active,
      minLevel: Number(minLvl),
    });
    setMyDamage(Number(dmg));
  };

  const fetchHeroes = async () => {
  try {
    const signer = await provider.getSigner();
    const heroC = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
    const dungeonC = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
    const arenaC = new ethers.Contract(BOSS_CONTRACT, bossRaidAbi.abi, signer);

    const ids = await heroC.getTokensOfOwner(walletAddress);

    const list = await Promise.all(
      ids.map(async (id) => {
        try {
          const [uri, lvl, last, onChainName] = await Promise.all([
            heroC.tokenURI(id),
            dungeonC.getHeroLevel(id),
            arenaC.getHeroLastAttack(id),
            heroC.heroNames(id), // ✅ get renamed name
          ]);

          let name = `Hero #${id}`, image = "";
          try {
            const md = await fetch(uri.replace("ipfs://", "https://ipfs.io/ipfs/")).then((r) => r.json());
            name = onChainName || md.name || `Hero #${id}`; // ✅ prioritize renamed name
            image = md.image?.replace("ipfs://", "https://ipfs.io/ipfs/");
          } catch {}

          return {
            id: id.toString(),
            level: Number(lvl),
            lastAttack: Number(last),
            name,
            image,
          };
        } catch {
          return null;
        }
      })
    );

    setHeroes(list.filter(Boolean));
  } catch {
    setHeroes([]);
  }
};


  const attackBoss = async () => {
    if (!selectedHero) return showToast("⚠️ Select a hero first");
    const hero = heroes.find((h) => h.id === selectedHero);
    if (hero.level < bossState.minLevel) return showToast("⚠️ Hero too weak");
    if (Date.now() / 1000 - hero.lastAttack < 86400)
      return showToast("⏳ Already attacked today");

    let intervalId;
    try {
      // start all effects
      setAttackMessage("🏹 Your Hero is Attacking...");
      setShowAttackOverlay(true);
      setShowBossShake(true);
      setShowSlash(true);
      setShowBlood(true);
      // random blood positions
      intervalId = setInterval(() => {
        setBloodPos({
          left: `${40 + Math.random() * 20}%`,
          top: `${30 + Math.random() * 30}%`,
        });
      }, 250);

      const signer = await provider.getSigner();
      const c = new ethers.Contract(BOSS_CONTRACT, bossRaidAbi.abi, signer);
      const tx = await c.attackBoss(selectedHero, { value: parseEther("0.05") });
      await tx.wait();

      showToast("✅ You did great! Come again tomorrow");
    } catch {
      showToast("❌ Attack failed");
    } finally {
      // stop all effects
      clearInterval(intervalId);
      setShowSlash(false);
      setShowBlood(false);
      setShowBossShake(false);
      setShowAttackOverlay(false);
      fetchBossState();
    }
  };

  const claimReward = async () => {
    if (bossState?.active) return showToast("❗ Defeat boss first");
    try {
      const signer = await provider.getSigner();
      const c = new ethers.Contract(BOSS_CONTRACT, bossRaidAbi.abi, signer);
      await (await c.claimReward()).wait();
      showToast("✅ Reward claimed!");
    } catch {
      showToast("❌ Claim failed");
    }
  };

  const startBoss = async () => {
    try {
      const signer = await provider.getSigner();
      const c = new ethers.Contract(BOSS_CONTRACT, bossRaidAbi.abi, signer);
      await (await c.startBoss(
        +bossHpInput,
        +bossLevelInput,
        +minHeroLevelInput
      )).wait();
      showToast("🔥 Boss Activated!");
      fetchBossState();
    } catch {
      showToast("❌ Start failed");
    }
  };

  const addReward = async () => {
    try {
      const signer = await provider.getSigner();
      const c = new ethers.Contract(BOSS_CONTRACT, bossRaidAbi.abi, signer);
      await (await c.addReward({ value: parseEther(rewardAmount) })).wait();
      showToast("✅ Reward added!");
      fetchBossState();
    } catch {
      showToast("❌ Add failed");
    }
  };

  return (
    <div className="my-heroes-container">
      <h2 className="hero-heading">🔥 PvE Boss Raid</h2>
      {toast && <div className="toast-notification1">{toast}</div>}

      {/* Attack overlay with boss, slash & blood */}
      {showAttackOverlay && (
        <div className="attack-overlay">
          <div className="attack-content">
            {showBlood && (
              <img
                src={bloodImg}
                alt="Blood"
                className="blood-splatter"
                style={{ top: bloodPos.top, left: bloodPos.left }}
              />
            )}
            <img
              src={bossImg}
              alt="Boss"
              className={`boss-avatar ${showBossShake ? "shake-boss" : ""}`}
            />
            {showSlash && (
              <img src={slashImg} alt="Slash" className="slash-img" />
            )}
            <div className="attack-animation-text">{attackMessage}</div>
          </div>
        </div>
      )}

      {/* Boss panel */}
      {bossState && (
        <div className="boss-section">
          <div className="boss-avatar-container">
            <img
              src={bossImg}
              alt="Boss"
              className={`boss-avatar ${showBossShake ? "shake-boss" : ""}`}
            />
          </div>
          <h3 className="boss-title">👹 Boss Level: {bossState.level}</h3>
          <p className="boss-stat">
            💥 HP: {bossState.hp} / {bossState.maxHp}
          </p>
          <div className="boss-hp-bar">
            <div
              className="boss-hp-fill"
              style={{ width: `${(bossState.hp / bossState.maxHp) * 100}%` }}
            />
          </div>
          <p className="boss-stat">
            💰 Reward Pool: {bossState.rewardPool} AVAX
          </p>
          <p className="boss-stat">📛 Min Hero Level: {bossState.minLevel}+</p>
          <p className="boss-stat">🗡️ Your Total Damage: {myDamage}</p>

          <div className="action-buttons">
            <button onClick={attackBoss} className="glow-button">
              ⚔️ Attack Boss (0.05 AVAX)
            </button>
            <button
              onClick={claimReward}
              className="glow-button"
              disabled={bossState.active}
              style={bossState.active ? { opacity: 0.5 } : {}}
            >
              🏆 Claim Reward
            </button>
          </div>
        </div>
      )}

      {/* Hero selector */}
      <h3 className="hero-heading">🧙 Select Your Hero</h3>
      <div className="heroes-grid">
        {heroes.map((h) => (
          <div
            key={h.id}
            className={`hero-card ${
              selectedHero === h.id ? "selected" : ""
            }`}
            onClick={() => setSelectedHero(h.id)}
            style={{ backgroundImage: `url(${heroCardBg})` }}
          >
            <img src={h.image} alt={h.name} className="hero-image" />
            <h4 className="hero-title">{h.name}</h4>
            <p className="hero-token">ID: #{h.id}</p>
            <p className="hero-level">
              🧠 Level {h.level} — 🗡️ {h.level + 1} Damage
            </p>
          </div>
        ))}
      </div>

      {/* Admin panel */}
      {isOwner && (
        <div className="boss-section">
          <h3 className="boss-title">🛠️ Admin Panel</h3>
          <div className="action-buttons">
            <input
              type="number"
              placeholder="HP"
              value={bossHpInput}
              onChange={(e) => setBossHpInput(e.target.value)}
            />
            <input
              type="number"
              placeholder="Level"
              value={bossLevelInput}
              onChange={(e) => setBossLevelInput(e.target.value)}
            />
            <input
              type="number"
              placeholder="Min Hero Level"
              value={minHeroLevelInput}
              onChange={(e) => setMinHeroLevelInput(e.target.value)}
            />
            <button onClick={startBoss} className="glow-button">
              🔥 Start Boss
            </button>
          </div>
          <div className="action-buttons">
            <input
              type="text"
              placeholder="Reward AVAX"
              value={rewardAmount}
              onChange={(e) => setRewardAmount(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "6px",
                background: "#000",
                color: "#fff",
                border: "1px solid #ffcc00",
              }}
            />
            <button onClick={addReward} className="glow-button">
              💎 Add Reward
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
