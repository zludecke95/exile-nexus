import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Home, Shield, Coins, Compass, Monitor, Smartphone, Columns, Search,
  Sparkles, Check, X, Zap, RefreshCw, Moon, Sun, AlertTriangle,
  Play, Pause, RotateCcw, Bell, Users, Crown, ShieldCheck, Download,
  Upload, Database, Wifi, WifiOff, Trash2, Save, History, GitMerge,
  Undo2, Power, HardDrive, Server, Plus, Filter, Flame, Key, Volume2,
  ShieldAlert, CheckCircle2, Clock, ArchiveRestore, FileJson, Swords
} from 'lucide-react';

// ============================================================================
// 1. CONSTANTS & STATIC GAME DATA (PATCH 1.0 / 1.0.1 CONQUERORS OF WRAECLAST)
// ============================================================================
const DB_KEY = 'exile_nexus_v21_db';

const CHARACTERS = [
  {
    id: 'shaman',
    label: 'Lv 72 Frost Wolf Shaman Druid — T1 Maps',
    name: 'Frost Wolf Shaman',
    cls: 'Druid',
    level: 72,
    accent: '#38bdf8',
    dps: 94800,
    ehp: 17400,
    weaponType: 'Talismans & Staves',
    defenseType: 'Evasion / ES',
    filterBases: ['Lunar Talisman', 'Expert Altar Robe', 'Sleek Boots', 'Sapphire Ring'],
  },
  {
    id: 'saboteur',
    label: 'Lv 84 Shadow Trap Saboteur — T12 Maps',
    name: 'Shadow Trap Saboteur',
    cls: 'Shadow',
    level: 84,
    accent: '#34d399',
    dps: 178500,
    ehp: 19200,
    weaponType: 'Daggers & Traps',
    defenseType: 'Evasion / ES',
    filterBases: ['Expert Kris', 'Hexer Robe', 'Laced Hood', 'Amethyst Ring'],
  },
  {
    id: 'tactician',
    label: 'Lv 68 Mercenary Tactician — Act 6 Cruel',
    name: 'Mercenary Tactician',
    cls: 'Mercenary',
    level: 68,
    accent: '#f59e0b',
    dps: 68400,
    ehp: 15800,
    weaponType: 'Crossbows & Banners',
    defenseType: 'Armour / Evasion',
    filterBases: ['Dyad Crossbow', 'Expert Steel Plate', 'Tower Shield', 'Ruby Ring'],
  },
];

const FILTER_STAGES = [
  { id: 'act1_3', label: 'Act 1–3', strictness: 'Regular', areaLvl: 1 },
  { id: 'act4_6', label: 'Act 4–6', strictness: 'Semi-Strict', areaLvl: 45 },
  { id: 'early_maps', label: 'Early Maps', strictness: 'Strict', areaLvl: 65 },
  { id: 't11_15', label: 'Strict T11–T15+', strictness: 'Uber-Strict', areaLvl: 78 },
];

const KEYSTONES_10 = [
  { id: 'ea', name: 'Emergency Aid', desc: 'Flasks auto-trigger at Low Life (+30% Recovery)' },
  { id: 'ti', name: 'Trarthan Ingenuity', desc: 'Traps/Mines +25% Area & Crit Multi' },
  { id: 'iw', name: 'Indomitable Will', desc: 'Stun & Slow immune while Stationary' },
  { id: 'en', name: 'Embrace the Night', desc: '+30% Evasion & Crit in Darkness/Delirium' },
  { id: 'dwd', name: 'Dance with Death (1.0)', desc: 'Parry/Heavy Stun grants +35% More Crit Dmg' },
];

const LEGACY_UNIQUES = [
  { id: 'wb', name: "Winter's Bite", slot: 'Dagger', badge: 'DO NOT DIVINE', color: 'rose', note: 'Legacy Freeze on every Crit. Divining applies the 1.0.1 once-per-enemy cap.' },
  { id: 'ig', name: 'Irongrasp (Runemastered)', slot: 'Body Armour', badge: 'SAFE TO DIVINE', color: 'emerald', note: '1 Divine Orb upgrades immediately to the +40% Runic Ward 1.0.1 buff.' },
  { id: 'bf', name: 'Birth of Fury', slot: 'Boots', badge: 'LEGACY-VALUABLE', color: 'violet', note: 'Pre-1.0 Ignite proliferation radius worth +4.5 Div collector premium.' },
  { id: 'pc', name: "Prospero's Coin", slot: 'Assassin Mods', badge: 'DO NOT DIVINE', color: 'rose', note: 'Buffed 1.0.1 Assassin pool applies to new drops only; Divine has no effect.' },
  { id: 'cj', name: "Incanter's / Cauterising Jewellery", slot: 'Rings & Amulets', badge: 'SAFE TO DIVINE', color: 'emerald', note: 'Existing high-tier elemental & spell damage rolls update via Divine Orb.' },
];

const BOSS_CALLOUTS = {
  sevira: {
    name: 'Sevira, Sovereign of Silas',
    arena: 'Sanguar Sanctuary (100% Phys)',
    steps: [
      { sec: 4, msg: 'Corrupted Blood Nova in 3s — Pop Staunching Charm!' },
      { sec: 10, msg: 'Heavy Physical Slam — Dodge Behind Sevira!' },
      { sec: 17, msg: 'Phase 2 Transition — Hold Burst & Kite Pillars!' },
    ],
  },
  ash: {
    name: 'Arbiter of Ash',
    arena: 'Burning Monolith',
    steps: [
      { sec: 4, msg: 'Flame Corridor Waves — Dash Through Safe Gap!' },
      { sec: 11, msg: 'Falling Meteor — Stand Inside Safe Circle!' },
      { sec: 18, msg: 'Ember Nova — Pop Fire Flask Now!' },
    ],
  },
  xesht: {
    name: 'Xesht, We That Are One',
    arena: 'Twisted Domain (Breach)',
    steps: [
      { sec: 4, msg: 'Falling Breach Hands — Keep Moving!' },
      { sec: 10, msg: 'Chaos Beam Barrage — Stack Behind Pillar!' },
      { sec: 16, msg: 'Rare Add Wave — Burn for Flask Charges!' },
    ],
  },
};

const SSF_FARM_TARGETS = [
  { id: 'sf1', name: 'Ingenuity Utility Belt', source: 'King in the Mist (Ritual Pinnacle)', tip: 'Defer Audience with the King via Ritual Precursor Tablets.' },
  { id: 'sf2', name: "Pale Sovereign's Demand", source: 'Sevira, Sovereign of Silas (1.0.1)', tip: 'Farm 3 Signets in T15+ Beckon Warlord maps. Bring CB Immunity.' },
  { id: 'sf3', name: 'Soul Core of Ticaba', source: 'Trial of Chaos (Rounds 7–10)', tip: 'Target Soul Core reward wagers (-50% Extra Crit Damage Taken).' },
  { id: 'sf4', name: 'Essence of the Sanguar', source: 'Crimson Wildwood Sanguar Monsters', tip: 'Guaranteed drops from Sanguar Essences & Rogue Exiles.' },
];

const PROD_CHECKLIST = [
  { id: 'pc1', title: 'Tauri v2 (Windows .exe + SQLite WAL)', detail: 'PRAGMA journal_mode=WAL; synchronous=FULL; in src-tauri/src/lib.rs', badge: 'Ready' },
  { id: 'pc2', title: 'Capacitor/Swift (iOS .ipa + Keychain)', detail: 'Native SQLite outside WebView cache + OS Keychain for tokens', badge: 'Ready' },
  { id: 'pc3', title: 'Read-Only Client.txt Compliance', detail: 'Zero memory reading, zero DLL hooks, zero automated keystrokes', badge: '100% ToS-Safe' },
  { id: 'pc4', title: 'Clipboard Sanitizer', detail: 'Strips passwords & non-PoE text before parsing or syncing', badge: 'Active' },
];

