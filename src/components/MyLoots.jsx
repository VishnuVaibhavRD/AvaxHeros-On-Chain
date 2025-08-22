// src/components/MyLoots.jsx
import { useEffect, useRef, useState, useMemo } from "react";
import { ethers } from "ethers";
import dungeonAbi from "../abi/DungeonQuest.json";
import lootAbi from "../abi/LootNFT.json";
import { useWallet } from "../components/WalletContext";
import "./MyHeroes.css"; // reuses your glow-button + card styles

// ✅ Your DungeonQuest (LootNFT is fetched from it)
const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

// ---------- ethers v5/v6 + wallet helpers ----------
const isAddress = (a) =>
  !!a && (("isAddress" in ethers) ? ethers.isAddress(a) : ethers.utils.isAddress(a));

function getInjected() { return window.okxwallet || window.ethereum || null; }

async function ensureConnected(provider) {
  try {
    if ("send" in provider)      await provider.send("eth_requestAccounts", []);
    else if ("request" in provider) await provider.request({ method: "eth_requestAccounts" });
  } catch (_) {}
}

async function getProvider() {
  const inj = getInjected();
  if (!inj) throw new Error("No injected wallet (OKX/MetaMask) found");
  const provider = ("BrowserProvider" in ethers)
    ? new ethers.BrowserProvider(inj)                // v6
    : new ethers.providers.Web3Provider(inj);        // v5
  await ensureConnected(provider);
  return provider;
}
async function getSigner() { const p = await getProvider(); return await p.getSigner(); }

const formatEther = (v) =>
  "formatEther" in ethers ? ethers.formatEther(v) : ethers.utils.formatEther(v);
const toUint = (x) =>
  typeof ethers.BigNumber !== "undefined" ? ethers.BigNumber.from(x) : BigInt(x);
const ipfs = (u) => (u?.startsWith("ipfs://") ? u.replace("ipfs://", "https://ipfs.io/ipfs/") : u);
// ---------------------------------------------------

