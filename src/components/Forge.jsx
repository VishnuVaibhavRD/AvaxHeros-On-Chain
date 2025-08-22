// src/components/Forge.jsx
import { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import dungeonAbi from "../abi/DungeonQuest.json";
import lootAbi from "../abi/LootNFT.json";
import "./MyLoots.css"; // optional grid styles (see note at bottom)

// ===============================
// ✅ Hard-coded deployed addresses
// ===============================
const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

// ===============================
// Ethers v5/v6 compatible helpers
// ===============================
const isAddress = (a) =>
  !!a && (("isAddress" in ethers) ? ethers.isAddress(a) : ethers.utils.isAddress(a));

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
  if (!injected) throw new Error("No injected wallet (OKX/MetaMask) found");
  const provider = ("BrowserProvider" in ethers)
    ? new ethers.BrowserProvider(injected)                // v6
    : new ethers.providers.Web3Provider(injected);        // v5
  await ensureConnected(provider);
  return provider;
}

async function getSigner() {
  const provider = await getProvider();
  return await provider.getSigner();
}

const formatEther = (v) =>
  "formatEther" in ethers ? ethers.formatEther(v) : ethers.utils.formatEther(v);

const toUint = (x) =>
  typeof ethers.BigNumber !== "undefined" ? ethers.BigNumber.from(x) : BigInt(x);

// ===============================

export default function Forge() {
  const [status, setStatus] = useState("");
  const [account, setAccount] = useState("");

  // forge config
  const [burnCount, setBurnCount] = useState(10);
  const [mode, setMode] = useState("NFT"); // NFT | AVAX
  const [rewardURI, setRewardURI] = useState("");
  const [rewardType, setRewardType] = useState("");
  const [avax, setAvax] = useState("0");

  // loot
  const [myLoots, setMyLoots] = useState([]); // [{id, uri, image, name, description}]
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(false);

  const canWork = useMemo(() => isAddress(DUNGEON_CONTRACT) && isAddress(LOOT_CONTRACT), []);

  useEffect(() => {
    if (!canWork) {
      setStatus("❌ Invalid contract addresses. Fix DUNGEON_CONTRACT/LOOT_CONTRACT.");
      return;
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canWork]);

  async function init() {
    try {
      setStatus("⏳ Loading forge state...");
      const provider = await getProvider();
      const signer = await provider.getSigner();
      setAccount(await signer.getAddress());

      const dungeon = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, provider);

      // load config
      const cfg = await dungeon.getForgeConfig(); // [count, uri, type, modeEnum, avaxWei]
      setBurnCount(Number(cfg[0]));
      setRewardURI(cfg[1]);
      setRewardType(cfg[2]);
      setMode(Number(cfg[3]) === 0 ? "NFT" : "AVAX");
      setAvax(cfg[4] ? formatEther(cfg[4]) : "0");

      // my loot list
      const loot = new ethers.Contract(LOOT_CONTRACT, lootAbi.abi, provider);
      const ids = await loot.getTokensOfOwner(await signer.getAddress());

      const items = [];
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i].toString();
        try {
          const uri = await loot.tokenURI(id);
          const http = uri.startsWith("ipfs://") ? uri.replace("ipfs://", "https://ipfs.io/ipfs/") : uri;
          const meta = await fetch(http).then(r => r.json()).catch(() => ({}));
          const image = meta?.image?.startsWith("ipfs://")
            ? meta.image.replace("ipfs://", "https://ipfs.io/ipfs/")
            : (meta?.image || "");
          items.push({ id, uri, image, name: meta.name || `Loot #${id}`, description: meta.description || "" });
        } catch {
          items.push({ id, uri: "", image: "", name: `Loot #${id}`, description: "" });
        }
      }
      setMyLoots(items);
      setStatus("✅ Ready");
    } catch (e) {
      console.error(e);
      setStatus("❌ Failed to load: " + (e?.message || "unknown error"));
    }
  }

  function toggle(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  async function forgeNow() {
    try {
      if (selected.size < burnCount) {
        alert(`Select at least ${burnCount} loot NFTs`);
        return;
      }
      setLoading(true);
      setStatus("⛏️ Forging...");

      const ids = Array.from(selected).slice(0, burnCount).map((x) => toUint(x));
      const signer = await getSigner();
      const dungeon = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const tx = await dungeon.burnAndClaimReward(ids);
      await tx.wait();

      alert("🔥 Forge complete!");
      setSelected(new Set());
      await init(); // refresh list/config
    } catch (e) {
      console.error(e);
      alert("❌ Forge failed: " + (e?.reason || e?.message || "unknown"));
    } finally {
      setLoading(false);
      setStatus("✅ Ready");
    }
  }

  if (!canWork) {
    return (
      <div style={{ padding: 16 }}>
        <h2>🔥 Forge</h2>
        <p>❌ Invalid contract addresses. Update the constants at the top of this file.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 16 }}>
      <h2>🔥 Forge</h2>
      {status && <p style={{ opacity: 0.8, marginTop: -6 }}>{status}</p>}
      <p style={{ opacity: 0.9 }}>
        Connected as: <code>{account || "..."}</code>
      </p>

      <p style={{ opacity: 0.85 }}>
        Burn <b>{burnCount}</b> loot to claim{" "}
        {mode === "NFT" ? (
          <>an NFT (<code>{rewardType || "unknown"}</code>)</>
        ) : (
          <><b>{avax}</b> AVAX</>
        )}
        .
      </p>

      <div style={{ margin: "12px 0" }}>
        <button
          disabled={loading || selected.size < burnCount}
          className="glow-button"
          onClick={forgeNow}
        >
          {loading ? "Forging..." : `Forge Selected (${selected.size}/${burnCount})`}
        </button>
      </div>

      <div className="loot-grid">
        {myLoots.length === 0 && <p>No loot found.</p>}
        {myLoots.map((item) => (
          <div
            key={item.id}
            className={`loot-card ${selected.has(item.id) ? "selected" : ""}`}
            onClick={() => toggle(item.id)}
            title={`ID #${item.id}`}
          >
            {item.image ? (
              <img src={item.image} alt={item.name} className="loot-image" />
            ) : (
              <div className="loot-image" />
            )}
            <div className="loot-info">
              <div className="loot-title">{item.name}</div>
              <div className="loot-desc">{item.description}</div>
              <div className="loot-id">ID #{item.id}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