const DEFAULT_DB = {
  rev: 1,
  updatedAt: new Date().toISOString(),
  charId: 'shaman',
  oledMode: false,
  ssfMode: false,
  filterStageId: 'early_maps',
  checklist: [
    { id: 'ck1', text: 'Claim Act 1–6 Permanent Spirit (+100) & Life Boons', done: true },
    { id: 'ck2', text: 'Cap Fire, Cold & Lightning Resistances to 75%', done: true },
    { id: 'ck3', text: 'Buy backup T11 & T14 Waystones from Doryani', done: false },
    { id: 'ck4', text: 'Acquire Corrupted Blood Immunity before Sevira', done: false },
  ],
  stickyNotes: [
    { id: 'sn1', title: 'Sevira Prep', body: 'Swap to Staunching Charm before opening Sanguar Vault.', updatedAt: new Date().toISOString(), deletedAt: null },
    { id: 'sn2', title: 'Ange Guard', body: 'Double-check Divine vs Exalt before confirming listing.', updatedAt: new Date().toISOString(), deletedAt: null },
  ],
  charms: [
    { slot: 1, name: 'Staunching Charm', immunity: 'Corrupted Blood', active: true },
    { slot: 2, name: 'Thawing Charm', immunity: 'Freeze', active: true },
    { slot: 3, name: 'Stone Charm', immunity: 'Stun', active: true },
    { slot: 4, name: 'Amethyst Charm', immunity: 'Chaos', active: true },
    { slot: 5, name: 'Grounding Charm', immunity: 'Shock', active: false },
    { slot: 6, name: 'Antidote Charm', immunity: 'Bleed', active: false },
  ],
  activeKeystones: ['ea', 'iw'],
  guildLogs: [
    { id: 'gl1', member: 'Vaelor_Lead', action: 'Deposit', item: 'Divine Orb x4', time: '8m ago' },
    { id: 'gl2', member: 'Kira_Snipe', action: 'Withdraw', item: 'Sanguar Essence x6', time: '22m ago' },
  ],
  bossKeyPool: { current: 7, target: 10 },
  borrowedUniques: [
    { id: 'bu1', item: 'Headhunter', borrower: 'Kira_Snipe', days: 4, pinged: false },
    { id: 'bu2', item: "Zalatl's Ire", borrower: 'Nyx_Traps', days: 2, pinged: false },
  ],
  commander: { name: 'Commander Varric', mission: 'T15 Conquerors', secsLeft: 185, running: true, spareWaystones: 3, protectLast: true, readyLoot: null },
  sevira: { cbImmune: true, physMit: 68, signets: { eldra: true, rithva: true, laukoto: false }, vaultKey: true },
  outbox: [],
  snapshots: [],
  history: [],
};

const loadDbFromStorage = () => {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return DEFAULT_DB;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_DB, ...parsed };
  } catch {
    return DEFAULT_DB;
  }
};