export default function MyLoots() {
  const { walletAddress, loot, setLoot } = useWallet();

  // loot & forge state
  const [status, setStatus]   = useState("");
  const [loading, setLoading] = useState(false);
  const [account, setAccount] = useState("");

  const [lootAddress, setLootAddress] = useState("");
  const unsubRef = useRef(null);

  // forge config from-chain
  const [burnCount, setBurnCount]   = useState(10);
  const [mode, setMode]             = useState("NFT");     // "NFT" | "AVAX" | "RANDOM"
  const [rewardType, setRewardType] = useState("");
  const [avax, setAvax]             = useState("0");
  const [chance, setChance]         = useState(0);         // % for RANDOM (0 if old ABI)

  // selection
  const [selected, setSelected] = useState([]); // keep order of clicks
  const [forging, setForging]   = useState(false);

  const canWork = useMemo(() => isAddress(DUNGEON_CONTRACT), []);
  const remaining = Math.max(0, burnCount - selected.length);

  useEffect(() => {
    if (!walletAddress || !canWork) return;
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletAddress, canWork]);

  async function init() {
    await fetchLootsAndConfig();
    wireTransferListener();
  }

  async function fetchLootsAndConfig() {
    try {
      setLoading(true);
      setStatus("⏳ Loading loot & forge config...");

      const provider = await getProvider();
      const signer = await provider.getSigner();
      const addr = await signer.getAddress();
      setAccount(addr);

      const dungeon = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, provider);

      // ✅ Handle both ABI shapes:
      // old:  [count, uri, type, modeEnum, avaxWei]
      // new:  [count, uri, type, modeEnum, avaxWei, chanceAVAX]
      const cfg = await dungeon.getForgeConfig();
      const tupleLen = (Array.isArray(cfg) ? cfg.length : (typeof cfg.length === "number" ? cfg.length : 0));

      const burnCountRaw = cfg[0];
      // const rewardUriRaw = cfg[1]; // not used here, but available
      const rewardTypeRaw = cfg[2];
      const modeEnumRaw   = cfg[3];
      const avaxWeiRaw    = cfg[4];
      const chanceRaw     = tupleLen >= 6 ? cfg[5] : 0; // default 0 for old ABI

      setBurnCount(Number(burnCountRaw));
      setRewardType(rewardTypeRaw);
      const m = Number(modeEnumRaw);
      setMode(m === 0 ? "NFT" : m === 1 ? "AVAX" : "RANDOM");
      setAvax(avaxWeiRaw ? formatEther(avaxWeiRaw) : "0");
      setChance(Number(chanceRaw || 0));

      // loot address + my items
      const lootAddr = await dungeon.getLootAddress();
      setLootAddress(lootAddr);

      const lootC = new ethers.Contract(lootAddr, lootAbi.abi, provider);
      const ids = await lootC.getTokensOfOwner(addr);

      const items = [];
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i].toString();
        try {
          const uri = await lootC.tokenURI(id);
          const meta = await fetch(ipfs(uri)).then((r) => r.json()).catch(() => ({}));
          items.push({
            id,
            name: meta?.name || `Loot #${id}`,
            image: ipfs(meta?.image),
            description: meta?.description || "",
          });
        } catch {
          items.push({ id, name: `Loot #${id}`, image: "", description: "" });
        }
      }
      setLoot(items);
      setStatus(items.length ? "✅ Ready" : "ℹ️ No loot found.");
      // clean selection if some ids disappeared (burned) or new set
      setSelected((prev) => prev.filter((id) => items.find((it) => it.id === id)));
    } catch (e) {
      console.error(e);
      setStatus("❌ Failed to load loot/config");
    } finally {
      setLoading(false);
    }
  }

  function wireTransferListener() {
    if (!walletAddress || !isAddress(lootAddress)) return;

    (async () => {
      try {
        const provider = await getProvider();
        const lootC = new ethers.Contract(lootAddress, lootAbi.abi, provider);

        // clear old
        if (unsubRef.current) { unsubRef.current(); unsubRef.current = null; }

        const onTransfer = (from, to) => {
          const u = walletAddress.toLowerCase();
          if (from?.toLowerCase() === u || to?.toLowerCase() === u) {
            setTimeout(fetchLootsAndConfig, 600);
          }
        };

        lootC.on("Transfer", onTransfer);
        unsubRef.current = () => lootC.off("Transfer", onTransfer);
      } catch (e) {
        console.warn("Event subscription failed:", e?.message || e);
      }
    })();
  }

  function toggle(id) {
    // if already selected, remove; else add (ordered)
    setSelected((prev) => {
      const idx = prev.indexOf(id);
      if (idx !== -1) {
        const next = prev.slice();
        next.splice(idx, 1);
        return next;
      }
      return [...prev, id];
    });
  }

  function clearSelection() {
    setSelected([]);
  }

  async function actuallyForge() {
    try {
      if (selected.length < burnCount) {
        setStatus(`⚠️ Select ${remaining} more to forge`);
        return;
      }
      setForging(true);
      setStatus("⛏️ Forging...");

      const ids = selected.slice(0, burnCount).map((x) => toUint(x));
      const signer = await getSigner();

      // ✅ ensure approval once (prevents transfer/burn reverts)
      const lootSigner = new ethers.Contract(lootAddress, lootAbi.abi, signer);
      const approved = await lootSigner.isApprovedForAll(await signer.getAddress(), DUNGEON_CONTRACT);
      if (!approved) {
        const txA = await lootSigner.setApprovalForAll(DUNGEON_CONTRACT, true);
        await txA.wait();
      }

      const dungeon = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const tx = await dungeon.burnAndClaimReward(ids);
      await tx.wait();

      clearSelection();
      await fetchLootsAndConfig();
      setStatus("🔥 Forge complete!");
    } catch (e) {
      console.error(e);
      const msg = e?.reason || e?.message || "Forge failed";
      setStatus("❌ " + msg);
      alert("❌ " + msg);
    } finally {
      setForging(false);
      setTimeout(() => setStatus("✅ Ready"), 1500);
    }
  }

  // For each card, show a tiny “#” badge to indicate selection order
  const isSelected = (id) => selected.includes(id);
  const selectedIndex = (id) => selected.indexOf(id) + 1;

  return (
    <div className="my-heroes-container">
      {/* Header / Actions */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="hero-heading">🎁 My Loot & 🔥 Forge</h2>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="glow-button" onClick={fetchLootsAndConfig}>🔄 Refresh</button>
          {selected.length > 0 && (
            <button className="glow-button" onClick={clearSelection}>🧹 Clear Selection</button>
          )}
        </div>
      </div>

      {/* Live banner: remaining items to select */}
      <div
        style={{
          marginTop: 8,
          background: "rgba(0,0,0,0.35)",
          border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: 10,
          padding: "10px 12px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12
        }}
      >
        <div style={{ fontSize: 14, opacity: 0.95 }}>
          {mode === "NFT" && (
            <>Forge: burn <b>{burnCount}</b> → <b>{rewardType || "mystery NFT"}</b></>
          )}
          {mode === "AVAX" && (
            <>Forge: burn <b>{burnCount}</b> → <b>{avax}</b> AVAX</>
          )}
          {mode === "RANDOM" && (
            <>Forge: burn <b>{burnCount}</b> → <b>{Number.isFinite(chance) ? chance : 0}% AVAX</b> or <b>NFT</b></>
          )}
          <span style={{ marginLeft: 10, opacity: 0.8 }}>
            ({selected.length}/{burnCount} selected)
          </span>
        </div>
        <div style={{ fontSize: 14 }}>
          {remaining > 0 ? (
            <span>🧩 Select <b>{remaining}</b> more</span>
          ) : (
            <span>✅ Ready to forge</span>
          )}
        </div>
        <button
          className="glow-button"
          disabled={forging || selected.length < burnCount}
          onClick={actuallyForge}
          title={selected.length < burnCount ? `Select ${remaining} more` : "Burn and claim reward"}
        >
          {forging ? "Forging..." : `Forge (${selected.length}/${burnCount})`}
        </button>
      </div>

      {status && <p className="status-text" style={{ marginTop: 8 }}>{status}</p>}
      {loading && <p>Loading...</p>}

      {/* Loot Grid */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 14 }}>
        {loot?.map((item) => (
          <div
            key={item.id}
            className={`loot-card ${isSelected(item.id) ? "selected" : ""}`}
            onClick={() => toggle(item.id)}
            title={`ID #${item.id}`}
            style={{ cursor: "pointer", position: "relative" }}
          >
            {/* small selection badge */}
            {isSelected(item.id) && (
              <div
                style={{
                  position: "absolute",
                  top: 8,
                  left: 8,
                  background: "gold",
                  color: "#000",
                  fontWeight: 800,
                  fontSize: 12,
                  borderRadius: 999,
                  padding: "2px 8px",
                  boxShadow: "0 2px 10px rgba(0,0,0,0.35)"
                }}
              >
                #{selectedIndex(item.id)}
              </div>
            )}

            {item.image ? (
              <img src={item.image} alt={item.name} className="loot-image" />
            ) : (
              <div className="loot-image" />
            )}

            <div className="loot-info">
              <h4 className="loot-name">{item.name}</h4>
              <p className="loot-desc">{item.description}</p>
              <p className="loot-id">Token ID: {item.id}</p>
              <p className="loot-id" style={{ opacity: 0.85 }}>
                {isSelected(item.id) ? "✅ Selected" : "Tap to select"}
              </p>
            </div>
          </div>
        ))}
        {!loading && (!loot || loot.length === 0) && <p>No Loot NFTs found in your wallet.</p>}
      </div>
    </div>
  );
}
