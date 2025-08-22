import { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import dungeonAbi from "../abi/DungeonQuest.json";
import lootAbi from "../abi/LootNFT.json";
import "./AdminPanel.css";

// 🔧 Deployed addresses
const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

// ---------- utils ----------
const isAddress = (a) => !!a && (("isAddress" in ethers) ? ethers.isAddress(a) : ethers.utils.isAddress(a));
function getInjected(){ return window.okxwallet || window.ethereum || null; }
async function ensureConnected(p){
  try{
    if ("send" in p) await p.send("eth_requestAccounts", []);
    else if ("request" in p) await p.request({ method: "eth_requestAccounts" });
  }catch{}
}
async function getProvider(){
  const i = getInjected();
  if (!i) throw new Error("No injected wallet");
  const p = ("BrowserProvider" in ethers) ? new ethers.BrowserProvider(i) : new ethers.providers.Web3Provider(i);
  await ensureConnected(p);
  return p;
}
async function getSigner(){ const p=await getProvider(); return await p.getSigner(); }
const parseEther  = (v) => ("parseEther" in ethers ? ethers.parseEther(v || "0")  : ethers.utils.parseEther(v || "0"));
const formatEther = (v) => ("formatEther" in ethers ? ethers.formatEther(v || 0n) : ethers.utils.formatEther(v || "0"));
const addrShort = (a) => a ? `${a.slice(0,6)}…${a.slice(-4)}` : "";

export default function LootAdminPanel(){
  const [status,setStatus] = useState("");
  const [account,setAccount]=useState("");
  const [isOwner,setIsOwner]=useState(false);
  const [owner,setOwner]=useState("");
  const [contractAvax,setContractAvax]=useState("0.0");

  // Fees & rewards
  const [questPrice,setQuestPrice]=useState("");
  const [resetPrice,setResetPrice]=useState("");
  const [winReward,setWinReward]  = useState(""); // quest win AVAX

  // Loot pool
  const [lootUri,setLootUri]=useState("");
  const [lootType,setLootType]=useState("sword");
  const [lootPool,setLootPool]=useState([]);

  // Forge
  const [burnCount,setBurnCount]=useState("10");
  const [mode,setMode]=useState("NFT"); // NFT | AVAX | RANDOM
  const [rewardURI,setRewardURI]=useState("");
  const [rewardType,setRewardType]=useState("legendary_chest");
  const [avaxAmount,setAvaxAmount]=useState("");
  const [chance,setChance]=useState("30"); // % for RANDOM

  // Outcome-per-10
  const [countAvax,setCountAvax]   = useState("3");
  const [countLoot,setCountLoot]   = useState("2");
  const [countNone,setCountNone]   = useState("5");

  // Treasury UI
  const [depositAmt,setDepositAmt]     = useState(""); // AVAX
  const [withdrawAmt,setWithdrawAmt]   = useState(""); // AVAX
  const [withdrawTo,setWithdrawTo]     = useState(""); // address

  const canWork = useMemo(()=> isAddress(DUNGEON_CONTRACT) && isAddress(LOOT_CONTRACT), []);

  useEffect(()=>{ if(!canWork) { setStatus("❌ Invalid addresses"); return; } bootstrap(); },[canWork]);

  async function dq(signer=false){ const io = signer? await getSigner() : await getProvider(); return new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, io); }
  async function loot(signer=false){ const io = signer? await getSigner() : await getProvider(); return new ethers.Contract(LOOT_CONTRACT, lootAbi.abi, io); }

  function decodeCustomError(err){
    try{
      const iface = new ethers.Interface(dungeonAbi.abi);
      const data =
        err?.data?.data ||
        err?.data ||
        err?.info?.error?.data ||
        err?.info?.data ||
        err?.error?.data ||
        null;
      if (!data) return null;
      const parsed = iface.parseError(data);
      return parsed?.name ? `${parsed.name}${parsed.args?.length ? ` ${JSON.stringify(parsed.args)}` : ""}` : null;
    }catch{ return null; }
  }

  async function bootstrap(){
    try{
      setStatus("⏳ Connecting…");
      const provider = await getProvider();
      const signer = await provider.getSigner();
      const addr = await signer.getAddress();
      setAccount(addr);

      const d = await dq();
      const o = await d.owner();
      setOwner(o);
      setIsOwner(o.toLowerCase() === addr.toLowerCase());

      // fees & rewards
      try {
        setQuestPrice(formatEther(await d.questFee()));
        setResetPrice(formatEther(await d.resetFee()));
        setWinReward(formatEther(await d.questWinAmount()));
      } catch {}

      // loot pool
      try { setLootPool(await d.getLootPool()); } catch { setLootPool([]); }

      // forge config
      try {
        const cfg = await d.getForgeConfig();
        setBurnCount(cfg[0].toString());
        setRewardURI(cfg[1]);
        setRewardType(cfg[2]);
        const m = Number(cfg[3]); setMode(m===0?"NFT": m===1?"AVAX":"RANDOM");
        setAvaxAmount(cfg[4] ? formatEther(cfg[4]) : "");
        setChance((cfg[5] ?? 0).toString());
      } catch {}

      // outcome-per-10
      try {
        const oc = await d.outcomePer10();
        setCountAvax(String(Number(oc[0] ?? 0)));
        setCountLoot(String(Number(oc[1] ?? 0)));
        setCountNone(String(Number(oc[2] ?? 0)));
      } catch {}

      // treasury balance
      try {
        const bal = await provider.getBalance(DUNGEON_CONTRACT);
        setContractAvax(formatEther(bal));
      } catch { setContractAvax("0.0"); }

      setStatus("✅ Connected");
    }catch(e){ console.error(e); setStatus("❌ " + (e?.shortMessage || e?.message || "Failed")); }
  }

  // ---------- Fees & Rewards ----------
  async function saveQuestPrice(){
    try{
      const c=await dq(true);
      try { await c.updateQuestPrice.staticCall(parseEther(questPrice)); } catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message}`); return; }
      const tx=await c.updateQuestPrice(parseEther(questPrice));
      await tx.wait();
      setStatus("✅ Quest price updated");
      await bootstrap();
    } catch(e){ console.error(e); setStatus("❌ Failed to update quest price"); }
  }
  async function saveResetPrice(){
    try{
      const c=await dq(true);
      try { await c.updateResetPrice.staticCall(parseEther(resetPrice)); } catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message}`); return; }
      const tx=await c.updateResetPrice(parseEther(resetPrice));
      await tx.wait();
      setStatus("✅ Reset price updated");
      await bootstrap();
    } catch(e){ console.error(e); setStatus("❌ Failed to update reset price"); }
  }
  async function saveWinReward(){
    try{
      const c = await dq(true);
      try { await c.setQuestWinAmount.staticCall(parseEther(winReward || "0")); }
      catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message || "Reverted"}`); return; }
      const tx = await c.setQuestWinAmount(parseEther(winReward || "0"));
      await tx.wait();
      setStatus("✅ Quest win reward saved");
      await bootstrap();
    }catch(e){
      console.error(e);
      setStatus(`❌ Failed to save quest win reward: ${decodeCustomError(e) || e.shortMessage || e.message}`);
    }
  }

  // ---------- Loot Pool ----------
  async function addLoot(){
    try{ const c=await dq(true); const tx=await c.addLootItem(lootUri, lootType); await tx.wait(); setStatus("✅ Loot added"); setLootUri(""); setLootPool(await (await dq()).getLootPool()); }
    catch(e){ console.error(e); setStatus("❌ Failed to add loot"); }
  }
  async function removeLootByIndex(i){
    try{ const c=await dq(true); const tx=await c.removeLootItem(i); await tx.wait(); setStatus(`✅ Loot #${i} removed`); setLootPool(await (await dq()).getLootPool()); }
    catch(e){ console.error(e); setStatus("❌ Failed to remove loot"); }
  }

  // ---------- Bind LootNFT ----------
  async function bindLoot(){
    try{
      const d=await dq(true);
      const tx = await d.setLootContract(LOOT_CONTRACT);
      await tx.wait();
      setStatus("✅ Loot bound");
    }catch(e){ console.error(e); setStatus("❌ Bind failed. Tip: call LootNFT.transferOwnership(DUNGEON) first."); }
  }

  // ---------- Forge ----------
  async function saveForge(){
    try{
      const d = await dq(true);
      if (mode === "NFT"){
        try { await d.configureForgeNFT.staticCall(parseInt(burnCount||"0",10), rewardURI, rewardType); }
        catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message}`); return; }
        const tx = await d.configureForgeNFT(parseInt(burnCount||"0",10), rewardURI, rewardType);
        await tx.wait();
      } else if (mode === "AVAX"){
        try { await d.configureForgeAVAX.staticCall(parseInt(burnCount||"0",10), parseEther(avaxAmount||"0")); }
        catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message}`); return; }
        const tx = await d.configureForgeAVAX(parseInt(burnCount||"0",10), parseEther(avaxAmount||"0"));
        await tx.wait();
      } else {
        try {
          await d.configureForgeRandom.staticCall(
            parseInt(burnCount||"0",10),
            Math.min(100, Math.max(0, parseInt(chance||"0",10))),
            rewardURI,
            rewardType,
            parseEther(avaxAmount||"0")
          );
        } catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message}`); return; }
        const tx = await d.configureForgeRandom(
          parseInt(burnCount||"0",10),
          Math.min(100, Math.max(0, parseInt(chance||"0",10))),
          rewardURI,
          rewardType,
          parseEther(avaxAmount||"0")
        );
        await tx.wait();
      }
      setStatus("✅ Forge config saved");
      await bootstrap();
    }catch(e){ console.error(e); setStatus("❌ Failed to save forge config"); }
  }

  // ---------- Outcome-per-10 ----------
  const sum10 = useMemo(()=> {
    const a = Number(countAvax)||0, l = Number(countLoot)||0, n = Number(countNone)||0;
    return a + l + n;
  }, [countAvax, countLoot, countNone]);

  const pct = (x)=> ((Number(x)||0) * 10).toFixed(0) + "%"; // 10 slots = 100%

  function slotsPreview() {
    const a = Math.max(0, Math.min(10, Number(countAvax)||0));
    const l = Math.max(0, Math.min(10, Number(countLoot)||0));
    const n = Math.max(0, Math.min(10, Number(countNone)||0));
    const arr = [
      ...Array(a).fill("A"),
      ...Array(l).fill("L"),
      ...Array(n).fill("N"),
    ].slice(0,10);
    while(arr.length<10) arr.push("-");
    return arr;
  }
  const preview = slotsPreview();

  async function saveOutcomeCounts(){
    try{
      const a = Number(countAvax)||0, l = Number(countLoot)||0, n = Number(countNone)||0;
      if (a + l + n !== 10) { setStatus("❌ Counts must sum to 10"); return; }
      if (a<0 || l<0 || n<0 || a>10 || l>10 || n>10) { setStatus("❌ Counts must be between 0 and 10"); return; }

      const c = await dq(true);
      try { await c.setOutcomeCounts.staticCall(a, l, n); }
      catch (e) { setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message || "Reverted"}`); return; }

      const tx = await c.setOutcomeCounts(a,l,n);
      await tx.wait();
      setStatus("✅ Outcome counts saved");
      await bootstrap();
    }catch(e){
      console.error(e);
      setStatus(`❌ Failed to save outcome counts: ${decodeCustomError(e) || e.shortMessage || e.message}`);
    }
  }

  // ---------- Treasury ----------
  async function doDeposit(){
    try{
      const c = await dq(true);
      const val = parseEther(depositAmt || "0");
      // preflight (payable staticCall requires overrides with {value})
      try { await c.deposit.staticCall({ value: val }); }
      catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message || "Reverted"}`); return; }

      const tx = await c.deposit({ value: val });
      await tx.wait();
      setStatus(`✅ Deposited ${depositAmt} AVAX`);
      setDepositAmt("");
      await bootstrap();
    }catch(e){
      console.error(e);
      setStatus(`❌ Deposit failed: ${decodeCustomError(e) || e.shortMessage || e.message}`);
    }
  }

  async function doWithdrawTo(){
    try{
      if (!isAddress(withdrawTo)) { setStatus("❌ Invalid destination address"); return; }
      const val = parseEther(withdrawAmt || "0");
      const c = await dq(true);

      try { await c.withdrawTo.staticCall(withdrawTo, val); }
      catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message || "Reverted"}`); return; }

      const tx = await c.withdrawTo(withdrawTo, val);
      await tx.wait();
      setStatus(`✅ Withdrawn ${withdrawAmt} AVAX to ${addrShort(withdrawTo)}`);
      setWithdrawAmt(""); setWithdrawTo("");
      await bootstrap();
    }catch(e){
      console.error(e);
      setStatus(`❌ Withdraw failed: ${decodeCustomError(e) || e.shortMessage || e.message}`);
    }
  }

  async function doWithdrawAll(){
    try{
      const c = await dq(true);
      try { await c.withdrawAll.staticCall(); }
      catch(e){ setStatus(`❌ ${decodeCustomError(e) || e.shortMessage || e.message || "Reverted"}`); return; }
      const tx = await c.withdrawAll();
      await tx.wait();
      setStatus("✅ WithdrawAll executed");
      await bootstrap();
    }catch(e){
      console.error(e);
      setStatus(`❌ WithdrawAll failed: ${decodeCustomError(e) || e.shortMessage || e.message}`);
    }
  }

  // ---------- Health Check ----------
  async function runHealthCheck(){
    try{
      setStatus("🔎 Running health check…");
      const provider = await getProvider();
      const signer = await provider.getSigner();
      const d = await dq(true);

      const code = await provider.getCode(d.target);
      if (code === "0x"){ setStatus("❌ No code at DUNGEON_CONTRACT (wrong network or address)"); return; }

      try { await d.outcomePer10(); } catch {
        setStatus("❌ outcomePer10() missing → likely OLD DungeonQuest. Redeploy & update ABI/address.");
        return;
      }

      const me = await signer.getAddress();
      const o = await d.owner();
      if (o.toLowerCase() !== me.toLowerCase()){
        setStatus(`❌ OnlyOwner: Contract owner is ${addrShort(o)}, connected as ${addrShort(me)}`);
        return;
      }

      try { await d.setOutcomeCounts.staticCall(3,2,5); }
      catch (e){ setStatus(`❌ staticCall failed: ${decodeCustomError(e) || e.shortMessage || e.message || "Reverted"}`); return; }

      setStatus("✅ Health check passed.");
    }catch(e){ console.error(e); setStatus(`❌ Health check error: ${e.shortMessage || e.message}`); }
  }

  if (!isOwner) {
    return (
      <div className="admin-panel">
        <h3 className="admin-heading">🛠️ Admin Panel</h3>
        <p className="admin-status">{status || "⏳ Checking owner..."}</p>
        <p>Only the contract owner can use this panel.</p>
        <p className="hint">Owner: {owner ? addrShort(owner) : "…"}</p>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <h3 className="admin-heading">🛠️ Admin Panel</h3>
      {status && <p className="admin-status">{status}</p>}
      <p style={{opacity:.85}}>Contract balance: <b>{contractAvax}</b> AVAX</p>
      <p className="hint">Owner: {addrShort(owner)} • You: {addrShort(account)}</p>

      {/* Health Check */}
      <div className="admin-section">
        <h4>🧪 Debug / Health Check</h4>
        <button className="ghost-button" onClick={runHealthCheck}>Run Health Check</button>
      </div>

      {/* Treasury */}
      <div className="admin-section">
        <h4>🏦 Treasury</h4>
        <div className="row">
          <input
            value={depositAmt}
            onChange={e=>setDepositAmt(e.target.value)}
            placeholder="Deposit amount (AVAX, e.g. 1.0)"
          />
          <button className="glow-button" onClick={doDeposit}>⬆️ Deposit</button>
        </div>
        <div className="row" style={{marginTop:10}}>
          <input
            value={withdrawTo}
            onChange={e=>setWithdrawTo(e.target.value)}
            placeholder="Withdraw to address (0x…)"
          />
          <input
            value={withdrawAmt}
            onChange={e=>setWithdrawAmt(e.target.value)}
            placeholder="Amount in AVAX (e.g. 0.5)"
          />
          <button className="glow-button" onClick={doWithdrawTo}>⬇️ Withdraw To</button>
          <button className="ghost-button" onClick={doWithdrawAll} style={{marginLeft:8}}>💨 Withdraw All</button>
        </div>
        <p className="hint">
          <b>Deposit</b> calls <code>deposit()</code> (payable). <b>Withdraw To</b> calls <code>withdrawTo(to, amount)</code>.
          <br/>Direct transfers to the contract are also accepted via <code>receive()</code> and are logged on-chain.
        </p>
      </div>

      {/* Bind Loot */}
      <div className="admin-section">
        <h4>🔗 Bind LootNFT</h4>
        <button className="glow-button" onClick={bindLoot}>Bind {LOOT_CONTRACT.slice(0,8)}…</button>
        <p className="hint">If this reverts: from your wallet, call <code>LootNFT.transferOwnership("{DUNGEON_CONTRACT}")</code> first.</p>
      </div>

      {/* Outcome per 10 */}
      <div className="admin-section">
        <h4>🎯 Outcome Distribution (per 10 plays)</h4>

        <div className="grid-3">
          <div className="col">
            <label>AVAX Wins (0–10)</label>
            <input type="number" min="0" max="10" value={countAvax} onChange={e=>setCountAvax(e.target.value)} />
            <div className="micro">{((Number(countAvax)||0)*10).toFixed(0)}%</div>
          </div>
          <div className="col">
            <label>Loot Wins (0–10)</label>
            <input type="number" min="0" max="10" value={countLoot} onChange={e=>setCountLoot(e.target.value)} />
            <div className="micro">{((Number(countLoot)||0)*10).toFixed(0)}%</div>
          </div>
          <div className="col">
            <label>Nothing (0–10)</label>
            <input type="number" min="0" max="10" value={countNone} onChange={e=>setCountNone(e.target.value)} />
            <div className="micro">{((Number(countNone)||0)*10).toFixed(0)}%</div>
          </div>
        </div>

        <SlotsBar preview={preview} />

        <div className="micro" style={{marginTop:6}}>
          Sum: <b style={{color: sum10===10 ? "#6ee7b7" : "#fca5a5"}}>{sum10}</b> / 10
        </div>

        <button className="glow-button" disabled={sum10!==10} onClick={saveOutcomeCounts}>
          💾 Save Outcome Counts
        </button>
        <button className="ghost-button" onClick={bootstrap} style={{marginLeft:8}}>↻ Reload</button>
        <p className="hint">Enforces exact counts across each player’s 10-game cycle, order randomized on-chain.</p>
      </div>

      {/* Prices / Rewards */}
      <div className="admin-section">
        <h4>💰 Prices & Rewards</h4>
        <div className="row">
          <input value={questPrice} onChange={e=>setQuestPrice(e.target.value)} placeholder="Quest fee in AVAX (e.g. 0.05)" />
          <button className="glow-button" onClick={saveQuestPrice}>💾 Save Quest Price</button>
        </div>
        <div className="row" style={{marginTop:10}}>
          <input value={resetPrice} onChange={e=>setResetPrice(e.target.value)} placeholder="Reset fee in AVAX (e.g. 0.02)" />
          <button className="glow-button" onClick={saveResetPrice}>💾 Save Reset Price</button>
        </div>
        <div className="row" style={{marginTop:10}}>
          <input
            value={winReward}
            onChange={e=>setWinReward(e.target.value)}
            placeholder="Quest win reward in AVAX (e.g. 0.10)"
          />
          <button className="glow-button" onClick={saveWinReward}>💾 Save Win Reward</button>
        </div>
        <p className="hint">Players receive this AVAX amount on a quest win. Ensure the contract has funds.</p>
      </div>

      {/* Loot Pool */}
      <div className="admin-section">
        <h4>➕ Add Loot</h4>
        <input value={lootUri} onChange={e=>setLootUri(e.target.value)} placeholder="IPFS URI (ipfs://...)" />
        <select value={lootType} onChange={e=>setLootType(e.target.value)}>
          <option value="sword">🗡️ Sword</option><option value="axe">🪓 Axe</option>
          <option value="bow">🏹 Bow</option><option value="staff">🔮 Staff</option>
          <option value="dagger">⚔️ Dagger</option><option value="spear">🪃 Spear</option>
          <option value="shield">🛡️ Shield</option><option value="helmet">⛑️ Helmet</option>
          <option value="chestplate">🦺 Chestplate</option><option value="boots">🥾 Boots</option>
          <option value="gloves">🧤 Gloves</option><option value="leggings">🦵 Leggings</option>
          <option value="ring">💍 Ring</option><option value="amulet">📿 Amulet</option>
          <option value="cloak">🧵 Cloak</option><option value="mask">🎭 Mask</option>
          <option value="belt">🧢 Belt</option><option value="potion">🧪 Potion</option>
          <option value="scroll">📜 Scroll</option><option value="gem">💎 Gemstone</option>
          <option value="dragon_relic">🐉 Dragon Relic</option>
        </select>
        <button className="glow-button" onClick={addLoot}>➕ Add</button>
      </div>

      <div className="admin-section">
        <h4>🗑️ Loot Pool</h4>
        {lootPool.length===0 && <p>No loot configured yet.</p>}
        <ul style={{listStyle:"none",padding:0}}>
          {lootPool.map((item, index)=>(
            <li key={index} style={{marginBottom:12,borderBottom:"1px solid #555",paddingBottom:8}}>
              <div><strong>#{index}</strong> — <code>{(item.uri||"").slice(0,60)}{(item.uri||"").length>60?"...":""}</code></div>
              <div>Type: <strong>{item.lootType}</strong></div>
              <button className="glow-button" style={{marginTop:6}} onClick={()=>removeLootByIndex(index)}>❌ Remove</button>
            </li>
          ))}
        </ul>
      </div>

      {/* Forge */}
      <div className="admin-section">
        <h4>🔥 Forge Config (Burn Loot → Reward)</h4>

        <label>Mode</label>
        <select value={mode} onChange={e=>setMode(e.target.value)}>
          <option value="NFT">NFT</option>
          <option value="AVAX">AVAX</option>
          <option value="RANDOM">Random (NFT/AVAX)</option>
        </select>

        <label>Burn Count</label>
        <input type="number" min="1" value={burnCount} onChange={e=>setBurnCount(e.target.value)} />

        {(mode === "NFT" || mode === "RANDOM") && (
          <>
            <label>NFT Reward URI (ipfs://...)</label>
            <input value={rewardURI} onChange={e=>setRewardURI(e.target.value)} />
            <label>Reward Type</label>
            <input value={rewardType} onChange={e=>setRewardType(e.target.value)} placeholder="legendary_chest / skin / sword ..." />
          </>
        )}

        {(mode === "AVAX" || mode === "RANDOM") && (
          <>
            <label>AVAX amount</label>
            <input value={avaxAmount} onChange={e=>setAvaxAmount(e.target.value)} placeholder="e.g., 0.1" />
            <p className="hint">Treasury must have at least this much AVAX per claim (if AVAX chosen).</p>
          </>
        )}

        {mode === "RANDOM" && (
          <>
            <label>Chance to Pay AVAX (%)</label>
            <input type="number" min="0" max="100" value={chance} onChange={e=>setChance(e.target.value)} />
          </>
        )}

        <button className="glow-button" onClick={saveForge}>⚙️ Save Forge</button>
      </div>

      {/* Bind note */}
      <div className="admin-section">
        <h4>🔐 Ownership Note</h4>
        <p className="hint">
          To let DungeonQuest mint/burn LootNFT: from your wallet call<br/>
          <code>LootNFT.transferOwnership("{DUNGEON_CONTRACT}")</code> then click “Bind LootNFT”.
        </p>
      </div>
    </div>
  );
}

// small presentational subcomponent
function SlotsBar({ preview }){
  return (
    <div className="slot-bar" aria-label="10-slot preview">
      {preview.map((ch, i)=>(
        <span key={i} className={
          ch==="A" ? "slot slot-A" : ch==="L" ? "slot slot-L" : ch==="N" ? "slot slot-N" : "slot slot-empty"
        }>{ch}</span>
      ))}
    </div>
  );
}