// ============================================================================
// 2. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Core Persisted Database State
  const [db, setDb] = useState(loadDbFromStorage);
  const [isOffline, setIsOffline] = useState(false);
  const [conflict, setConflict] = useState(null);
  const [reloadingSplash, setReloadingSplash] = useState(false);

  // Navigation & UI State
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'windows' | 'ios'
  const [winPillar, setWinPillar] = useState('home'); // 'home' | 'build' | 'market' | 'endgame'
  const [iosTab, setIosTab] = useState('home'); // 'home' | 'notes' | 'market' | 'endgame'
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [showTombstones, setShowTombstones] = useState(false);
  const [toast, setToast] = useState(null);
  const [hapticShake, setHapticShake] = useState(false);

  // Session Timer (Synced to Dynamic Island)
  const [timerSecs, setTimerSecs] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  // Inputs & Local Simulator State
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [legacySearch, setLegacySearch] = useState('');
  const [angePrice, setAngePrice] = useState('18');
  const [angeCurrency, setAngeCurrency] = useState('Divine');
  const [angeDismissed, setAngeDismissed] = useState(false);
  const [guildAction, setGuildAction] = useState('Deposit');
  const [guildItem, setGuildItem] = useState('');
  const [snapName, setSnapName] = useState('');

  // Boss Callout Co-Pilot State
  const [bossId, setBossId] = useState('sevira');
  const [bossRunning, setBossRunning] = useState(false);
  const [bossSec, setBossSec] = useState(0);
  const [activeBossMsg, setActiveBossMsg] = useState('');
  const fileInputRef = useRef(null);

  const activeChar = useMemo(() => CHARACTERS.find((c) => c.id === db.charId) || CHARACTERS[0], [db.charId]);
  const accent = activeChar.accent;
  const activeStage = useMemo(() => FILTER_STAGES.find((s) => s.id === db.filterStageId) || FILTER_STAGES[2], [db.filterStageId]);
  const activeBoss = BOSS_CALLOUTS[bossId];

  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  // Persist to localStorage (`exile_nexus_v21_db`) on every DB change
  useEffect(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {}
  }, [db]);

  // Session Timer Tick
  useEffect(() => {
    if (!timerRunning) return;
    const iv = setInterval(() => {
      setTimerSecs((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(iv);
  }, [timerRunning]);

  // Atlas Commander Countdown Tick
  useEffect(() => {
    const iv = setInterval(() => {
      setDb((prev) => {
        if (!prev.commander.running) return prev;
        if (prev.commander.secsLeft <= 1) {
          return {
            ...prev,
            commander: { ...prev.commander, secsLeft: 0, running: false, readyLoot: '1 Divine Orb, 14 Exalted, 1 Signet' },
          };
        }
        return { ...prev, commander: { ...prev.commander, secsLeft: prev.commander.secsLeft - 1 } };
      });
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  // Boss Callout Co-Pilot Tick
  useEffect(() => {
    if (!bossRunning) return;
    const iv = setInterval(() => {
      setBossSec((prev) => {
        const next = prev >= 22 ? 0 : prev + 1;
        const step = activeBoss.steps.find((s) => s.sec === next);
        if (step) setActiveBossMsg(step.msg);
        return next;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [bossRunning, activeBoss]);

  // Core Durable Mutation Helper
  const mutateDb = useCallback((label, source, updater) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      // Save lightweight undo snapshot (excluding history/snapshots to avoid bloat)
      const { history, snapshots, ...corePrev } = prev;
      const nextHistory = [{ rev: prev.rev, label, data: corePrev }, ...history.slice(0, 11)];
      const nextCore = updater(prev, now);
      const nextRev = prev.rev + 1;
      const nextOutbox = isOffline
        ? [{ id: `ob_${Date.now()}_${Math.random()}`, rev: nextRev, source, label, at: now }, ...prev.outbox]
        : prev.outbox;
      return {
        ...nextCore,
        rev: nextRev,
        updatedAt: now,
        outbox: nextOutbox,
        snapshots,
        history: nextHistory,
      };
    });
  }, [isOffline]);

  // ============================================================================
  // 3. SYNC & DURABILITY ACTIONS
  // ============================================================================
  const toggleOffline = () => {
    if (isOffline) {
      setIsOffline(false);
      if (db.outbox.length > 0) {
        const count = db.outbox.length;
        setDb((prev) => ({ ...prev, outbox: [], updatedAt: new Date().toISOString() }));
        notify(`Reconnected! Flushed ${count} queued mutation(s).`);
      } else {
        notify('Back Online — Sync Engine connected.');
      }
    } else {
      setIsOffline(true);
      notify('Offline Mode ON — Edits will queue in Outbox.');
    }
  };

  const flushOutboxManually = () => {
    if (isOffline) return notify('Reconnect first to flush the Outbox.');
    if (db.outbox.length === 0) return notify('Outbox is already empty.');
    const n = db.outbox.length;
    setDb((p) => ({ ...p, outbox: [], updatedAt: new Date().toISOString() }));
    notify(`Flushed ${n} queued change(s) cleanly.`);
  };

  const undoLastWrite = () => {
    if (db.history.length === 0) return notify('Nothing in Undo history.');
    const [latest, ...rest] = db.history;
    setDb((prev) => ({
      ...prev,
      ...latest.data,
      rev: prev.rev + 1,
      updatedAt: new Date().toISOString(),
      history: rest,
    }));
    notify(`Undid "${latest.label}" — restored rev #${latest.rev}.`);
  };

  const saveNamedSnapshot = () => {
    const label = snapName.trim() || `Snapshot rev #${db.rev}`;
    const { history, snapshots, ...coreData } = db;
    const snap = { id: `snap_${Date.now()}`, label, rev: db.rev, at: new Date().toISOString(), data: coreData };
    setDb((prev) => ({ ...prev, snapshots: [snap, ...prev.snapshots.slice(0, 7)] }));
    setSnapName('');
    notify(`Saved Snapshot: "${label}"`);
  };

  const restoreSnapshot = (snap) => {
    setDb((prev) => ({
      ...prev,
      ...snap.data,
      rev: prev.rev + 1,
      updatedAt: new Date().toISOString(),
    }));
    notify(`Restored Snapshot "${snap.label}"`);
  };

  const downloadJsonBackup = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
    a.download = `exile-nexus-v21-backup-rev${db.rev}.json`;
    a.click();
    notify('Downloaded full air-gapped .json backup!');
  };

  const handleRestoreJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        setDb({ ...DEFAULT_DB, ...parsed, rev: (parsed.rev || db.rev) + 1, updatedAt: new Date().toISOString() });
        notify('Restored database from .json backup!');
      } catch {
        notify('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const simulateCloseAndReopen = () => {
    setSyncModalOpen(false);
    setReloadingSplash(true);
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {}
    setTimeout(() => {
      const fresh = loadDbFromStorage();
      setDb(fresh);
      setReloadingSplash(false);
      notify(`Re-hydrated rev #${fresh.rev} from localStorage (${DB_KEY}) — Zero data loss!`);
    }, 900);
  };

  const simulateConflict = () => {
    setConflict({
      field: 'Sticky Note: "Sevira Prep"',
      winText: 'Swap to Staunching Charm + 100% Phys Mitigation (Windows)',
      iosText: 'Swap to Staunching + Stone Charm + Amethyst Flask (iOS)',
    });
    notify('Simulated Windows vs. iOS edit conflict!');
  };

  const resolveConflict = (choice) => {
    if (!conflict) return;
    const merged = choice === 'win' ? conflict.winText : choice === 'ios' ? conflict.iosText : `${conflict.winText} | ${conflict.iosText}`;
    mutateDb(`Resolved Conflict (${choice.toUpperCase()})`, 'Sync Engine', (prev, now) => ({
      ...prev,
      stickyNotes: prev.stickyNotes.map((n, idx) => idx === 0 ? { ...n, body: merged, updatedAt: now } : n),
    }));
    setConflict(null);
    notify(`Conflict resolved (${choice.toUpperCase()})!`);
  };

  // ============================================================================
  // 4. FEATURE HELPERS
  // ============================================================================
  const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const activeNotes = useMemo(() => db.stickyNotes.filter((n) => !n.deletedAt), [db.stickyNotes]);
  const deletedNotes = useMemo(() => db.stickyNotes.filter((n) => Boolean(n.deletedAt)), [db.stickyNotes]);
  const checklistPct = useMemo(() => Math.round((db.checklist.filter((c) => c.done).length / Math.max(1, db.checklist.length)) * 100), [db.checklist]);

  // Auto-Loot Filter Generator
  const downloadAutoFilter = () => {
    const bases = activeChar.filterBases.map((b) => `"${b}"`).join(' ');
    const code = `# Exile Nexus v21 Auto-Loot Filter\n# Character: ${activeChar.name} (${activeChar.cls})\n# Stage: ${activeStage.label} (${activeStage.strictness})\n\nShow\n  Class "Currency"\n  BaseType "Divine Orb" "Mirror of Kalandra" "Omen of Whittling"\n  SetFontSize 45\n  PlayEffect Red\n\nShow\n  BaseType ${bases}\n  AreaLevel >= ${activeStage.areaLvl}\n  SetFontSize 38\n  PlayEffect Cyan\n\nHide\n  Rarity Normal Magic\n`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    a.download = `${activeChar.name.replace(/\s+/g, '_')}_${activeStage.strictness}.filter`;
    a.click();
    notify(`Downloaded ${activeStage.strictness} .filter for ${activeChar.name}!`);
  };

  // Ange Anti-Misprice Check (Market Value: 18 Div)
  const angeAlert = useMemo(() => {
    if (angeDismissed) return false;
    const val = Number(angePrice) || 0;
    const inDiv = angeCurrency === 'Divine' ? val : val / 130;
    return inDiv < 13.5; // >25% below 18 Div market value
  }, [angePrice, angeCurrency, angeDismissed]);

  const triggerHapticPing = () => {
    setHapticShake(true);
    try { navigator.vibrate?.([50, 40, 50]); } catch {}
    setTimeout(() => setHapticShake(false), 600);
    notify('iPhone Taptic Engine Ping triggered!');
  };

  // Sync Health Pill State
  const syncPill = conflict
    ? { label: 'Conflict Detected', cls: 'bg-rose-500/20 border-rose-500/50 text-rose-300', dot: 'bg-rose-400 animate-ping' }
    : isOffline
    ? { label: `Offline • ${db.outbox.length} Queued`, cls: 'bg-amber-500/20 border-amber-500/50 text-amber-300', dot: 'bg-amber-400' }
    : { label: 'Synced', cls: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300', dot: 'bg-emerald-400' };

  // Theme Tokens (Obsidian Smoked Glass vs Pure-Black OLED)
  const T = db.oledMode
    ? { root: 'bg-black text-zinc-100', header: 'bg-black border-b border-zinc-800', card: 'bg-black border border-zinc-800', sub: 'bg-zinc-950 border border-zinc-800', phone: 'bg-black' }
    : { root: 'bg-zinc-950 text-zinc-100', header: 'bg-zinc-950/90 backdrop-blur-xl border-b border-zinc-800/80', card: 'bg-zinc-900/75 backdrop-blur-xl border border-zinc-800/80', sub: 'bg-zinc-950/60 border border-zinc-800/70', phone: 'bg-zinc-950' };

  // ============================================================================
  // 5. WINDOWS 4 CLEAN PILLARS
  // ============================================================================
  const renderHomePillar = () => (
    <div className="space-y-5">
      {/* Character Selector & Session Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-7 rounded-3xl p-5 space-y-4 ${T.card}`}>
          <div className="flex flex-wrap justify-between items-start gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>Active Character</div>
              <h2 className="text-xl font-bold text-white mt-0.5">{activeChar.name}</h2>
              <p className="text-xs text-zinc-400">{activeChar.weaponType} • {activeChar.defenseType}</p>
            </div>
            <div className="text-right font-mono text-xs">
              <div className="text-white font-bold">{activeChar.dps.toLocaleString()} DPS</div>
              <div className="text-emerald-400 font-bold">{activeChar.ehp.toLocaleString()} EHP</div>
            </div>
          </div>
          <select
            value={db.charId}
            onChange={(e) => mutateDb('Switch Character', 'Windows', (p) => ({ ...p, charId: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-700 text-xs font-semibold text-white"
          >
            {CHARACTERS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>

        {/* Synced Session Timer */}
        <div className={`lg:col-span-5 rounded-3xl p-5 flex flex-col justify-between space-y-3 ${T.card}`}>
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold uppercase text-zinc-300 flex items-center gap-1.5"><Clock className="w-4 h-4" style={{ color: accent }} /> Synced Session Timer</span>
            <span className="text-[10px] text-zinc-400">Live on Dynamic Island</span>
          </div>
          <div className="text-center text-4xl font-mono font-black text-white">{formatTime(timerSecs)}</div>
          <div className="flex gap-2">
            <button onClick={() => setTimerRunning((r) => !r)} className="flex-1 py-2 rounded-xl text-black font-bold text-xs flex items-center justify-center gap-1.5" style={{ backgroundColor: accent }}>
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />} {timerRunning ? 'Pause' : 'Start'}
            </button>
            <button onClick={() => { setTimerRunning(false); setTimerSecs(300); }} className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      {/* Living Campaign & Endgame Co-Pilot Checklist */}
      <div className={`rounded-3xl p-5 space-y-3.5 ${T.card}`}>
        <div className="flex justify-between items-center text-xs font-bold">
          <span className="text-white uppercase">Living Campaign & Endgame Co-Pilot Checklist</span>
          <span className="font-mono" style={{ color: accent }}>{checklistPct}% Complete</span>
        </div>
        <div className="h-2 rounded-full bg-black overflow-hidden border border-zinc-800">
          <div className="h-full transition-all duration-300" style={{ width: `${checklistPct}%`, backgroundColor: accent }} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {db.checklist.map((item) => (
            <label key={item.id} className={`p-3 rounded-2xl flex items-center gap-2.5 cursor-pointer text-xs ${T.sub}`}>
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => mutateDb(`Toggle Task: ${item.text.slice(0, 16)}`, 'Windows', (p) => ({
                  ...p,
                  checklist: p.checklist.map((c) => c.id === item.id ? { ...c, done: !c.done } : c),
                }))}
                style={{ accentColor: accent }}
              />
              <span className={item.done ? 'line-through text-zinc-500' : 'text-zinc-100 font-medium'}>{item.text}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Synced Sticky Notes with Tombstone Soft-Delete & Restore */}
      <div className={`rounded-3xl p-5 space-y-3.5 ${T.card}`}>
        <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
          <span className="font-bold uppercase text-white">Synced Sticky Notes (Tombstone-Protected)</span>
          <button onClick={() => setShowTombstones((v) => !v)} className={`px-2.5 py-1 rounded-xl font-bold text-[11px] ${showTombstones ? 'bg-amber-500/20 text-amber-300' : 'bg-zinc-800 text-zinc-400'}`}>
            {showTombstones ? 'Hide' : 'Show'} Tombstones ({deletedNotes.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 text-xs">
          <input type="text" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Title..." className="sm:w-1/4 px-3 py-2 rounded-xl bg-black/60 border border-zinc-700 text-white" />
          <input type="text" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Write a persistent note (syncs to iOS)..." className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-zinc-700 text-white" />
          <button
            onClick={() => {
              if (!noteBody.trim()) return;
              mutateDb('Add Sticky Note', 'Windows', (p, now) => ({
                ...p,
                stickyNotes: [{ id: `sn_${Date.now()}`, title: noteTitle.trim() || 'Quick Note', body: noteBody.trim(), updatedAt: now, deletedAt: null }, ...p.stickyNotes],
              }));
              setNoteTitle('');
              setNoteBody('');
              notify('Saved Sticky Note!');
            }}
            className="px-4 py-2 rounded-xl text-black font-bold flex items-center justify-center gap-1"
            style={{ backgroundColor: accent }}
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {activeNotes.map((n) => (
            <div key={n.id} className={`p-3.5 rounded-2xl flex justify-between items-start gap-2 text-xs ${T.sub}`}>
              <div>
                <div className="font-bold text-white">{n.title}</div>
                <p className="text-[11px] text-zinc-400 mt-0.5">{n.body}</p>
              </div>
              <button
                onClick={() => {
                  mutateDb(`Soft-Delete Note: ${n.title}`, 'Windows', (p, now) => ({
                    ...p,
                    stickyNotes: p.stickyNotes.map((x) => x.id === n.id ? { ...x, deletedAt: now, updatedAt: now } : x),
                  }));
                  notify('Moved note to Tombstones (recoverable).');
                }}
                className="text-zinc-500 hover:text-rose-400"
                title="Soft Delete (Tombstone)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {showTombstones && deletedNotes.length > 0 && (
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <div className="text-[10px] uppercase font-bold text-amber-400">Soft-Deleted Tombstones</div>
            {deletedNotes.map((n) => (
              <div key={n.id} className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex justify-between items-center gap-2 text-xs">
                <div className="truncate"><span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold mr-2">TOMBSTONE</span><span className="line-through text-zinc-400">{n.title}: {n.body}</span></div>
                <div className="flex gap-1.5 shrink-0">
                  <button onClick={() => mutateDb(`Restore Note: ${n.title}`, 'Windows', (p, now) => ({ ...p, stickyNotes: p.stickyNotes.map((x) => x.id === n.id ? { ...x, deletedAt: null, updatedAt: now } : x) }))} className="px-2 py-1 rounded-lg bg-emerald-500 text-black font-bold text-[10px] flex items-center gap-1"><ArchiveRestore className="w-3 h-3" /> Restore</button>
                  <button onClick={() => mutateDb(`Purge Note: ${n.title}`, 'Windows', (p) => ({ ...p, stickyNotes: p.stickyNotes.filter((x) => x.id !== n.id) }))} className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold text-[10px]">Purge</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderBuildPillar = () => (
    <div className="space-y-5">
      {/* Build-Driven Auto-Loot Filter */}
      <div className={`rounded-3xl p-5 space-y-4 ${T.card}`}>
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5"><Filter className="w-4 h-4" style={{ color: accent }} /> Build-Driven Auto-Loot Filter</h2>
            <p className="text-xs text-zinc-400">Tailored to {activeChar.name}: {activeChar.filterBases.join(', ')}</p>
          </div>
          <button onClick={downloadAutoFilter} className="px-4 py-2 rounded-xl text-black font-bold text-xs flex items-center gap-1.5" style={{ backgroundColor: accent }}>
            <Download className="w-3.5 h-3.5" /> Download .filter
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {FILTER_STAGES.map((st) => (
            <button
              key={st.id}
              onClick={() => mutateDb(`Filter Stage: ${st.label}`, 'Windows', (p) => ({ ...p, filterStageId: st.id }))}
              className={`p-2.5 rounded-2xl text-left border text-xs transition-all ${db.filterStageId === st.id ? 'text-black border-transparent font-bold' : `${T.sub} text-zinc-300`}`}
              style={db.filterStageId === st.id ? { backgroundColor: accent } : {}}
            >
              <div>{st.label}</div>
              <div className={`text-[10px] font-mono ${db.filterStageId === st.id ? 'text-black/75' : 'text-zinc-500'}`}>{st.strictness}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Patch 1.0 Character Sheet: 6 Charm Slots + 1.0 Keystones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-6 rounded-3xl p-5 space-y-3 ${T.card}`}>
          <div className="flex justify-between text-xs font-bold"><span className="text-white uppercase">6 Charm Slots (Patch 1.0)</span><span className="font-mono text-emerald-400">{db.charms.filter((c) => c.active).length}/6 Active</span></div>
          <div className="grid grid-cols-2 gap-2">
            {db.charms.map((ch) => (
              <button
                key={ch.slot}
                onClick={() => mutateDb(`Toggle Charm ${ch.slot}`, 'Windows', (p) => ({ ...p, charms: p.charms.map((x) => x.slot === ch.slot ? { ...x, active: !x.active } : x) }))}
                className={`p-2.5 rounded-xl border text-left text-xs ${ch.active ? 'bg-zinc-800/80 border-zinc-600 text-white' : `${T.sub} opacity-50 text-zinc-500`}`}
              >
                <div className="text-[10px] font-bold" style={{ color: ch.active ? accent : '#71717a' }}>Slot {ch.slot} • {ch.immunity}</div>
                <div className="font-semibold truncate">{ch.name}</div>
              </button>
            ))}
          </div>
        </div>

        <div className={`lg:col-span-6 rounded-3xl p-5 space-y-3 ${T.card}`}>
          <div className="text-xs font-bold uppercase text-white">Patch 1.0 Keystones</div>
          <div className="space-y-2">
            {KEYSTONES_10.map((k) => {
              const on = db.activeKeystones.includes(k.id);
              return (
                <button
                  key={k.id}
                  onClick={() => mutateDb(`Toggle Keystone: ${k.name}`, 'Windows', (p) => ({ ...p, activeKeystones: on ? p.activeKeystones.filter((x) => x !== k.id) : [...p.activeKeystones, k.id] }))}
                  className={`w-full p-2.5 rounded-xl border text-left text-xs ${on ? 'bg-zinc-800/80 text-white' : `${T.sub} text-zinc-400`}`}
                  style={on ? { borderColor: accent } : {}}
                >
                  <div className="font-bold">{k.name}</div>
                  <div className="text-[10px] text-zinc-400">{k.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legacy vs. Divine-Updatable Unique Checker */}
      <div className={`rounded-3xl p-5 space-y-3.5 ${T.card}`}>
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="text-xs font-bold uppercase text-white">Legacy vs. Divine-Updatable Unique Checker (1.0.1)</div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2" />
            <input type="text" value={legacySearch} onChange={(e) => setLegacySearch(e.target.value)} placeholder="Search unique..." className="pl-8 pr-3 py-1.5 rounded-xl bg-black/60 border border-zinc-700 text-xs text-white" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {LEGACY_UNIQUES.filter((u) => u.name.toLowerCase().includes(legacySearch.toLowerCase()) || u.slot.toLowerCase().includes(legacySearch.toLowerCase())).map((u) => {
            const cls = u.color === 'emerald' ? 'bg-emerald-500/20 text-emerald-400' : u.color === 'rose' ? 'bg-rose-500/20 text-rose-400' : 'bg-violet-500/20 text-violet-300';
            return (
              <div key={u.id} className={`p-3 rounded-2xl space-y-1 text-xs ${T.sub}`}>
                <div className="flex justify-between items-center gap-2">
                  <strong className="text-white">{u.name}</strong>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black shrink-0 ${cls}`}>{u.badge}</span>
                </div>
                <div className="text-[11px] text-zinc-400">{u.note}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderMarketPillar = () => {
    if (db.ssfMode) {
      return (
        <div className={`rounded-3xl p-5 space-y-4 ${T.card}`}>
          <div>
            <div className="text-xs font-bold uppercase" style={{ color: accent }}>SSF Mode Enabled</div>
            <h2 className="text-base font-bold text-white">SSF Target-Farm Drop Directory</h2>
            <p className="text-xs text-zinc-400">Trade & Ange Merchant tools hidden. Focus on deterministic self-farmed upgrades.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SSF_FARM_TARGETS.map((t) => (
              <div key={t.id} className={`p-4 rounded-2xl space-y-1 text-xs ${T.sub}`}>
                <div className="font-bold text-white">{t.name}</div>
                <div className="text-emerald-400 font-semibold">Source: {t.source}</div>
                <div className="text-[11px] text-zinc-400">{t.tip}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {/* Ange Merchant Tab Anti-Misprice Shield */}
        <div className={`rounded-3xl p-5 space-y-4 ${T.card}`}>
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Ange Merchant Tab — Anti-Misprice Shield</h2>
              <p className="text-xs text-zinc-400">Item: <strong className="text-white">Ghoul Caress (iLvl 82)</strong> • Market Value: <strong className="font-mono text-emerald-400">18.0 Div</strong></p>
            </div>
            <button
              onClick={() => { setAngePrice('18'); setAngeCurrency('Exalt'); setAngeDismissed(false); notify('Simulated CTRL+RMB 18 Exalt typo!'); }}
              className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-300 font-bold text-xs flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Simulate CTRL+RMB Last-Price Trap
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <input type="number" value={angePrice} onChange={(e) => { setAngePrice(e.target.value); setAngeDismissed(false); }} className="px-3 py-2 rounded-xl bg-black/60 border border-zinc-700 font-mono text-white" />
            <select value={angeCurrency} onChange={(e) => { setAngeCurrency(e.target.value); setAngeDismissed(false); }} className="px-3 py-2 rounded-xl bg-black/60 border border-zinc-700 text-white">
              <option>Divine</option><option>Exalt</option>
            </select>
          </div>

          {angeAlert ? (
            <div className="p-4 rounded-2xl bg-rose-950/60 border-2 border-rose-500 space-y-2.5 text-xs">
              <div className="font-black text-rose-300 uppercase flex items-center gap-1.5"><ShieldAlert className="w-4 h-4" /> MISPRICE SHIELD INTERCEPTED!</div>
              <p className="text-rose-100">Listing an <strong>18.0 Div</strong> item for <strong>{angePrice} {angeCurrency}</strong> will get sniped during Ange's lock cooldown!</p>
              <div className="flex gap-2">
                <button onClick={() => { setAngePrice('18'); setAngeCurrency('Divine'); notify('Fixed to 18 Divine!'); }} className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-black font-black">Fix to 18 Div</button>
                <button onClick={() => setAngeDismissed(true)} className="px-3.5 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 font-bold">Override</button>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-300 font-semibold">✓ Price within safe market range — Safe to list in Ange Tab.</div>
          )}
        </div>

        {/* Guild Stash Ledger (Persistent) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-7 rounded-3xl p-5 space-y-3 ${T.card}`}>
            <div className="flex justify-between items-center text-xs font-bold">
              <span className="text-white uppercase">Guild Stash Ledger (Persistent)</span>
              <span className="font-mono" style={{ color: accent }}>Boss Keys: {db.bossKeyPool.current}/{db.bossKeyPool.target}</span>
            </div>
            <div className="flex gap-2 text-xs">
              <select value={guildAction} onChange={(e) => setGuildAction(e.target.value)} className="px-2.5 py-1.5 rounded-xl bg-black/60 border border-zinc-700 text-white"><option>Deposit</option><option>Withdraw</option></select>
              <input type="text" value={guildItem} onChange={(e) => setGuildItem(e.target.value)} placeholder="Item & qty (e.g., Divine Orb x2)..." className="flex-1 px-3 py-1.5 rounded-xl bg-black/60 border border-zinc-700 text-white" />
              <button onClick={() => {
                if (!guildItem.trim()) return;
                mutateDb(`Guild ${guildAction}: ${guildItem}`, 'Windows', (p) => ({
                  ...p,
                  guildLogs: [{ id: `gl_${Date.now()}`, member: activeChar.name, action: guildAction, item: guildItem.trim(), time: 'Just now' }, ...p.guildLogs],
                }));
                setGuildItem('');
                notify('Logged to Guild Stash Ledger!');
              }} className="px-3.5 py-1.5 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Log</button>
            </div>
            <div className="space-y-1.5">
              {db.guildLogs.map((l) => (
                <div key={l.id} className={`p-2.5 rounded-xl flex justify-between text-xs ${T.sub}`}>
                  <span><strong className={l.action === 'Deposit' ? 'text-emerald-400 mr-2' : 'text-rose-400 mr-2'}>{l.action}</strong><strong className="text-white">{l.item}</strong> <span className="text-zinc-500">({l.member})</span></span>
                  <span className="text-[10px] font-mono text-zinc-500">{l.time}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={`lg:col-span-5 rounded-3xl p-5 space-y-3 ${T.card}`}>
            <div className="text-xs font-bold uppercase text-amber-400">Borrowed Guild Uniques</div>
            {db.borrowedUniques.map((b) => (
              <div key={b.id} className={`p-3 rounded-2xl flex justify-between items-center text-xs ${T.sub}`}>
                <div><div className="font-bold text-white">{b.item}</div><div className="text-[10px] text-zinc-400">{b.borrower} • {b.days}d out</div></div>
                <button
                  onClick={() => {
                    mutateDb(`Ping Borrower: ${b.borrower}`, 'Windows', (p) => ({
                      ...p,
                      borrowedUniques: p.borrowedUniques.map((x) => x.id === b.id ? { ...x, pinged: true } : x),
                    }));
                    notify(`Sent return reminder to ${b.borrower}!`);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${b.pinged ? 'bg-emerald-500/20 text-emerald-400' : 'text-black'}`}
                  style={!b.pinged ? { backgroundColor: accent } : {}}
                >
                  {b.pinged ? 'Pinged ✓' : 'Ping Return'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderEndgamePillar = () => (
    <div className="space-y-5">
      {/* Real-Time Atlas Commander Dispatch */}
      <div className={`rounded-3xl p-5 space-y-4 ${T.card}`}>
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">Real-Time Atlas Commander Dispatch</h2>
            <p className="text-xs text-zinc-400">{db.commander.name} • {db.commander.mission} • Spare Waystones: <strong className="font-mono text-white">{db.commander.spareWaystones}</strong></p>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-emerald-300 cursor-pointer">
            <input type="checkbox" checked={db.commander.protectLast} onChange={() => mutateDb('Toggle Protect Last Waystone', 'Windows', (p) => ({ ...p, commander: { ...p.commander, protectLast: !p.commander.protectLast } }))} className="accent-emerald-400" />
            Protect My Last Waystone
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-black/50 border border-zinc-800">
          <div className="text-2xl font-mono font-black" style={{ color: accent }}>
            {db.commander.running ? formatTime(db.commander.secsLeft) : db.commander.readyLoot ? 'LOOT READY' : 'IDLE'}
          </div>
          <div className="flex gap-2 text-xs">
            {db.commander.running ? (
              <button onClick={() => setDb((p) => ({ ...p, commander: { ...p.commander, secsLeft: 1 } }))} className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold">Fast-Forward Return</button>
            ) : db.commander.readyLoot ? (
              <button onClick={() => { mutateDb('Claim Commander Loot', 'Windows', (p) => ({ ...p, commander: { ...p.commander, readyLoot: null } })); notify('Claimed Commander Loot Cache!'); }} className="px-4 py-2 rounded-xl text-black font-black" style={{ backgroundColor: accent }}>Claim ({db.commander.readyLoot})</button>
            ) : (
              <button
                onClick={() => {
                  if (db.commander.protectLast && db.commander.spareWaystones <= 1) return notify('Blocked: Protect My Last Waystone is ON!');
                  mutateDb('Dispatch Commander', 'Windows', (p) => ({ ...p, commander: { ...p.commander, spareWaystones: Math.max(0, p.commander.spareWaystones - 1), secsLeft: 240, running: true, readyLoot: null } }));
                  notify('Dispatched Commander Varric!');
                }}
                className="px-4 py-2 rounded-xl text-black font-black"
                style={{ backgroundColor: accent }}
              >
                Dispatch (1 Waystone)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Patch 1.0.1 Sevira Readiness + Boss Callout Co-Pilot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-6 rounded-3xl p-5 space-y-3 ${T.card}`}>
          <div className="text-xs font-bold uppercase text-rose-400 flex items-center gap-1.5"><Crown className="w-4 h-4" /> Patch 1.0.1 Sevira & Sanguar Readiness</div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className={`p-2.5 rounded-xl flex items-center gap-2 cursor-pointer ${T.sub}`}>
              <input type="checkbox" checked={db.sevira.cbImmune} onChange={() => mutateDb('Toggle CB Immunity', 'Windows', (p) => ({ ...p, sevira: { ...p.sevira, cbImmune: !p.sevira.cbImmune } }))} className="accent-emerald-400" />
              <span>CB Immunity</span>
            </label>
            <label className={`p-2.5 rounded-xl flex items-center gap-2 cursor-pointer ${T.sub}`}>
              <input type="checkbox" checked={db.sevira.vaultKey} onChange={() => mutateDb('Toggle Sanguar Key', 'Windows', (p) => ({ ...p, sevira: { ...p.sevira, vaultKey: !p.sevira.vaultKey } }))} className="accent-emerald-400" />
              <span>Sanguar Vault Key</span>
            </label>
          </div>
          <div className="text-[11px] text-zinc-400">3 Signets (T15+ Beckon Warlord):</div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {['eldra', 'rithva', 'laukoto'].map((k) => (
              <label key={k} className={`p-2 rounded-xl flex items-center gap-1.5 capitalize cursor-pointer ${T.sub}`}>
                <input type="checkbox" checked={db.sevira.signets[k]} onChange={() => mutateDb(`Toggle Signet ${k}`, 'Windows', (p) => ({ ...p, sevira: { ...p.sevira, signets: { ...p.sevira.signets, [k]: !p.sevira.signets[k] } } }))} className="accent-emerald-400" />
                <span>{k}</span>
              </label>
            ))}
          </div>
        </div>

        <div className={`lg:col-span-6 rounded-3xl p-5 space-y-3 ${T.card}`}>
          <div className="flex justify-between items-center text-xs font-bold">
            <span className="text-white uppercase flex items-center gap-1.5"><Volume2 className="w-4 h-4" style={{ color: accent }} /> Boss Callout Co-Pilot</span>
            <span className="font-mono text-white">{bossSec}s</span>
          </div>
          <div className="flex gap-1.5 text-xs">
            {Object.entries(BOSS_CALLOUTS).map(([id, b]) => (
              <button key={id} onClick={() => { setBossId(id); setBossRunning(false); setBossSec(0); setActiveBossMsg(''); }} className={`px-2.5 py-1 rounded-xl font-bold ${bossId === id ? 'text-black' : 'bg-zinc-800 text-zinc-400'}`} style={bossId === id ? { backgroundColor: accent } : {}}>{b.name.split(',')[0]}</button>
            ))}
          </div>
          <button onClick={() => setBossRunning((r) => !r)} className="w-full py-2 rounded-xl text-black font-black text-xs" style={{ backgroundColor: accent }}>
            {bossRunning ? 'Pause Encounter' : `Start ${activeBoss.name.split(',')[0]} Callouts`}
          </button>
          {activeBossMsg && <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-xs font-bold text-rose-200 animate-pulse">🔊 {activeBossMsg}</div>}
        </div>
      </div>
    </div>
  );

  // ============================================================================
  // 6. iOS MOBILE COMPANION (iPhone 16 Pro Max Frame + Dynamic Island)
  // ============================================================================
  const renderIosPhone = () => {
    const islandText = conflict
      ? 'CONFLICT!'
      : isOffline
      ? `OFFLINE (${db.outbox.length})`
      : activeBossMsg
      ? activeBossMsg.slice(0, 18)
      : timerRunning
      ? `TMR ${formatTime(timerSecs)}`
      : `CMD ${formatTime(db.commander.secsLeft)}`;

    return (
      <div className="flex justify-center">
        <div
          className={`relative w-full max-w-[395px] h-[780px] ${T.phone} rounded-[52px] border-[8px] border-zinc-800 shadow-2xl flex flex-col overflow-hidden transition-transform duration-75`}
          style={{ transform: hapticShake ? 'translateX(3px) rotate(0.4deg)' : 'none' }}
        >
          {/* Dynamic Island */}
          <div className="px-6 pt-3 pb-2 flex items-center justify-between text-[11px] font-semibold text-white">
            <span>9:20</span>
            <div className="px-3 h-6 bg-black rounded-full border border-zinc-800 flex items-center gap-1.5 max-w-[195px]">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${syncPill.dot}`} />
              <span className="text-[9px] font-mono truncate" style={{ color: conflict ? '#fb7185' : accent }}>{islandText}</span>
            </div>
            <span>{isOffline ? 'OFF' : '5G'}</span>
          </div>

          <div className="px-4 py-2 border-b border-zinc-800/80 flex justify-between items-center text-xs">
            <span className="font-bold text-white truncate">{activeChar.name}</span>
            <span className="text-[10px] font-mono text-zinc-400">rev #{db.rev}</span>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pt-3 pb-24 space-y-3 text-xs">
            {iosTab === 'home' && (
              <>
                <div className={`p-4 rounded-3xl space-y-1.5 ${T.card}`}>
                  <div className="text-[10px] font-bold uppercase" style={{ color: accent }}>Synced iOS Companion</div>
                  <div className="text-sm font-bold text-white">{activeChar.name} (Lv {activeChar.level})</div>
                  <div className="text-[11px] text-zinc-400">Campaign Co-Pilot: <strong className="text-emerald-400 font-mono">{checklistPct}%</strong></div>
                </div>
                <div className="space-y-1.5">
                  {db.checklist.map((c) => (
                    <label key={c.id} className={`p-2.5 rounded-2xl flex items-center gap-2 cursor-pointer ${T.sub}`}>
                      <input type="checkbox" checked={c.done} onChange={() => mutateDb(`iOS Toggle Task`, 'iOS', (p) => ({ ...p, checklist: p.checklist.map((x) => x.id === c.id ? { ...x, done: !x.done } : x) }))} style={{ accentColor: accent }} />
                      <span className={c.done ? 'line-through text-zinc-500' : 'text-zinc-200'}>{c.text}</span>
                    </label>
                  ))}
                </div>
                <button onClick={triggerHapticPing} className="w-full py-2.5 rounded-2xl text-black font-black" style={{ backgroundColor: accent }}>Test Haptic Ping</button>
              </>
            )}

            {iosTab === 'notes' && (
              <div className="space-y-2.5">
                <button
                  onClick={() => mutateDb('iOS Quick Note', 'iOS', (p, now) => ({ ...p, stickyNotes: [{ id: `sn_${Date.now()}`, title: 'iOS Note', body: `Logged at rev #${p.rev + 1} from iPhone.`, updatedAt: now, deletedAt: null }, ...p.stickyNotes] }))}
                  className="w-full py-2 rounded-2xl text-black font-bold"
                  style={{ backgroundColor: accent }}
                >
                  + Add Quick iOS Note
                </button>
                {activeNotes.map((n) => (
                  <div key={n.id} className={`p-3 rounded-2xl flex justify-between items-start gap-2 ${T.sub}`}>
                    <div><div className="font-bold text-white">{n.title}</div><div className="text-[11px] text-zinc-400">{n.body}</div></div>
                    <button onClick={() => mutateDb(`iOS Delete Note`, 'iOS', (p, now) => ({ ...p, stickyNotes: p.stickyNotes.map((x) => x.id === n.id ? { ...x, deletedAt: now } : x) }))} className="text-zinc-500 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            )}

            {iosTab === 'market' && (
              <div className="space-y-2.5">
                <div className="text-[10px] uppercase font-bold text-zinc-400">{db.ssfMode ? 'SSF Farm Targets' : 'Guild Ledger & Ange'}</div>
                {db.ssfMode ? SSF_FARM_TARGETS.map((s) => (
                  <div key={s.id} className={`p-3 rounded-2xl ${T.sub}`}><div className="font-bold text-white">{s.name}</div><div className="text-[10px] text-emerald-400">{s.source}</div></div>
                )) : db.guildLogs.slice(0, 4).map((l) => (
                  <div key={l.id} className={`p-3 rounded-2xl flex justify-between ${T.sub}`}><span className="text-white font-semibold">{l.item}</span><span className={l.action === 'Deposit' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>{l.action}</span></div>
                ))}
              </div>
            )}

            {iosTab === 'endgame' && (
              <div className="space-y-2.5">
                <div className={`p-3.5 rounded-3xl space-y-1 ${T.card}`}>
                  <div className="text-[10px] uppercase text-zinc-400">Atlas Commander</div>
                  <div className="text-xl font-mono font-black" style={{ color: accent }}>{db.commander.running ? formatTime(db.commander.secsLeft) : 'READY'}</div>
                  <div className="text-[11px] text-zinc-400">{db.commander.name}</div>
                </div>
                {activeBossMsg && <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-500/50 text-rose-200 font-bold">🔊 {activeBossMsg}</div>}
              </div>
            )}
          </div>

          {/* Floating Bottom Tab Bar */}
          <div className="absolute bottom-4 left-3.5 right-3.5 z-20">
            <div className="px-1.5 py-2 rounded-full bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/80 grid grid-cols-4 gap-0.5">
              {[
                { id: 'home', l: 'Home', icon: Home },
                { id: 'notes', l: 'Notes', icon: Sparkles },
                { id: 'market', l: db.ssfMode ? 'SSF' : 'Market', icon: Coins },
                { id: 'endgame', l: 'Endgame', icon: Compass },
              ].map((t) => {
                const Icon = t.icon;
                const active = iosTab === t.id;
                return (
                  <button key={t.id} onClick={() => setIosTab(t.id)} className={`flex flex-col items-center gap-0.5 py-1.5 rounded-full ${active ? 'bg-zinc-800' : 'text-zinc-500'}`} style={active ? { color: accent } : {}}>
                    <Icon className="w-4 h-4" />
                    <span className="text-[9px] font-bold">{t.l}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // 7. ROOT SHELL & SYNC/DURABILITY CENTER DRAWER
  // ============================================================================
  const winPillars = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'build', label: 'Build', icon: Shield },
    { id: 'market', label: db.ssfMode ? 'SSF Farm' : 'Market', icon: Coins },
    { id: 'endgame', label: 'Endgame', icon: Compass },
  ];

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${T.root}`}>
      {/* Top Header Bar */}
      <header className={`sticky top-0 z-30 px-4 py-2.5 ${T.header}`}>
        <div className="max-w-[1640px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-black font-black text-xs" style={{ backgroundColor: accent }}>EN</div>
            <div>
              <div className="text-sm font-black tracking-tight text-white leading-none">Exile Nexus v21</div>
              <div className="text-[10px] text-zinc-400">Local-First Sync • PoE 2 1.0.1</div>
            </div>
          </div>

          {/* Live Sync Health Pill */}
          <button onClick={() => setSyncModalOpen(true)} className={`px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-2 transition-all ${syncPill.cls}`}>
            <span className={`w-2 h-2 rounded-full ${syncPill.dot}`} />
            <span>{syncPill.label}</span>
            <span className="font-mono opacity-80">rev #{db.rev}</span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => mutateDb('Toggle SSF Mode', 'Windows', (p) => ({ ...p, ssfMode: !p.ssfMode }))} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold ${db.ssfMode ? 'text-black' : 'bg-zinc-900 border border-zinc-800 text-zinc-300'}`} style={db.ssfMode ? { backgroundColor: accent } : {}}>
              {db.ssfMode ? 'SSF Mode' : 'Trade'}
            </button>
            <button onClick={toggleOffline} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border ${isOffline ? 'bg-amber-500/20 border-amber-500/50 text-amber-300' : 'bg-zinc-900 border-zinc-800 text-zinc-300'}`}>
              {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />} {isOffline ? 'Reconnect' : 'Kill Net'}
            </button>
            <button onClick={() => mutateDb('Toggle OLED', 'Windows', (p) => ({ ...p, oledMode: !p.oledMode }))} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${db.oledMode ? 'bg-white text-black' : 'bg-zinc-900 border border-zinc-800 text-zinc-300'}`}>
              {db.oledMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />} OLED
            </button>
            <div className="flex p-1 rounded-xl bg-zinc-900 border border-zinc-800">
              <button onClick={() => setViewMode('split')} className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${viewMode === 'split' ? 'bg-zinc-700 text-white' : 'text-zinc-400'}`}><Columns className="w-3.5 h-3.5" /> Split Sync</button>
              <button onClick={() => setViewMode('windows')} className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${viewMode === 'windows' ? 'bg-zinc-700 text-white' : 'text-zinc-400'}`}><Monitor className="w-3.5 h-3.5" /> Windows PC</button>
              <button onClick={() => setViewMode('ios')} className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${viewMode === 'ios' ? 'bg-zinc-700 text-white' : 'text-zinc-400'}`}><Smartphone className="w-3.5 h-3.5" /> iOS Mobile</button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1640px] w-full mx-auto px-4 py-6">
        {reloadingSplash ? (
          <div className="h-96 flex flex-col items-center justify-center gap-3 text-sm text-zinc-300">
            <RefreshCw className="w-8 h-8 animate-spin" style={{ color: accent }} />
            <span>Simulating Close & Reopen — Re-hydrating <code className="font-mono text-white">{DB_KEY}</code>...</span>
          </div>
        ) : viewMode === 'ios' ? renderIosPhone() : (
          <div className={`grid grid-cols-1 ${viewMode === 'split' ? '2xl:grid-cols-12' : 'lg:grid-cols-12'} gap-6`}>
            <aside className={`${viewMode === 'split' ? '2xl:col-span-2' : 'lg:col-span-2'} space-y-1.5`}>
              {winPillars.map((p) => {
                const Icon = p.icon;
                const active = winPillar === p.id;
                return (
                  <button key={p.id} onClick={() => setWinPillar(p.id)} className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all ${active ? 'bg-zinc-800/90 text-white' : 'text-zinc-400 hover:text-white hover:bg-zinc-900'}`} style={active ? { borderLeft: `3px solid ${accent}` } : {}}>
                    <Icon className="w-4 h-4" style={active ? { color: accent } : {}} /> {p.label}
                  </button>
                );
              })}
            </aside>

            <section className={viewMode === 'split' ? '2xl:col-span-7' : 'lg:col-span-10'}>
              {winPillar === 'home' && renderHomePillar()}
              {winPillar === 'build' && renderBuildPillar()}
              {winPillar === 'market' && renderMarketPillar()}
              {winPillar === 'endgame' && renderEndgamePillar()}
            </section>

            {viewMode === 'split' && <div className="2xl:col-span-3">{renderIosPhone()}</div>}
          </div>
        )}
      </main>

      {/* SYNC & DURABILITY CENTER DRAWER */}
      {syncModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end" onClick={() => setSyncModalOpen(false)}>
          <div className={`w-full max-w-lg h-full p-6 space-y-5 overflow-y-auto shadow-2xl ${T.card}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2"><HardDrive className="w-4 h-4" style={{ color: accent }} /> Sync & Durability Center</h3>
              <button onClick={() => setSyncModalOpen(false)}><X className="w-4 h-4 text-zinc-400" /></button>
            </div>

            <div className={`p-3.5 rounded-2xl space-y-1 text-xs font-mono ${T.sub}`}>
              <div className="text-zinc-400">DB Key: <strong className="text-white">{DB_KEY}</strong></div>
              <div className="text-zinc-400">Revision: <strong style={{ color: accent }}>rev #{db.rev}</strong> • Outbox: <strong className="text-white">{db.outbox.length}</strong></div>
              <div className="text-zinc-400">Last UTC Sync: <strong className="text-emerald-400">{db.updatedAt}</strong></div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button onClick={undoLastWrite} className={`py-2 rounded-xl font-bold text-white flex items-center justify-center gap-1.5 ${T.sub}`}><Undo2 className="w-3.5 h-3.5" style={{ color: accent }} /> Undo Last ({db.history.length})</button>
              <button onClick={simulateCloseAndReopen} className={`py-2 rounded-xl font-bold text-white flex items-center justify-center gap-1.5 ${T.sub}`}><Power className="w-3.5 h-3.5 text-emerald-400" /> Close & Reopen</button>
              <button onClick={simulateConflict} className={`py-2 rounded-xl font-bold text-amber-300 flex items-center justify-center gap-1.5 ${T.sub}`}><GitMerge className="w-3.5 h-3.5" /> Simulate Conflict</button>
              <button onClick={flushOutboxManually} className={`py-2 rounded-xl font-bold text-white flex items-center justify-center gap-1.5 ${T.sub}`}><RefreshCw className="w-3.5 h-3.5" /> Flush Outbox</button>
            </div>

            {/* Conflict Resolution */}
            {conflict && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/50 space-y-2 text-xs">
                <div className="font-bold text-rose-300">Conflict: {conflict.field}</div>
                <div className="text-[11px] text-zinc-200"><strong>Windows:</strong> {conflict.winText}</div>
                <div className="text-[11px] text-zinc-200"><strong>iOS:</strong> {conflict.iosText}</div>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <button onClick={() => resolveConflict('win')} className="py-1.5 rounded-lg bg-zinc-800 text-white font-bold">Keep Windows</button>
                  <button onClick={() => resolveConflict('ios')} className="py-1.5 rounded-lg bg-zinc-800 text-white font-bold">Keep iOS</button>
                  <button onClick={() => resolveConflict('merge')} className="py-1.5 rounded-lg bg-emerald-500 text-black font-bold">Merge Both</button>
                </div>
              </div>
            )}

            {/* Rolling Local Snapshots */}
            <div className="space-y-2 text-xs">
              <div className="font-bold uppercase text-zinc-400 flex items-center gap-1.5"><History className="w-3.5 h-3.5" /> Rolling Local Snapshots ({db.snapshots.length})</div>
              <div className="flex gap-2">
                <input type="text" value={snapName} onChange={(e) => setSnapName(e.target.value)} placeholder="Snapshot name..." className="flex-1 px-3 py-1.5 rounded-xl bg-black/60 border border-zinc-700 text-white" />
                <button onClick={saveNamedSnapshot} className="px-3.5 py-1.5 rounded-xl text-black font-bold flex items-center gap-1" style={{ backgroundColor: accent }}><Save className="w-3.5 h-3.5" /> Save</button>
              </div>
              {db.snapshots.map((s) => (
                <div key={s.id} className={`p-2.5 rounded-xl flex justify-between items-center ${T.sub}`}>
                  <span><strong className="text-white">{s.label}</strong> <span className="font-mono text-zinc-500 text-[10px]">rev #{s.rev}</span></span>
                  <button onClick={() => restoreSnapshot(s)} className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-[10px]">Restore</button>
                </div>
              ))}
            </div>

            {/* Air-Gapped JSON Backup */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button onClick={downloadJsonBackup} className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold flex items-center justify-center gap-1.5"><Download className="w-3.5 h-3.5" /> Export .json</button>
              <button onClick={() => fileInputRef.current?.click()} className={`py-2 rounded-xl font-bold text-white flex items-center justify-center gap-1.5 ${T.sub}`}><Upload className="w-3.5 h-3.5" /> Restore .json</button>
              <input ref={fileInputRef} type="file" accept=".json" onChange={handleRestoreJsonFile} className="hidden" />
            </div>

            {/* Production Readiness Checklist */}
            <div className="space-y-2 text-xs pt-2 border-t border-zinc-800">
              <div className="font-bold uppercase text-emerald-400 flex items-center gap-1.5"><Server className="w-3.5 h-3.5" /> Production Readiness Checklist</div>
              {PROD_CHECKLIST.map((p) => (
                <div key={p.id} className={`p-2.5 rounded-xl flex justify-between items-start gap-2 ${T.sub}`}>
                  <div><div className="font-bold text-white">{p.title}</div><div className="text-[10px] text-zinc-400">{p.detail}</div></div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[9px] shrink-0">{p.badge}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white shadow-2xl flex items-center gap-2 ${T.card}`} style={{ borderColor: accent }}>
          <Check className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}
    </div>
  );
}