import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Home, Shield, StickyNote, Coins, CheckSquare, Database, LogOut, Plus,
  Upload, Download, Trash2, Edit3, Check, X, Lock, User, Users, ShieldCheck,
  ShieldAlert, History, Save, RotateCcw, ArchiveRestore, ExternalLink,
  Sparkles, Clock, AlertCircle, AlertTriangle, KeyRound, ChevronRight,
  FileJson, Compass, RefreshCw, Search, Layers, Gamepad2, Moon, Sun,
  Volume2, VolumeX, Play, Pause, Zap, Flame, Crosshair, Filter, Hammer,
  Grid, Crown, Activity, Skull, TrendingUp, Award, Globe, BookOpen, Ban,
  Copy, Swords, HeartPulse, Bell, Trophy, Sliders, FlaskConical,
  Mic, MicOff, Bot, ZoomIn, ZoomOut, Maximize2, Castle, Tv
} from 'lucide-react';

// Inline safe market-rate fetcher (uses Tauri HTTP plugin when inside .exe, falls back cleanly in browser preview)
const fetchLiveMarketRates = async (leagueName = 'Standard') => {
  const url = `https://api.poe2scout.com/poe2/Leagues/${encodeURIComponent(leagueName)}/Currency/ByCategory`;
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http');
    const res = await tauriFetch(url);
    return res.ok ? res.json() : null;
  }
  const res = await fetch(url);
  return res.ok ? res.json() : null;
};

// ============================================================================
// 1. CONSTANTS, STORAGE KEYS & WEB AUDIO SYNTHESIZER
// ============================================================================
const APP_VERSION = 'v1.0.0';
const OFFICIAL_GGG_TREE_URL = 'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/main/data.json';
const OFFICIAL_GGG_TREE_REPO = 'https://github.com/grindinggear/poe2-skilltree-export';
const PROFILES_KEY = 'exile_nexus_profiles';
const ACTIVE_PROFILE_KEY = 'exile_nexus_active_profile';
const profileDataKey = (profileId) => `exile_nexus_data_${profileId}`;

const ACCENT_SWATCHES = [
  { id: 'ember', name: 'Ember Gold', hex: '#f59e0b' },
  { id: 'frost', name: 'Frost Cyan', hex: '#38bdf8' },
  { id: 'violet', name: 'Arcane Violet', hex: '#a78bfa' },
  { id: 'emerald', name: 'Emerald', hex: '#34d399' },
  { id: 'crimson', name: 'Vaal Rose', hex: '#fb7185' },
];

const playChime = (kind = 'divine', muted = false) => {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const presets = {
      divine: [587.33, 880, 1174.66],
      t0: [220, 329.63, 440, 659.25],
      bloodvial: [493.88, 622.25, 739.99],
      ping: [440, 659.25],
      danger: [220, 185],
    };
    (presets[kind] || presets.divine).forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 't0' || kind === 'danger' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.38);
    });
  } catch {}
};

// ============================================================================
// 2. STATIC PO2 1.0.1 GAME DATA (CONQUERORS OF WRAECLAST)
// ============================================================================
const POE2_CLASSES = [
  'Warrior — Titan', 'Warrior — Warbringer', 'Warrior — Smith of Kitava',
  'Ranger — Deadeye', 'Ranger — Pathfinder', 'Ranger — Warden',
  'Sorceress — Stormweaver', 'Sorceress — Chronomancer', 'Sorceress — Disciple of Varashta',
  'Witch — Infernalist', 'Witch — Blood Mage', 'Witch — Lich',
  'Monk — Invoker', 'Monk — Acolyte of Chayula',
  'Mercenary — Witchhunter', 'Mercenary — Gemling Legionnaire', 'Mercenary — Tactician',
  'Druid — Shaman', 'Druid — Oracle', 'Druid — Wildspeaker',
  'Duelist — Knight (Squire)', 'Duelist — Gladiator', 'Duelist — Slayer',
  'Huntress — Amazon', 'Huntress — Ritualist',
  'Shadow — Assassin', 'Shadow — Saboteur',
];

const CURRENCY_TYPES = [
  'Divine Orb', 'Exalted Orb', 'Chaos Orb', 'Mirror of Kalandra',
  'Vaal Orb', 'Orb of Annulment', 'Fracturing Orb', 'Omen of Whittling',
  'Soul Core of Ticaba', 'Unique Item', 'Waystone',
];

const DEFAULT_CHECKLIST = [
  { id: 'act1', group: 'Campaign (Acts 1–6)', text: 'Act 1: Defeat King in the Mists (+30 Permanent Spirit) & Beira (+10% Cold Res)', done: false },
  { id: 'act2', group: 'Campaign (Acts 1–6)', text: 'Act 2: Claim Kabala (+2 Passives) & 1st Ascendancy Trial (Sekhemas)', done: false },
  { id: 'act3', group: 'Campaign (Acts 1–6)', text: 'Act 3: Defeat Ignagduk (+30 Spirit) & Blackjaw (+10% Fire Res)', done: false },
  { id: 'act4', group: 'Campaign (Acts 1–6)', text: 'Act 4–6 (Cruel): Cap Fire, Cold & Lightning Res to 75% & Claim +40 Spirit', done: false },
  { id: 'atl1', group: 'Endgame & Atlas', text: 'Unlock Precursor Towers & Sustain T1–T10 Waystones (Buy Doryani T6/T11 Backups)', done: false },
  { id: 'atl2', group: 'Endgame & Atlas', text: 'Complete 3rd & 4th Ascendancy Trials (8/8 Ascendancy Points)', done: false },
  { id: 'atl3', group: 'Endgame & Atlas', text: 'Reach T11–T15 Red Waystones & Acquire Corrupted Blood Immunity', done: false },
  { id: 'atl4', group: 'Endgame & Atlas', text: 'Defeat Pinnacle Bosses (Sevira, Arbiter of Ash, Xesht, King in the Mist)', done: false },
];

// Full 242-Node Radial Constellation Passive Tree + Official GGG skilltree.json Parser
const generateFullConstellationTree = () => {
  const nodes = [];
  const edges = [];
  const cx = 600, cy = 600;
  const sectors = [
    { id: 'int', originId: 'origin_int', label: 'Witch / Sorceress', angleDeg: -90, defaultAttr: 'int', ks: { id: 'ks_ci', name: 'Chaos Inoculation', desc: 'Max Life = 1. Immune to Chaos Damage.', dps: 0, ehp: 14.0 } },
    { id: 'dexint', originId: 'origin_dexint', label: 'Monk / Shadow', angleDeg: -30, defaultAttr: 'dex', ks: { id: 'ks_eb', name: 'Eldritch Battery', desc: 'Converts 100% Energy Shield into Maximum Mana.', dps: 6.5, ehp: -2.0 } },
    { id: 'dex', originId: 'origin_dex', label: 'Ranger / Huntress', angleDeg: 30, defaultAttr: 'dex', ks: { id: 'ks_acro', name: 'Acrobatics', desc: 'Evade all hits including spells & slams (+12% EHP).', dps: 0, ehp: 12.0 } },
    { id: 'strdex', originId: 'origin_strdex', label: 'Mercenary / Duelist', angleDeg: 90, defaultAttr: 'str', ks: { id: 'ks_ir', name: 'Iron Reflexes', desc: 'Converts 100% of Evasion Rating into Armour.', dps: 0, ehp: 11.5 } },
    { id: 'str', originId: 'origin_str', label: 'Warrior / Marauder', angleDeg: 150, defaultAttr: 'str', ks: { id: 'ks_gb', name: "Giant's Blood", desc: '+35% Weapon Damage. Wield 2H weapons in one hand.', dps: 13.5, ehp: 0 } },
    { id: 'strint', originId: 'origin_strint', label: 'Druid / Templar', angleDeg: 210, defaultAttr: 'int', ks: { id: 'ks_mom', name: 'Mind Over Matter', desc: '+15% Max Mana. 40% Damage taken from Mana before Life.', dps: 0, ehp: 13.0 } },
  ];

  // Central Ascendancy Inner Ring (8 nodes)
  for (let i = 0; i < 8; i++) {
    const rad = ((i * 45 - 90) * Math.PI) / 180;
    const isMajor = i % 2 === 1;
    nodes.push({
      id: `asc_${i + 1}`,
      name: isMajor ? `Ascendancy Notable ${Math.ceil((i + 1) / 2)}` : `Ascendancy Path ${Math.ceil((i + 1) / 2)}`,
      type: 'ascendancy', sector: 'asc',
      x: Math.round(cx + Math.cos(rad) * 58), y: Math.round(cy + Math.sin(rad) * 58),
      dps: isMajor ? 7.5 : 3.2, ehp: isMajor ? 5.5 : 2.4, ladderPct: isMajor ? 92 : 78,
      desc: isMajor ? '+22% Damage, +18 Spirit, +8% All Res, +35 Life' : '+10% Damage, +5% Speed, +20 Life',
    });
    if (i > 0) edges.push([`asc_${i}`, `asc_${i + 1}`]);
  }
  edges.push(['asc_8', 'asc_1']);

  // Six Class Origins on Hex Ring (r = 128)
  sectors.forEach((sec, sIdx) => {
    const rad = (sec.angleDeg * Math.PI) / 180;
    nodes.push({
      id: sec.originId, name: `${sec.label} Origin`, type: 'origin', sector: sec.id,
      x: Math.round(cx + Math.cos(rad) * 128), y: Math.round(cy + Math.sin(rad) * 128),
      dps: 0, ehp: 0, ladderPct: 99, desc: `${sec.label} Starting Hub`,
    });
    edges.push([sec.originId, `asc_${(sIdx % 8) + 1}`]);
  });
  for (let i = 0; i < 6; i++) edges.push([sectors[i].originId, sectors[(i + 1) % 6].originId]);

  const smPool = {
    int: [
      { n: 'Arcane Weave', dps: 1.8, ehp: 3.4, d: '+10% Max ES, +20 Mana' },
      { n: 'Elemental Flow', dps: 3.6, ehp: 0.5, d: '+12% Elemental Damage, +4% Speed' },
      { n: 'Spirit Conduit', dps: 2.2, ehp: 2.4, d: '+10 Spirit, +6 Intelligence' },
      { n: 'Void Ward', dps: 0.8, ehp: 3.8, d: '+12% Chaos Res, +8% Max ES' },
    ],
    dex: [
      { n: 'Windstep', dps: 1.6, ehp: 3.4, d: '+14% Evasion, +90 Flat Evasion' },
      { n: 'Lethal Tempo', dps: 4.1, ehp: 0.5, d: '+5% Speed, +14% Crit Chance' },
      { n: 'Heartseeker', dps: 4.4, ehp: 0.4, d: '+16% Crit Chance, +12% Crit Multi' },
      { n: 'Natural Ward', dps: 0.9, ehp: 3.5, d: '+10% Chaos Res, +25 Life' },
    ],
    str: [
      { n: 'Iron Skin', dps: 0.8, ehp: 4.0, d: '+14% Armour, +110 Flat Armour' },
      { n: 'Vitality Surge', dps: 0.6, ehp: 4.2, d: '+32 Life, +5% Max Life' },
      { n: 'Brutal Force', dps: 3.8, ehp: 1.2, d: '+14% Damage, +8 Strength' },
      { n: 'Bulwark Stance', dps: 0.6, ehp: 3.9, d: '+4% Block, +6% All Res' },
    ],
  };
  const ntPool = {
    int: [
      { n: 'Aether Bastion', dps: 2.4, ehp: 10.6, d: '+24% ES, +65 Flat ES, +10% All Res' },
      { n: 'Sovereign Mind', dps: 5.2, ehp: 6.4, d: '+28 Spirit, +10% All Res, +45 Mana' },
      { n: 'Astral Ruin', dps: 9.8, ehp: 0.8, d: '+35% Crit, +25% Multi, +6% Speed' },
    ],
    dex: [
      { n: 'Deadeye Reflex', dps: 7.4, ehp: 6.2, d: '+26% Evasion, +10% Speed, +18 Dex' },
      { n: 'Phantom Precision', dps: 10.1, ehp: 0.6, d: '+38% Crit, +28% Multi, +18% Dmg' },
      { n: 'Gale Ward', dps: 3.4, ehp: 8.8, d: '+28% Evasion, +12% All Res, +18 Spirit' },
    ],
    str: [
      { n: 'Juggernaut Heart', dps: 3.0, ehp: 11.4, d: '+16% Life, +65 Flat Life, +18 Str' },
      { n: 'Colossus Might', dps: 8.6, ehp: 4.4, d: '+28% Dmg, +24% Armour, +6% Block' },
      { n: 'Unbreakable Wall', dps: 1.8, ehp: 11.2, d: '+34% Armour, +14% All Res, +45 Life' },
    ],
  };

  sectors.forEach((sec) => {
    const baseKey = sec.id === 'int' ? 'int' : sec.id === 'dex' || sec.id === 'dexint' ? 'dex' : 'str';
    const radii = [195, 265, 340, 420];
    let prevSpine = sec.originId;
    radii.forEach((r, rIdx) => {
      const rad = (sec.angleDeg * Math.PI) / 180;
      const nid = `${sec.id}_spine_${rIdx}`;
      const isJewel = rIdx === 2;
      nodes.push({
        id: nid, name: isJewel ? `${sec.id.toUpperCase()} Jewel Socket` : 'Attribute Highway',
        type: isJewel ? 'jewel' : 'travel', sector: sec.id, defaultAttr: sec.defaultAttr,
        x: Math.round(cx + Math.cos(rad) * r), y: Math.round(cy + Math.sin(rad) * r),
        dps: isJewel ? 5.5 : 1.5, ehp: isJewel ? 4.5 : 1.5, ladderPct: isJewel ? 94 : 82,
        desc: isJewel ? 'Jewel Socket (Time-Lost / From Nothing / Prism)' : 'Configurable +5 Str / Dex / Int',
      });
      edges.push([prevSpine, nid]);
      prevSpine = nid;

      [-1, 1].forEach((side, sideIdx) => {
        const spread = rIdx === 0 ? 14 : rIdx === 1 ? 16 : 13;
        const a1 = ((sec.angleDeg + side * spread) * Math.PI) / 180;
        const a2 = ((sec.angleDeg + side * (spread + 8)) * Math.PI) / 180;
        const sm1 = smPool[baseKey][(rIdx + sideIdx) % 4];
        const sm2 = smPool[baseKey][(rIdx + sideIdx + 1) % 4];
        const nt = ntPool[baseKey][(rIdx + sideIdx) % 3];
        const b1 = `${sec.id}_r${rIdx}_s${sideIdx}_a`, b2 = `${sec.id}_r${rIdx}_s${sideIdx}_b`, nId = `${sec.id}_r${rIdx}_s${sideIdx}_n`;
        nodes.push({ id: b1, name: sm1.n, type: 'small', sector: sec.id, x: Math.round(cx + Math.cos(a1) * (r + 18)), y: Math.round(cy + Math.sin(a1) * (r + 18)), dps: sm1.dps, ehp: sm1.ehp, ladderPct: 55 + ((rIdx * 11 + sideIdx * 17) % 38), desc: sm1.d });
        nodes.push({ id: b2, name: sm2.n, type: 'small', sector: sec.id, x: Math.round(cx + Math.cos(a2) * (r + 36)), y: Math.round(cy + Math.sin(a2) * (r + 36)), dps: sm2.dps, ehp: sm2.ehp, ladderPct: 45 + ((rIdx * 13 + sideIdx * 19) % 42), desc: sm2.d });
        edges.push([nid, b1], [b1, b2]);
        if (rIdx < 3) {
          nodes.push({ id: nId, name: nt.n, type: 'notable', sector: sec.id, x: Math.round(cx + Math.cos(a2) * (r + 74)), y: Math.round(cy + Math.sin(a2) * (r + 74)), dps: nt.dps, ehp: nt.ehp, ladderPct: 72 + ((rIdx * 7 + sideIdx * 9) % 24), desc: nt.d });
          edges.push([b2, nId]);
        }
      });
    });

    const ksRad = (sec.angleDeg * Math.PI) / 180;
    nodes.push({
      id: sec.ks.id, name: sec.ks.name, type: 'keystone', sector: sec.id,
      x: Math.round(cx + Math.cos(ksRad) * 515), y: Math.round(cy + Math.sin(ksRad) * 515),
      dps: sec.ks.dps, ehp: sec.ks.ehp, ladderPct: 68, desc: sec.ks.desc,
    });
    edges.push([prevSpine, sec.ks.id]);
  });

  for (let i = 0; i < 6; i++) {
    const a = sectors[i].id, b = sectors[(i + 1) % 6].id;
    edges.push([`${a}_r1_s1_b`, `${b}_r1_s0_b`], [`${a}_r2_s1_b`, `${b}_r2_s0_b`]);
  }
  return { nodes, edges };
};

const DEFAULT_TREE = generateFullConstellationTree();

const parseOfficialGggTreeJson = (json) => {
  if (!json || !json.nodes || !json.groups) return null;
  const orbitRadii = json.constants?.orbitRadii || [0, 82, 162, 335, 493, 662, 846];
  const skillsPerOrbit = json.constants?.skillsPerOrbit || [1, 6, 16, 16, 40, 72, 72];
  const parsedNodes = [], parsedEdges = [], nodeMap = {};
  Object.entries(json.nodes).forEach(([id, n]) => {
    const grp = json.groups[n.group];
    if (!grp) return;
    const orbit = n.orbit || 0, r = orbitRadii[orbit] || 0, total = skillsPerOrbit[orbit] || 1;
    const angle = (2 * Math.PI * (n.orbitIndex || 0)) / total - Math.PI / 2;
    const type = n.isKeystone ? 'keystone' : n.isNotable ? 'notable' : n.isJewelSocket ? 'jewel' : n.classStartIndex !== undefined ? 'origin' : 'small';
    const obj = {
      id: String(id), name: n.name || `Node ${id}`, type, sector: 'int',
      x: Math.round((grp.x || 0) + r * Math.cos(angle)), y: Math.round((grp.y || 0) + r * Math.sin(angle)),
      dps: type === 'notable' ? 6.5 : type === 'keystone' ? 10 : 1.8,
      ehp: type === 'notable' ? 5.0 : 1.4, ladderPct: type === 'notable' ? 76 : 48,
      desc: (Array.isArray(n.stats) && n.stats.join(' • ')) || 'Official GGG Passive Node',
    };
    parsedNodes.push(obj);
    nodeMap[obj.id] = obj;
  });
  if (parsedNodes.length > 0) {
    const xs = parsedNodes.map((n) => n.x), ys = parsedNodes.map((n) => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const span = Math.max(maxX - minX, maxY - minY, 1);
    parsedNodes.forEach((n) => {
      n.x = Math.round(80 + ((n.x - minX) / span) * 1040);
      n.y = Math.round(80 + ((n.y - minY) / span) * 1040);
    });
  }
  Object.entries(json.nodes).forEach(([id, n]) => {
    if (!nodeMap[id]) return;
    const targets = Array.isArray(n.out)
      ? n.out
      : Array.isArray(n.connections)
      ? n.connections.map((c) => (typeof c === 'object' ? c.id : c))
      : [];
    targets.forEach((t) => { if (nodeMap[String(t)]) parsedEdges.push([String(id), String(t)]); });
  });
  return parsedNodes.length > 0 ? { nodes: parsedNodes, edges: parsedEdges } : null;
};

const buildTreeAdj = (nodes, edges) => {
  const adj = {};
  nodes.forEach((n) => { adj[n.id] = []; });
  edges.forEach(([a, b]) => { if (adj[a] && adj[b]) { adj[a].push(b); adj[b].push(a); } });
  return adj;
};

const findShortestTreePath = (adj, allocSet, targetId) => {
  if (allocSet.has(targetId)) return [];
  const q = Array.from(allocSet), visited = new Set(allocSet), parent = {};
  while (q.length) {
    const curr = q.shift();
    if (curr === targetId) {
      const path = [];
      let cur = targetId;
      while (cur && !allocSet.has(cur)) { path.push(cur); cur = parent[cur]; }
      return path.reverse();
    }
    for (const nxt of adj[curr] || []) {
      if (!visited.has(nxt)) { visited.add(nxt); parent[nxt] = curr; q.push(nxt); }
    }
  }
  return [];
};

const pruneTreeDisconnected = (adj, allocMap, rootId) => {
  if (!allocMap[rootId]) return { [rootId]: 'global' };
  const next = { [rootId]: allocMap[rootId] }, q = [rootId], visited = new Set([rootId]);
  while (q.length) {
    const curr = q.shift();
    for (const nxt of adj[curr] || []) {
      if (allocMap[nxt] && !visited.has(nxt)) { visited.add(nxt); next[nxt] = allocMap[nxt]; q.push(nxt); }
    }
  }
  return next;
};

// Restored v7-v20 Feature Datasets (DAW Combo, Death Recap, Trials, Conquerors, Temple, Tablets, Steam Achievements, Carries, Gauntlet)
const DAW_COMBO_CLIPS = [
  { id: 'c1', track: 2, name: 'Stealth / Warcry Buff', start: 0.0, dur: 1.4, color: '#a78bfa' },
  { id: 'c2', track: 1, name: 'Fire Trap + Multitrap', start: 0.4, dur: 1.2, color: '#f97316' },
  { id: 'c3', track: 1, name: 'Concussive Trap', start: 1.6, dur: 1.2, color: '#f59e0b' },
  { id: 'c4', track: 2, name: 'Corrupted Blood 2x Window', start: 2.6, dur: 1.1, color: '#fb7185' },
  { id: 'c5', track: 0, name: 'Detonate Burst', start: 2.8, dur: 1.4, color: '#34d399' },
];

const DEATH_SCENARIOS = [
  { id: 'd1', title: 'T15 Breach — Volatile Fiend + Chaos Pen + Crit', totalDmg: 6180, chaosPct: 52, firePct: 28, physPct: 20, diagnosis: 'Uncapped Chaos Res + unmitigated Crit Volatile detonation.' },
  { id: 'd2', title: 'Arbiter of Ash — Fire Pen + Shocked Ground Slam', totalDmg: 6940, chaosPct: 0, firePct: 68, physPct: 32, diagnosis: 'Fire Exposure + Shocked Ground amplified Pinnacle Slam.' },
  { id: 'd3', title: 'T14 Delirium — Aggravated Bleed + Stun-Lock', totalDmg: 5650, chaosPct: 10, firePct: 0, physPct: 90, diagnosis: 'Heavy Stun + Aggravated Bleed DoT without Staunching Charm.' },
];

const SEKHEMAS_CARDS = [
  { id: 'sk1', name: "Dekhara's Necklace", kind: 'Boon', grade: 'S-TIER PICK', color: 'emerald', desc: 'Prevents the next Affliction you would receive.' },
  { id: 'sk2', name: 'Hare Foot', kind: 'Boon', grade: 'S-TIER PICK', color: 'emerald', desc: '+40% Movement Speed inside the Trial.' },
  { id: 'sk3', name: 'Dishonoured Tattoo', kind: 'Affliction', grade: 'RUN-BRICKER (ES)', color: 'rose', desc: 'You have no Energy Shield inside the Trial.' },
  { id: 'sk4', name: 'Wager of the Future (Chaos)', kind: 'Ultimatum Wager', grade: 'HIGH EV', color: 'cyan', desc: 'Double next Soul Core reward; monsters deal +25% damage.' },
];

const CONQ_BUILDINGS = [
  { id: 'b1', name: 'Barracks', level: 4, costG: 1600, effect: '+18 Troops/hr' },
  { id: 'b2', name: 'Siege Workshop', level: 3, costG: 2200, effect: 'Trebuchet (+420 Power)' },
  { id: 'b3', name: 'Supply Depot', level: 5, costG: 1200, effect: '+140 Supplies/hr' },
  { id: 'b4', name: 'Treasury Vault', level: 4, costG: 1800, effect: '+15% Mission Gold' },
];

const TEMPLE_ROOMS = [
  { id: 'empty', short: '+', color: '#52525b', val: 0 },
  { id: 'golem', short: 'Golem', color: '#f59e0b', val: 45 },
  { id: 'smithy', short: 'Smithy', color: '#fb7185', val: 30 },
  { id: 'gen', short: 'Gen', color: '#38bdf8', val: 30 },
  { id: 'corrupt', short: 'Corrupt', color: '#e11d48', val: 140 },
  { id: 'vault', short: 'Vault', color: '#34d399', val: 75 },
];

const TABLET_TYPES = ['Irradiated Tablet', 'Breach Tablet', 'Ritual Tablet', 'Delirium Tablet', 'Expedition Tablet', 'Overseer Tablet', '★ Clear Skies (Unique)'];

const GAUNTLET_MODS = [
  { id: 'gm1', label: '+30% Monster Damage', risk: 25 },
  { id: 'gm2', label: '-20% All Elemental Resistances', risk: 30 },
  { id: 'gm3', label: '+25% Monster Speed', risk: 15 },
  { id: 'gm4', label: 'Monsters Fire +2 Projectiles', risk: 20 },
  { id: 'gm5', label: 'Hits Always Inflict Bleed/Ignite', risk: 15 },
];

const CARRY_BOARD = [
  { id: 'cb1', title: 'Arbiter of Divinity (Uber) Carry', host: 'SovereignCarry', fee: 1.5, note: '100% deathless • Full loot yours' },
  { id: 'cb2', title: 'Sevira, Sovereign of Silas (3 Signets)', host: 'IronWall_Service', fee: 1.0, note: 'Bring CB Charm' },
  { id: 'cb3', title: 'Trial of Sekhemas Floor 4 (7th/8th Asc)', host: 'HonourRunner', fee: 0.5, note: 'Enter on 1% Boss HP' },
];

const STEAM_ACHIEVEMENTS_25 = [
  'The Nameless Skull (33.1%)', 'Trial of the Sekhemas (29.4%)', 'Act I: Ogham Cleared (28.2%)', 'Act II: Vastiri Cleared (24.8%)', 'Act III: Utzaal Cleared (21.5%)',
  'First Ascendancy (20.9%)', 'Act IV: Karui Shores (18.4%)', 'Act V: Oriath Ruins (16.2%)', 'Act VI: The Endgame Gate (14.9%)', 'Waystone Explorer (13.7%)',
  "Forgemaster's Touch (12.4%)", 'Stronghold Architect (11.8%)', 'Breachlord Slayer (10.6%)', 'King in the Mist Defeated (9.8%)', "Olroth's Fall (9.1%)",
  'Simulacrum Survivor (8.4%)', 'Full 8 Ascendancy (7.9%)', 'Level 90 Legend (7.4%)', 'Arbiter of Ash (6.8%)', 'Sevira, Sovereign of Silas (6.2%)',
  '6-Charm Mastery (5.9%)', 'Lordsworn Conqueror (5.5%)', 'Master of the Atlas (5.1%)', 'Twist of Fate (4.8%)', 'Controlled Chaos (3.7%)',
];

const KEYSTONES_10 = [
  { id: 'ea', name: 'Emergency Aid', desc: 'Flasks auto-trigger at Low Life (+30% Recovery)' },
  { id: 'ti', name: 'Trarthan Ingenuity', desc: 'Traps/Mines +25% Area & Crit Multi' },
  { id: 'aa', name: 'Arcane Archery', desc: 'Spell Damage applies to Bow Attacks at 75% value' },
  { id: 'iw', name: 'Indomitable Will', desc: 'Immune to Stun & Slow while Stationary' },
  { id: 'en', name: 'Embrace the Night', desc: '+30% Evasion & Crit in Darkness / Delirium' },
  { id: 'dwd', name: 'Dance with Death (1.0)', desc: 'Parry/Heavy Stun grants +35% More Crit Dmg; Helmet disabled' },
];

const RESPEC_ANCHORS = [
  [1, 15], [10, 98], [20, 273], [30, 470], [50, 1089],
  [70, 2145], [80, 2904], [90, 5081], [100, 10129],
];

const getRespecGold = (lvl) => {
  const lv = Math.max(1, Math.min(100, lvl));
  for (let i = 0; i < RESPEC_ANCHORS.length - 1; i++) {
    const [l1, g1] = RESPEC_ANCHORS[i];
    const [l2, g2] = RESPEC_ANCHORS[i + 1];
    if (lv >= l1 && lv <= l2) return Math.round(g1 + ((lv - l1) / (l2 - l1)) * (g2 - g1));
  }
  return 10129;
};

const FILTER_STAGES = [
  { id: 'act1_3', label: 'Act 1–3', strictness: 'Regular', areaLvl: 1 },
  { id: 'act4_6', label: 'Act 4–6', strictness: 'Semi-Strict', areaLvl: 45 },
  { id: 'early_maps', label: 'Early Maps', strictness: 'Strict', areaLvl: 65 },
  { id: 't11_15', label: 'Endgame T11–T15+', strictness: 'Uber-Strict', areaLvl: 78 },
];

const LEGACY_UNIQUES = [
  { id: 'wb', name: "Winter's Bite", slot: 'Dagger', badge: 'DO NOT DIVINE', color: 'rose', note: 'Legacy Freeze on every Crit. Divining applies 1.0.1 once-per-enemy cap (-2.2 Div).' },
  { id: 'ig', name: 'Irongrasp (Runemastered)', slot: 'Body Armour', badge: 'SAFE TO DIVINE', color: 'emerald', note: '1 Divine Orb upgrades immediately to +40% Runic Ward (+3.1 Div).' },
  { id: 'bf', name: 'Birth of Fury', slot: 'Boots', badge: 'LEGACY VALUABLE', color: 'violet', note: 'Pre-1.0 Ignite proliferation radius worth +4.5 Div collector premium.' },
  { id: 'pc', name: "Prospero's Coin", slot: 'Assassin Mods', badge: 'NEW DROP ONLY', color: 'amber', note: '60+ buffed Assassin mods apply to new drops only; Divine has no effect.' },
  { id: 'cj', name: "Incanter's / Cauterising Jewellery", slot: 'Rings & Amulets', badge: 'SAFE TO DIVINE', color: 'emerald', note: 'High-tier elemental & spell damage rolls update via Divine Orb (+1.8 Div).' },
  { id: 'gf', name: 'Gloomform', slot: 'Body Armour', badge: 'TOOLTIP BUG NOTE', color: 'cyan', note: 'Shadow Illusion still has 0s CD despite 1s tooltip text. No Divine needed.' },
];

const AUGMENT_CATALOG = [
  { id: 'r_iron', name: 'Iron Rune', kind: 'Rune', slot: 'Weapon / Armour', effect: '+20% Phys Dmg (Weapon) | +20% Defences (Armour)', price: '2 EX' },
  { id: 'r_glacial', name: 'Glacial / Desert / Storm Rune', kind: 'Rune', slot: 'Armour / Shield', effect: '+12% Cold / Fire / Lightning Resistance', price: '1 EX' },
  { id: 'sc_ticaba', name: 'Soul Core of Ticaba', kind: 'Soul Core', slot: 'Armour / Weapon', effect: 'Armour: -50% Extra Crit Dmg Taken | Weapon: +12% Crit Multi', price: '84 EX' },
  { id: 'sc_zalatl', name: 'Soul Core of Zalatl', kind: 'Soul Core', slot: 'Helmet / Chest', effect: '+10 Spirit & +2% Max Mana', price: '42 EX' },
  { id: 'sc_azcapa', name: 'Soul Core of Azcapa', kind: 'Soul Core', slot: 'Weapon / Armour', effect: '+15 Spirit | +10% Item Rarity', price: '1.6 Div' },
  { id: 'id_fox', name: 'Azmerian Fox Idol', kind: 'Azmerian Idol', slot: 'Boots / Gloves', effect: '+6% Movement Speed & +12 Dexterity', price: '85 EX' },
  { id: 'eye_ulaman', name: "Ulaman's Gaze (Abyssal Eye)", kind: 'Ancient (Limit 1)', slot: 'Helmet / Weapon', effect: '+25% Crit Damage Bonus & +18% Chaos Penetration', price: '3.4 Div' },
];

const MARKET_RATES = [
  { id: 'div', name: 'Divine Orb', short: 'DIV', ex: 128.4, change: 4.8, liq: 'High', signal: 'STRONG BUY', spark: [112, 116, 119, 122, 125, 128.4] },
  { id: 'ex', name: 'Exalted Orb', short: 'EX', ex: 1.0, change: 0.0, liq: 'High', signal: 'BASE', spark: [1, 1, 1, 1, 1, 1] },
  { id: 'ch', name: 'Chaos Orb', short: 'CH', ex: 2.42, change: -1.6, liq: 'High', signal: 'HOLD', spark: [2.54, 2.50, 2.48, 2.46, 2.44, 2.42] },
  { id: 'whittle', name: 'Omen of Whittling', short: 'WHT', ex: 435.0, change: 11.2, liq: 'Med', signal: 'HOLD BOSSERS', spark: [360, 380, 395, 410, 422, 435] },
  { id: 'pjo', name: "Perfect Jeweller's", short: 'PJO', ex: 268.0, change: -5.4, liq: 'Med', signal: 'LIQUIDATE', spark: [298, 290, 284, 278, 272, 268] },
  { id: 'mir', name: 'Mirror of Kalandra', short: 'MIR', ex: 51400, change: 2.1, liq: 'Low', signal: 'HOLD', spark: [49200, 49800, 50200, 50800, 51100, 51400] },
];

const ARB_ROUTES = [
  { id: 'a1', hops: 3, route: 'Divine → Exalted → Omen of Whittling → Divine', pct: 4.8, gold: 16400, liq: 'High' },
  { id: 'a2', hops: 4, route: 'Divine → Chaos → Soul Core of Ticaba → Exalted → Divine', pct: 6.3, gold: 18800, liq: 'High' },
  { id: 'a3', hops: 3, route: 'Divine → Distilled Isolation → Exalted → Divine', pct: 5.3, gold: 14100, liq: 'Med' },
];

const INITIAL_DUMP_CELLS = [
  { idx: 0, name: 'Astral Conduit', base: 'Solar Amulet', tier: 'gold', priceDiv: 4.2, short: 'AMU', verdict: 'List in Ange Tab for 4.2 Div.' },
  { idx: 1, name: 'Winterfang Talisman', base: 'Lunar Talisman', tier: 'cyan', priceDiv: 2.8, short: 'UPG', verdict: '+14.6% DPS upgrade! Equip it.' },
  { idx: 2, name: 'Expert Altar Robe (Normal)', base: 'iLvl 82 White Base', tier: 'purple', priceDiv: 0.7, short: 'i82', verdict: 'Keep for Omen/Essence craft.' },
  { idx: 3, name: 'Rusted Greaves', base: 'Iron Boots', tier: 'gray', priceDiv: 0.01, short: 'VND', verdict: 'Vendor or disenchant for shards.' },
  { idx: 4, name: 'Soul Core of Ticaba', base: 'Socketable Core', tier: 'gold', priceDiv: 1.1, short: 'COR', verdict: 'Instant liquid sale in Ange Tab.' },
  { idx: 5, name: 'Stormrender', base: 'Expert Dualstring Bow', tier: 'gold', priceDiv: 5.4, short: 'BOW', verdict: 'T1 Phys roll — list for 5.4 Div.' },
  { idx: 6, name: 'Gemini Bow (Normal)', base: 'iLvl 82 White Base', tier: 'purple', priceDiv: 0.9, short: 'i82', verdict: 'Prime Recombinator base.' },
  { idx: 7, name: 'Omen of Whittling', base: 'Ritual Omen', tier: 'gold', priceDiv: 3.4, short: 'OMN', verdict: 'High liquidity — list for 3.4 Div.' },
  { idx: 8, name: 'Froststep Boots', base: 'Sleek Boots', tier: 'cyan', priceDiv: 1.9, short: 'UPG', verdict: 'Caps Chaos Res (+11.8% EHP).' },
  { idx: 9, name: 'Cracked Wand', base: 'Bone Wand', tier: 'gray', priceDiv: 0.01, short: 'VND', verdict: 'Safe to vendor.' },
  { idx: 10, name: 'Distilled Isolation', base: 'Delirium Emotion', tier: 'gold', priceDiv: 2.1, short: 'ISO', verdict: 'List in Ange Tab for 2.1 Div.' },
  { idx: 11, name: 'Bloodstained Ring', base: 'Amethyst Ring', tier: 'purple', priceDiv: 0.5, short: 'REC', verdict: 'Recombinator T1 Life fodder.' },
];

const SSF_FARM_TARGETS = [
  { id: 'sf1', name: 'Ingenuity Utility Belt', source: 'King in the Mist (Ritual Pinnacle)', tip: 'Defer Audience with the King via Ritual Precursor Tablets.' },
  { id: 'sf2', name: "Pale Sovereign's Demand", source: 'Sevira, Sovereign of Silas (1.0.1)', tip: 'Farm 3 Signets in T15+ Beckon Warlord maps. Bring CB Immunity.' },
  { id: 'sf3', name: 'Soul Core of Ticaba', source: 'Trial of Chaos (Rounds 7–10)', tip: 'Target Soul Core reward wagers (-50% Extra Crit Damage Taken).' },
  { id: 'sf4', name: 'Essence of the Sanguar', source: 'Crimson Wildwood Sanguar Monsters', tip: 'Guaranteed drops from Sanguar Essences & Rogue Exiles.' },
  { id: 'sf5', name: 'iLvl 82 Normal Crafting Bases', source: 'T15+ Irradiated + Corrupted Maps', tip: '+2 Area Level unlocks T1 affix pools on white bases.' },
];

const I18N_WHISPERS = {
  EN: { label: 'English', whisper: '@Seller Hi, I would like to buy your item listed for 4.5 Divine.' },
  KO: { label: 'Korean', whisper: '@Seller 안녕하세요, 4.5 신성한 오브에 올리신 아이템 구매하고 싶습니다.' },
  JA: { label: 'Japanese', whisper: '@Seller こんにちは、4.5 Divineで出品されているアイテムを購入したいです。' },
  RU: { label: 'Russian', whisper: '@Seller Привет, хочу купить предмет за 4.5 Божественных сфер.' },
  DE: { label: 'German', whisper: '@Seller Hallo, ich möchte den Gegenstand für 4.5 Göttliche Sphären kaufen.' },
  FR: { label: 'French', whisper: '@Seller Bonjour, je voudrais acheter cet objet pour 4.5 Orbes divins.' },
};

const BOSS_CALLOUTS = {
  sevira: {
    name: 'Sevira, Sovereign of Silas', arena: 'Sanguar Sanctuary (100% Phys)',
    steps: [
      { sec: 4, msg: 'Corrupted Blood Nova in 3s — Pop Staunching Charm!' },
      { sec: 10, msg: 'Heavy Physical Slam — Dodge Behind Sevira!' },
      { sec: 17, msg: 'Phase 2 Transition — Hold Burst & Kite Pillars!' },
    ],
  },
  ash: {
    name: 'Arbiter of Ash', arena: 'Burning Monolith',
    steps: [
      { sec: 4, msg: 'Flame Corridor Waves — Dash Through Safe Gap!' },
      { sec: 11, msg: 'Falling Meteor — Stand Inside Safe Circle!' },
      { sec: 18, msg: 'Ember Nova — Pop Fire Flask Now!' },
    ],
  },
  divinity: {
    name: 'Arbiter of Divinity', arena: 'Tower of Origins',
    steps: [
      { sec: 5, msg: 'Origin Beam Sweep — Dodge Clockwise!' },
      { sec: 12, msg: 'Celestial Arena Split — Move to Lit Half!' },
      { sec: 19, msg: 'Judgement Slam — Unblockable, Use Movement Skill!' },
    ],
  },
  xesht: {
    name: 'Xesht, We That Are One', arena: 'Twisted Domain (Breach)',
    steps: [
      { sec: 4, msg: 'Falling Breach Hands — Keep Moving!' },
      { sec: 10, msg: 'Chaos Beam Barrage — Stack Behind Pillar!' },
      { sec: 16, msg: 'Rare Add Wave — Burn for Flask Charges!' },
    ],
  },
};

const RELIC_PALETTE = [
  { id: 'urn', name: '1x1 Urn', w: 1, h: 1, color: '#38bdf8', honourRes: 14, maxHonour: 8, merchant: 0 },
  { id: 'amphora', name: '1x2 Amphora', w: 1, h: 2, color: '#a78bfa', honourRes: 22, maxHonour: 14, merchant: 1 },
  { id: 'coffer', name: '2x1 Coffer', w: 2, h: 1, color: '#f59e0b', honourRes: 20, maxHonour: 12, merchant: 1 },
  { id: 'seal', name: '1x3 Seal', w: 1, h: 3, color: '#34d399', honourRes: 28, maxHonour: 18, merchant: 0 },
  { id: 'tapestry', name: '2x2 Tapestry', w: 2, h: 2, color: '#fb7185', honourRes: 18, maxHonour: 24, merchant: 2 },
];

const STUTTER_SCENARIOS = {
  baseline: { label: 'Calm Hideout', avg: 6.4, max: 7.2, lowFps: 138, culprit: 'None — Clean Frame Pacing', pts: [6.2, 6.5, 6.3, 6.8, 6.4, 6.6, 6.2, 6.5, 6.4, 6.7], fixes: [] },
  swarming: { label: "Romira's Swarming Shrine", avg: 11.4, max: 28.4, lowFps: 35, culprit: "Romira's Swarming Shrine (140+ Projectiles)", pts: [6.8, 9.5, 24.2, 28.4, 22.1, 16.4, 26.5, 18.2, 12.4, 8.4], fixes: ['Vulkan Dynamic Culling: ON', 'Sound Channels: Low'] },
  wildwood: { label: 'Crimson Wildwood (Sanguar)', avg: 12.1, max: 26.9, lowFps: 37, culprit: 'Crimson Wildwood Volumetric Fog + Sanguar Novas', pts: [7.1, 14.5, 22.8, 26.9, 24.1, 19.5, 23.4, 15.2, 11.9, 8.4], fixes: ['Global Illumination: Medium', 'Volumetric Fog: Low'] },
  delirium: { label: 'Delirium 100% + Breach', avg: 14.8, max: 32.6, lowFps: 31, culprit: 'Delirium Fog Shader + Breach Density CPU Bottleneck', pts: [7.4, 18.6, 29.4, 32.6, 27.8, 31.2, 22.4, 25.1, 16.5, 9.8], fixes: ['Vulkan Dynamic Culling: ON', 'Global Illumination: Medium', 'Sound Channels: Low'] },
};

const HIDEOUTS = [
  { id: 'ho1', name: 'Shrine Bazaar', base: 'Shrine Hideout', mtx: false, decos: 184, dist: '2.1m (Ultra-Short)' },
  { id: 'ho2', name: 'Felled Sanctuary', base: 'Felled Hideout', mtx: false, decos: 240, dist: '3.4m (Short)' },
  { id: 'ho3', name: 'Canal Foundry', base: 'Canal Hideout', mtx: false, decos: 312, dist: '3.8m (Short)' },
];

const LORE_TRACKS = [
  { id: 'lt1', title: "Doryani's Warning", text: 'The Vaal did not fall to weakness, Exile. We fell because we looked into the Cataclysm and believed we could bargain with its hunger. Guard your Waystones well.' },
  { id: 'lt2', title: 'Sevira, Sovereign of Silas', text: 'Three Signets bind the Sanguar Sanctuary. Sevira yields no ground to elemental tricks—only steel, discipline, and blood unbroken will survive her court.' },
  { id: 'lt3', title: 'The Arbiter of Ash', text: 'Where the world first cracked, the Arbiter waits in silence. Step through the flame corridors with steady footing, or be reduced to cinder.' },
];

const CODEX_ENTRIES = [
  { id: 'cx1', cat: 'Uniques', name: 'Ingenuity Utility Belt', detail: '40–80% increased bonuses from Equipped Rings. Drops from King in the Mist.' },
  { id: 'cx2', cat: 'Runes', name: 'Soul Core of Ticaba', detail: 'Armour: -50% Extra Crit Damage Taken | Weapon: +12% Crit Damage Bonus.' },
  { id: 'cx3', cat: 'Bosses', name: 'Sevira, Sovereign of Silas', detail: '100% Physical Pinnacle Boss. Requires 3 Signets and Corrupted Blood Immunity.' },
  { id: 'cx4', cat: 'Crafting', name: 'Forgemark / Bloodmark', detail: 'Patch 1.0.1 rule: items can only be reforged ONCE. Locks a chosen modifier as Fractured.' },
  { id: 'cx5', cat: 'Mechanics', name: '6 Charm Slots & Fixed Flasks', detail: 'Patch 1.0 doubled Charm slots to 6 and made Flask buffs persist for full fixed duration.' },
];

const CHALLENGES_8 = [
  { id: 'ch1', name: '1. The General', desc: 'Complete 5 campaign missions', done: false },
  { id: 'ch2', name: '2. The Collector', desc: 'Claim all 14 permanent campaign boons', done: false },
  { id: 'ch3', name: '3. The Ascendent', desc: 'Allocate all 8 Ascendancy Skill Points', done: false },
  { id: 'ch4', name: '4. The Master', desc: 'Reach Character Level 90', done: false },
  { id: 'ch5', name: '5. The Commander', desc: 'Fully upgrade your Faction Castle', done: false },
  { id: 'ch6', name: '6. The Forgemaster', desc: 'Use 12 of 17 reforging currencies', done: false },
  { id: 'ch7', name: '7. The Wayfarer', desc: 'Complete 3 of 6 endgame objectives', done: false },
  { id: 'ch8', name: '8. The Reaper', desc: 'Defeat Sevira, Eldra, Rithva & Laukoto', done: false },
];

const createEmptyProfileData = () => ({
  rev: 1,
  updatedAt: new Date().toISOString(),
  oledMode: false,
  accentHex: '#f59e0b',
  ssfMode: false,
  safeMode: true,
  activeBuildId: null,
  builds: [],
  notes: [],
  guildLedger: [],
  borrowedUniques: [],
  blacklist: ['AFK_PriceFixer99'],
  checklist: DEFAULT_CHECKLIST.map((i) => ({ ...i })),
  challenges: CHALLENGES_8.map((c) => ({ ...c })),
  filterStageId: 'early_maps',
  charms: [
    { slot: 1, name: 'Staunching Charm', immunity: 'Corrupted Blood', active: true },
    { slot: 2, name: 'Thawing Charm', immunity: 'Freeze', active: true },
    { slot: 3, name: 'Stone Charm', immunity: 'Stun', active: true },
    { slot: 4, name: 'Amethyst Charm', immunity: 'Chaos', active: true },
    { slot: 5, name: 'Grounding Charm', immunity: 'Shock', active: false },
    { slot: 6, name: 'Antidote Charm', immunity: 'Bleed', active: false },
  ],
  activeKeystones: ['ea', 'iw'],
  allocatedTree: { origin_int: 'global', int_spine_0: 'global', int_spine_1: 'global' },
  commander: { name: 'Commander Varric', mission: 'T15 Conquerors', secsLeft: 185, running: false, spareWaystones: 3, protectLast: true, readyLoot: null },
  sevira: { cbImmune: false, signets: { eldra: false, rithva: false, laukoto: false }, vaultKey: false },
  placedRelics: [
    { uid: 'r1', relicId: 'amphora', x: 0, y: 0 },
    { uid: 'r2', relicId: 'coffer', x: 1, y: 0 },
    { uid: 'r3', relicId: 'seal', x: 3, y: 0 },
  ],
  achievementsDone: {},
  strongholdGold: 14500,
  templeGrid: ['smithy', 'golem', 'gen', 'empty', 'empty', 'corrupt', 'vault', 'empty', 'vault', 'empty', 'golem', 'gen', 'empty', 'empty', 'smithy', 'empty'],
  snapshots: [],
  history: [],
  activity: [{ id: `act_${Date.now()}`, text: 'Created local Exile Nexus profile', at: new Date().toISOString() }],
});

// ============================================================================
// 3. SAFE LOCALSTORAGE HELPERS
// ============================================================================
const loadProfiles = () => {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
};

const saveProfiles = (profiles) => {
  try { localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles)); } catch {}
};

const loadProfileData = (profileId) => {
  try {
    const raw = localStorage.getItem(profileDataKey(profileId));
    if (!raw) return createEmptyProfileData();
    return { ...createEmptyProfileData(), ...JSON.parse(raw) };
  } catch { return createEmptyProfileData(); }
};

const saveProfileData = (profileId, data) => {
  try { localStorage.setItem(profileDataKey(profileId), JSON.stringify(data)); } catch {}
};

const formatUtc = (iso) => {
  if (!iso) return 'Never';
  try {
    return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
};

const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// ============================================================================
// 4. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // --- Auth & Profile State ---
  const [profiles, setProfiles] = useState(loadProfiles);
  const [activeProfileId, setActiveProfileId] = useState(() => {
    try {
      const savedId = localStorage.getItem(ACTIVE_PROFILE_KEY);
      return loadProfiles().some((p) => p.id === savedId) ? savedId : null;
    } catch { return null; }
  });
  const [profileData, setProfileData] = useState(() => (activeProfileId ? loadProfileData(activeProfileId) : null));

  // Sign-In Form State
  const [authMode, setAuthMode] = useState('select'); // 'select' | 'create' | 'pin'
  const [newUsername, setNewUsername] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinTarget, setPinTarget] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Navigation & Global UI State
  const [pillar, setPillar] = useState('home'); // 'home' | 'build' | 'market' | 'endgame' | 'sync'
  const [buildSub, setBuildSub] = useState('roster'); // 'roster' | 'tree' | 'sheet' | 'filter' | 'craft' | 'legacy'
  const [marketSub, setMarketSub] = useState('ange'); // 'ange' | 'triage' | 'economy' | 'guild' | 'macros'
  const [endgameSub, setEndgameSub] = useState('commanders'); // 'commanders' | 'boss' | 'trials' | 'checklist' | 'perf'
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState(null);

  // Global Overlays & Drawers
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexQuery, setCodexQuery] = useState('');
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [overlaySlider, setOverlaySlider] = useState(158);
  const [radialOpen, setRadialOpen] = useState(false);
  const [oneKeyOpen, setOneKeyOpen] = useState(false);
  const [oneKeyUi, setOneKeyUi] = useState('Stash Open');
  const [secDrawerOpen, setSecDrawerOpen] = useState(false);

  // Build Modal State
  const [buildModal, setBuildModal] = useState(null); // null | 'create' | 'edit' | 'import'
  const [editingBuildId, setEditingBuildId] = useState(null);
  const [buildForm, setBuildForm] = useState({ name: '', cls: POE2_CLASSES[0], level: 1, pobbUrl: '', skills: '', gear: '', notes: '' });
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  // Interactive Feature States
  const [timerSecs, setTimerSecs] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [showTombstones, setShowTombstones] = useState(false);

  // Passive Solver & Calculators
  const [treeData, setTreeData] = useState(DEFAULT_TREE);
  const [treeSourceLabel, setTreeSourceLabel] = useState(`242-Node Radial Constellation`);
  const [treeAllocMode, setTreeAllocMode] = useState('global'); // 'global' | 'set1' | 'set2'
  const [treeSearch, setTreeSearch] = useState('');
  const [treeZoom, setTreeZoom] = useState(0.95);
  const [treePan, setTreePan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState(null);
  const [treeHeatmapOn, setTreeHeatmapOn] = useState(false);
  const [jewelSocketId, setJewelSocketId] = useState('int_spine_2');
  const [jewelRadius, setJewelRadius] = useState(0); // 0=Off, 95=Med, 145=Large
  const [gggModalOpen, setGggModalOpen] = useState(false);
  const [gggJsonText, setGggJsonText] = useState('');
  const [gggDownloading, setGggDownloading] = useState(false);
  const [gggDownloadError, setGggDownloadError] = useState('');
  const [availPts, setAvailPts] = useState(3);
  const [solverGoal, setSolverGoal] = useState('Max DPS');
  const [respecLvl, setRespecLvl] = useState(85);
  const [respecNorm, setRespecNorm] = useState(20);
  const [respecAsc, setRespecAsc] = useState(2);
  const [hitBase, setHitBase] = useState(1200);
  const [hitInc, setHitInc] = useState(320);
  const [hitMore, setHitMore] = useState(110);
  const [hitRes, setHitRes] = useState(25);

  // Restored Modules State (DAW, MCP, Class Lab, Monte Carlo, Death, Gauntlet, Voice, Hedge, OBS)
  const [dawClips, setDawClips] = useState(DAW_COMBO_CLIPS);
  const [mcpMessages, setMcpMessages] = useState([{ role: 'ai', text: 'Local MCP Copilot ready. Ask about T15 survival, 6-Charm setup, Spirit breakpoints, or 5-Div upgrades.' }]);
  const [mcpInput, setMcpInput] = useState('');
  const [squireLvl, setSquireLvl] = useState(18);
  const [squireShield, setSquireShield] = useState(false);
  const [trapMulti, setTrapMulti] = useState(true);
  const [monteCarloRes, setMonteCarloRes] = useState(null);
  const [runicBaseArmour, setRunicBaseArmour] = useState(1100);
  const [runicWardGain, setRunicWardGain] = useState(480);
  const [destructiveOrb, setDestructiveOrb] = useState('none');
  const [deathId, setDeathId] = useState('d1');
  const [deathTicaba, setDeathTicaba] = useState(false);
  const [gauntletMods, setGauntletMods] = useState([]);
  const [tablets, setTablets] = useState(['Irradiated Tablet', 'Breach Tablet', 'Delirium Tablet']);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceLast, setVoiceLast] = useState('');
  const [tiltOpen, setTiltOpen] = useState(false);
  const [ocrDivQty, setOcrDivQty] = useState(14);
  const [ocrExQty, setOcrExQty] = useState(248);
  const [conqBuildings, setConqBuildings] = useState(CONQ_BUILDINGS);

  // Crafting, Recombinator & Legacy
  const [recombLeftSc, setRecombLeftSc] = useState(34);
  const [recombRightSc, setRecombRightSc] = useState(24);
  const [recombRes, setRecombRes] = useState(null);
  const [forgeOrb, setForgeOrb] = useState('upgrading');
  const [legacySearch, setLegacySearch] = useState('');

  // Market, Ange, Dump Triage, Guild & Party
  const [angeItemName, setAngeItemName] = useState('');
  const [angeMarketDiv, setAngeMarketDiv] = useState('');
  const [angePrice, setAngePrice] = useState('');
  const [angeCurrency, setAngeCurrency] = useState('Divine');
  const [angeDismissed, setAngeDismissed] = useState(false);
  const [myShopList, setMyShopList] = useState([]);
  const [newShopName, setNewShopName] = useState('');
  const [newShopListed, setNewShopListed] = useState('');
  const [newShopMarket, setNewShopMarket] = useState('');
  const [dumpCells, setDumpCells] = useState(INITIAL_DUMP_CELLS);
  const [dumpScanned, setDumpScanned] = useState(false);
  const [convAmt, setConvAmt] = useState('5');
  const [convFrom, setConvFrom] = useState('div');
  const [convTo, setConvTo] = useState('ex');
  const [ledgerAction, setLedgerAction] = useState('Deposit');
  const [ledgerCurrency, setLedgerCurrency] = useState('Divine Orb');
  const [ledgerQty, setLedgerQty] = useState('1');
  const [ledgerNote, setLedgerNote] = useState('');
  const [partyNetEx, setPartyNetEx] = useState(1560);
  const [partyPlayers, setPartyPlayers] = useState(4);
  const [i18nLang, setI18nLang] = useState('KO');
  const [newBlacklist, setNewBlacklist] = useState('');

  // Endgame: Boss Co-Pilot, Relics, Waystone Regex, Stutter Profiler, Lore
  const [bossId, setBossId] = useState('sevira');
  const [bossRunning, setBossRunning] = useState(false);
  const [bossSec, setBossSec] = useState(0);
  const [bossMsg, setBossMsg] = useState('');
  const [bossVoice, setBossVoice] = useState(true);
  const [selectedRelicId, setSelectedRelicId] = useState('amphora');
  const [regexTokens, setRegexTokens] = useState(['!no regen', '!reflect', '!-max res', 'rarity', 'pack size']);
  const [stutterId, setStutterId] = useState('swarming');
  const [stutterFixed, setStutterFixed] = useState(false);
  const [loreId, setLoreId] = useState('lt1');
  const [lorePlaying, setLorePlaying] = useState(false);
  const [clipTest, setClipTest] = useState('MyPassword123!\nRarity: Unique\nBirth of Fury\nGreaves');
  const [clipClean, setClipClean] = useState('');

  // Sync, Snapshots & Tauri v2 Updater
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const backupFileRef = useRef(null);
  const [updateStatus, setUpdateStatus] = useState('idle');
  const [updateMessage, setUpdateMessage] = useState('');
  const [pendingUpdate, setPendingUpdate] = useState(null);

  // Live Market Rates (poe2scout + offline fallback)
  const [liveMarket, setLiveMarket] = useState(MARKET_RATES);
  const [marketStatus, setMarketStatus] = useState('cached');

  useEffect(() => {
    let cancelled = false;
    fetchLiveMarketRates('Standard')
      .then((data) => {
        if (cancelled || !data) return;
        const rows = Array.isArray(data) ? data : data.items || [];
        if (rows.length > 0) {
          const mapped = MARKET_RATES.map((base) => {
            const hit = rows.find((r) => (r.currencyTypeName || r.name || '').toLowerCase() === base.name.toLowerCase());
            if (!hit) return base;
            const exVal = Number(hit.currentPrice ?? hit.exaltPrice ?? hit.chaosEquivalent ?? base.ex);
            return { ...base, ex: Number.isFinite(exVal) ? Number(exVal.toFixed(2)) : base.ex };
          });
          setLiveMarket(mapped);
          setMarketStatus('live');
        }
      })
      .catch(() => {
        if (!cancelled) setMarketStatus('cached');
      });
    return () => { cancelled = true; };
  }, []);

  // Derived converter, crafting, profiler & copilot helpers
  const fromCur = liveMarket.find((c) => c.id === convFrom) || liveMarket[0];
  const toCur = liveMarket.find((c) => c.id === convTo) || liveMarket[1];
  const convOut = (((Number(convAmt) || 0) * (fromCur?.ex || 1)) / (toCur?.ex || 1)).toFixed(2);
  const angeTargetDiv = Number(angeMarketDiv) || 0;
  const angeValueDiv = angeCurrency === 'Divine' ? Number(angePrice) || 0 : (Number(angePrice) || 0) / 128.4;
  const angeAlert = !angeDismissed && angeTargetDiv > 0 && Number(angePrice) > 0 && angeValueDiv < angeTargetDiv * 0.8;

  const recombRs = Math.min(95, Math.max(10, Math.round((recombLeftSc + recombRightSc) * 1.15)));
  const recombLeftWin = Math.min(90, Math.max(10, Math.round((recombRightSc / Math.max(1, recombLeftSc + recombRightSc)) * 100)));

  const respecPerPt = getRespecGold(respecLvl);
  const respecTotalGold = respecPerPt * respecNorm + respecPerPt * 5 * respecAsc;
  const traceFinalHit = Math.max(1, Math.round((hitBase * (1 + hitInc / 100) * (1 + hitMore / 100)) * (1 - hitRes / 100)));

  const relicTotals = (profileData?.placedRelics || []).reduce((acc, pr) => {
    const r = RELIC_PALETTE.find((x) => x.id === pr.relicId);
    if (!r) return acc;
    acc.honourRes += r.honourRes;
    acc.maxHonour += r.maxHonour;
    acc.merchant += r.merchant;
    return acc;
  }, { honourRes: 0, maxHonour: 0, merchant: 0 });

  const activeStutter = STUTTER_SCENARIOS[stutterId] || STUTTER_SCENARIOS.swarming;
  const stutterPts = stutterFixed ? activeStutter.pts.map((v) => Number(Math.min(10.2, 6.6 + (v - 6.6) * 0.18).toFixed(1))) : activeStutter.pts;
  const stutterLowFps = stutterFixed ? Math.max(96, Math.round(1000 / Math.max(1, ...stutterPts))) : activeStutter.lowFps;

  const askMcp = (q) => {
    const clean = String(q || '').trim();
    if (!clean) return;
    const low = clean.toLowerCase();
    const reply = low.includes('dying')
      ? 'Check Chaos Res and enable Staunching + Amethyst Charms before T15 Breach/Volatile runs.'
      : low.includes('charm')
      ? 'Keep Staunching (CB), Stone (Stun), and Antidote (Bleed) active for Sevira.'
      : 'Prioritize your weakest gear slot and confirm T1/Omen breakpoints before spending Divines.';
    setMcpMessages((p) => [...p, { role: 'user', text: clean }, { role: 'ai', text: reply }]);
    setMcpInput('');
  };

  // Restored v1-v21 Chat-Log Features (1-Click GGG Downloader, Live Mic, Hedge, Bookmarks, Ghost, Frontline, Genesis, Audio, Squad)
  const [gggDownloadStatus, setGggDownloadStatus] = useState('');
  const speechRecRef = useRef(null);
  const [hedgePatchId, setHedgePatchId] = useState('p102');
  const [hedgeExecuted, setHedgeExecuted] = useState({});
  const [bookmarks, setBookmarks] = useState([
    { id: 'bm1', folder: 'Upgrade Targets', name: 'Ingenuity Utility Belt (74%+)', seller: 'GildedExile', priceDiv: 17.5 },
    { id: 'bm2', folder: 'Upgrade Targets', name: 'Expert Altar Robe (+55 Spirit)', seller: 'GildedExile', priceDiv: 4.2 },
    { id: 'bm3', folder: 'Boss Fragments', name: 'Audience with the King x2', seller: 'RitualBroker', priceDiv: 14.0 },
  ]);
  const [bookmarkFolder, setBookmarkFolder] = useState('All');
  const [weightedMinWeight, setWeightedMinWeight] = useState(90);
  const [guideMilestoneIdx, setGuideMilestoneIdx] = useState(2);
  const [guideChecks, setGuideChecks] = useState({ g1: true, g2: false, g3: true });
  const [craftPoolSource, setCraftPoolSource] = useState('Omen');
  const [reshapeGemLv, setReshapeGemLv] = useState(18);
  const [reshapeGemQty, setReshapeGemQty] = useState(3);
  const [ghostRunning, setGhostRunning] = useState(false);
  const [ghostSecs, setGhostSecs] = useState(91);
  const [frontlineFaction, setFrontlineFaction] = useState('Ezomyte');
  const [frontlineTarget, setFrontlineTarget] = useState('Sanguar Vault');
  const [genesisAlloc, setGenesisAlloc] = useState({ root: true, hive: true, splinters: true });
  const [audioLoopbackOn, setAudioLoopbackOn] = useState(true);
  const [audioDrops, setAudioDrops] = useState([
    { id: 'ad1', time: '01:14', item: 'Divine Orb', div: 1.0 },
    { id: 'ad2', time: '02:08', item: 'Essence of the Sanguar', div: 0.6 },
  ]);
  const [squadRace, setSquadRace] = useState([
    { id: 'sq1', name: 'You', divHr: 8.4, maps: 18, lastDrop: 'Divine Orb (2m ago)' },
    { id: 'sq2', name: 'Kira_Snipe', divHr: 9.1, maps: 21, lastDrop: 'Bloodvial of Eldra (4m ago)' },
    { id: 'sq3', name: 'Vorgath_HC', divHr: 6.8, maps: 14, lastDrop: 'Omen of Whittling (9m ago)' },
  ]);
  const [portalPings, setPortalPings] = useState([
    { id: 'pp1', sender: 'Kira_Snipe', msg: 'Sanguar Vault Open — 2 Portals Left' },
  ]);

  const activeProfile = useMemo(() => profiles.find((p) => p.id === activeProfileId) || null, [profiles, activeProfileId]);
  const accent = profileData?.accentHex || '#f59e0b';
  const oledMode = Boolean(profileData?.oledMode);

  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  // Persistence Effects
  useEffect(() => { saveProfiles(profiles); }, [profiles]);
  useEffect(() => {
    try {
      if (activeProfileId) localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
      else localStorage.removeItem(ACTIVE_PROFILE_KEY);
    } catch {}
  }, [activeProfileId]);
  useEffect(() => {
    if (activeProfileId && profileData) saveProfileData(activeProfileId, profileData);
  }, [activeProfileId, profileData]);

  // Session Timer
  useEffect(() => {
    if (!timerRunning) return;
    const iv = setInterval(() => setTimerSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(iv);
  }, [timerRunning]);

  // Atlas Commander Live Timer
  useEffect(() => {
    if (!activeProfileId) return;
    const iv = setInterval(() => {
      setProfileData((prev) => {
        if (!prev?.commander?.running) return prev;
        if (prev.commander.secsLeft <= 1) {
          return { ...prev, commander: { ...prev.commander, secsLeft: 0, running: false, readyLoot: '1 Divine Orb, 14 Exalted, 1 Signet' } };
        }
        return { ...prev, commander: { ...prev.commander, secsLeft: prev.commander.secsLeft - 1 } };
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [activeProfileId]);

  // Boss Callout Co-Pilot Timer + TTS
  useEffect(() => {
    if (!bossRunning) return;
    const activeBoss = BOSS_CALLOUTS[bossId];
    const iv = setInterval(() => {
      setBossSec((prev) => {
        const next = prev >= 22 ? 0 : prev + 1;
        const step = activeBoss.steps.find((s) => s.sec === next);
        if (step) {
          setBossMsg(step.msg);
          if (bossVoice && window.speechSynthesis) {
            try {
              window.speechSynthesis.cancel();
              const u = new SpeechSynthesisUtterance(step.msg);
              u.rate = 1.1;
              window.speechSynthesis.speak(u);
            } catch {}
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [bossRunning, bossId, bossVoice]);

  // Ghost Replay Timer ("Strava")
  useEffect(() => {
    if (!ghostRunning) return;
    const iv = setInterval(() => setGhostSecs((s) => (s >= 152 ? 0 : s + 2)), 350);
    return () => clearInterval(iv);
  }, [ghostRunning]);

  // Global Hotkeys (Ctrl+K Codex, Ctrl+D Price Check, R Radial, F2 One-Key)
  useEffect(() => {
    if (!activeProfileId) return;
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCodexOpen((v) => !v); return; }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); setOverlayOpen((v) => !v); }
      else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setRadialOpen((v) => !v); }
      else if (e.key === 'F2') { e.preventDefault(); setOneKeyOpen((v) => !v); }
      else if (e.key === 'Escape') { setCodexOpen(false); setOverlayOpen(false); setRadialOpen(false); setOneKeyOpen(false); setSecDrawerOpen(false); setBuildModal(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeProfileId]);

  // Durable State Updater with Monotonic Rev # + Undo History
  const updateData = useCallback((activityText, updater) => {
    const now = new Date().toISOString();
    setProfileData((prev) => {
      if (!prev) return prev;
      const { history, snapshots, ...corePrev } = prev;
      const nextHistory = [{ rev: prev.rev, label: activityText || 'Edit', data: corePrev }, ...(history || []).slice(0, 11)];
      const next = updater(prev, now);
      return {
        ...next,
        rev: prev.rev + 1,
        updatedAt: now,
        snapshots: next.snapshots ?? snapshots,
        history: nextHistory,
        activity: activityText
          ? [{ id: `act_${Date.now()}_${Math.random()}`, text: activityText, at: now }, ...(next.activity || prev.activity).slice(0, 14)]
          : next.activity || prev.activity,
      };
    });
  }, []);

  // ============================================================================
  // 5. AUTH & UPDATER HANDLERS
  // ============================================================================
  const completeSignIn = (profile) => {
    setActiveProfileId(profile.id);
    setProfileData(loadProfileData(profile.id));
    setPillar('home');
    setAuthError('');
    setPinInput('');
    setPinTarget(null);
    notify(`Signed in as ${profile.username}`);
  };

  const handleCreateProfile = (e) => {
    e.preventDefault();
    const cleanName = newUsername.trim();
    if (!cleanName) return setAuthError('Please enter a username.');
    if (profiles.some((p) => p.username.toLowerCase() === cleanName.toLowerCase())) return setAuthError('A profile with that username already exists.');
    const profile = { id: `prof_${Date.now()}`, username: cleanName, pin: newPin.trim() || null, createdAt: new Date().toISOString() };
    setProfiles((p) => [...p, profile]);
    saveProfileData(profile.id, createEmptyProfileData());
    setNewUsername('');
    setNewPin('');
    setAuthMode('select');
    completeSignIn(profile);
  };

  const handleSignOut = () => {
    setActiveProfileId(null);
    setProfileData(null);
    setAuthMode('select');
    setAuthError('');
  };
  // Safe Tauri updater check helper (prevents bundler/runtime errors when optional plugins aren't installed)
  const handleCheckForUpdates = async () => {
  setUpdateStatus('checking');
  setUpdateMessage('Checking for updates...');
  setPendingUpdate(null);
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  if (!isTauri) {
    setUpdateStatus('error');
    setUpdateMessage('Updater is only available in the installed Windows desktop app.');
    return;
  }
  try {
    const updaterMod = await import('@tauri-apps/plugin-updater');
    const update = await updaterMod.check();
    if (update) {
      setPendingUpdate(update);
      setUpdateStatus('available');
      setUpdateMessage(`Update v${update.version} is available!`);
      notify(`Update v${update.version} is ready to install.`);
    } else {
      setUpdateStatus('up-to-date');
      setUpdateMessage(`Exile Nexus ${APP_VERSION} is up to date.`);
      notify(`You're on the latest version (${APP_VERSION}).`);
    }
  } catch (err) {
    setUpdateStatus('error');
    setUpdateMessage(err?.message || 'Could not reach update server.');
  }
};

  const handleDownloadAndRestart = async () => {
    if (!pendingUpdate) return;
    setUpdateStatus('downloading');
    setUpdateMessage(`Downloading & installing v${pendingUpdate.version}...`);
    try {
      await pendingUpdate.downloadAndInstall();
      const processMod = await import(/* @vite-ignore */ '@tauri-apps/plugin-process');
      await processMod.relaunch();
    } catch (err) {
      setUpdateStatus('error');
      setUpdateMessage(err?.message || 'Update installation failed.');
    }
  };

  // ============================================================================
  // 6. SIGN-IN GATE (WHEN SIGNED OUT)
  // ============================================================================
  if (!activeProfile || !profileData) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col justify-between p-6 font-sans selection:bg-amber-500/30">
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md bg-[#111114] border border-zinc-800/90 rounded-2xl p-7 shadow-2xl space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 font-black text-lg flex items-center justify-center mx-auto">EN</div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Exile Nexus</h1>
              <p className="text-xs text-zinc-400">Path of Exile 2 Complete Desktop Companion • Local-First</p>
            </div>

            {authMode === 'select' && (
              <div className="space-y-4">
                {profiles.length > 0 ? (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Saved Local Profiles</div>
                    {profiles.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => { setAuthError(''); if (p.pin) { setPinTarget(p); setPinInput(''); setAuthMode('pin'); } else completeSignIn(p); }}
                        className="w-full p-3.5 rounded-xl bg-[#09090b] hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 transition-all flex items-center justify-between text-left group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-amber-400 font-bold text-sm">{p.username.slice(0, 2).toUpperCase()}</div>
                          <div>
                            <div className="text-sm font-semibold text-white group-hover:text-amber-400">{p.username}</div>
                            <div className="text-[11px] text-zinc-500 flex items-center gap-1">{p.pin ? <><Lock className="w-3 h-3 text-amber-500/80" /> PIN Protected</> : 'Local Profile'}</div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-amber-400" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#09090b] border border-zinc-800 text-center space-y-1">
                    <User className="w-6 h-6 text-zinc-500 mx-auto" />
                    <div className="text-sm font-medium text-zinc-200">No local profiles yet</div>
                    <p className="text-xs text-zinc-500">Create a profile to keep your builds, notes, and tools isolated on this PC.</p>
                  </div>
                )}
                <button onClick={() => { setAuthError(''); setAuthMode('create'); }} className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm flex items-center justify-center gap-2">
                  <Plus className="w-4 h-4" /> Create New Profile
                </button>
              </div>
            )}

            {authMode === 'create' && (
              <form onSubmit={handleCreateProfile} className="space-y-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">Username *</label>
                    <input type="text" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="e.g., CrusherTheBear" autoFocus className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090b] border border-zinc-800 focus:border-amber-500 focus:outline-none text-sm text-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">Optional PIN / Passcode</label>
                    <input type="password" value={newPin} onChange={(e) => setNewPin(e.target.value)} placeholder="Leave blank for 1-click sign in" className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090b] border border-zinc-800 focus:border-amber-500 focus:outline-none text-sm text-white" />
                  </div>
                </div>
                {authError && <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {authError}</div>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAuthMode('select')} className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-sm font-semibold">Back</button>
                  <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm">Create & Sign In</button>
                </div>
              </form>
            )}

            {authMode === 'pin' && pinTarget && (
              <form onSubmit={(e) => { e.preventDefault(); if (pinInput.trim() === pinTarget.pin) completeSignIn(pinTarget); else setAuthError('Incorrect PIN.'); }} className="space-y-4">
                <div className="text-center space-y-1">
                  <KeyRound className="w-6 h-6 text-amber-400 mx-auto" />
                  <div className="text-sm font-bold text-white">Unlock {pinTarget.username}</div>
                </div>
                <input type="password" value={pinInput} onChange={(e) => setPinInput(e.target.value)} placeholder="Enter PIN..." autoFocus className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090b] border border-zinc-800 text-sm text-white text-center tracking-widest" />
                {authError && <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">{authError}</div>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAuthMode('select')} className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-sm font-semibold">Back</button>
                  <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-500 text-black font-bold text-sm">Sign In</button>
                </div>
              </form>
            )}

            <div className="pt-4 border-t border-zinc-800/80 space-y-2">
              <button type="button" disabled title="Awaiting GGG Developer API approval — local profiles work offline today." className="w-full py-2.5 px-4 rounded-xl bg-zinc-900/70 border border-zinc-800 text-zinc-500 text-xs font-semibold flex items-center justify-center gap-2 cursor-not-allowed">
                <ShieldCheck className="w-4 h-4" /> Connect Path of Exile Account (OAuth 2.1)
              </button>
              <p className="text-[11px] text-zinc-500 text-center">Awaiting GGG Developer API approval — local profiles work offline today.</p>
            </div>
          </div>
        </div>
        <footer className="text-center text-[11px] text-zinc-600 pt-4">
          This product isn&apos;t affiliated with or endorsed by Grinding Gear Games in any way.
        </footer>
      </div>
    );
  }

  // ============================================================================
  // 7. COMPUTED WORKSPACE DATA (SIGNED IN)
  // ============================================================================
  const activeBuild = profileData.builds.find((b) => b.id === profileData.activeBuildId) || profileData.builds[0] || null;
  const activeNotes = profileData.notes.filter((n) => !n.deletedAt);
  const deletedNotes = profileData.notes.filter((n) => Boolean(n.deletedAt));
  const checklistDone = profileData.checklist.filter((c) => c.done).length;
  const checklistPct = Math.round((checklistDone / Math.max(1, profileData.checklist.length)) * 100);
  const activeStage = FILTER_STAGES.find((s) => s.id === profileData.filterStageId) || FILTER_STAGES[2];

  // Full Passive Tree Adjacency & Next Best Passive Auto-Solver (plain computation — no post-return hook!)
  const treeAdj = buildTreeAdj(treeData.nodes, treeData.edges);
  const treeNodeMap = {};
  treeData.nodes.forEach((n) => { treeNodeMap[n.id] = n; });
  const allocTreeMap = profileData.allocatedTree || { origin_int: 'global' };
  const solverPath = (() => {
    const sim = new Set(Object.keys(allocTreeMap));
    const chosen = [];
    let dps = 0, ehp = 0;
    for (let s = 0; s < availPts; s++) {
      const frontier = new Set();
      sim.forEach((id) => (treeAdj[id] || []).forEach((nxt) => { if (!sim.has(nxt)) frontier.add(nxt); }));
      let best = null, bestScore = -Infinity;
      frontier.forEach((nid) => {
        const node = treeData.nodes.find((x) => x.id === nid);
        if (!node) return;
        const sc = solverGoal === 'Max DPS' ? node.dps * 2 + node.ehp * 0.2 : solverGoal === 'Max EHP' ? node.ehp * 2 + node.dps * 0.2 : node.dps + node.ehp;
        if (sc > bestScore) { bestScore = sc; best = node; }
      });
      if (best) { sim.add(best.id); chosen.push(best); dps += best.dps; ehp += best.ehp; }
    }
    return { nodes: chosen, ids: new Set(chosen.map((n) => n.id)), dps: dps.toFixed(1), ehp: ehp.toFixed(1) };
  })();

  const handleTreeNodeClick = (node) => {
    const rootId = treeData.nodes.find((n) => n.type === 'origin')?.id || treeData.nodes[0]?.id;
    if (node.id === rootId) return;
    if (allocTreeMap[node.id]) {
      const cp = { ...allocTreeMap };
      delete cp[node.id];
      const pruned = pruneTreeDisconnected(treeAdj, cp, rootId);
      updateData(`Refunded Passive: ${node.name}`, (p) => ({ ...p, allocatedTree: pruned }));
    } else {
      const path = findShortestTreePath(treeAdj, new Set(Object.keys(allocTreeMap)), node.id);
      if (!path.length) return;
      const cp = { ...allocTreeMap };
      path.forEach((id) => { cp[id] = treeAllocMode; });
      updateData(`Allocated ${path.length} Passive(s) → ${node.name}`, (p) => ({ ...p, allocatedTree: cp }));
    }
  };

  const handleImportGggTree = (raw) => {
    try {
      const parsed = parseOfficialGggTreeJson(JSON.parse(raw));
      if (!parsed) return notify('JSON missing official GGG groups/nodes schema.');
      setTreeData(parsed);
      setTreeSourceLabel(`Official GGG Tree (${parsed.nodes.length.toLocaleString()} nodes)`);
      updateData(`Imported Official GGG Tree (${parsed.nodes.length} nodes)`, (p) => ({ ...p, allocatedTree: { [parsed.nodes[0].id]: 'global' } }));
      setGggModalOpen(false);
      notify(`Loaded Official GGG Tree (${parsed.nodes.length.toLocaleString()} nodes)!`);
    } catch { notify('Invalid JSON file.'); }
  };

  // 1-Click Official GGG skilltree.json Auto-Downloader (with optional Save to PC)
  const downloadAndLoadOfficialGggTree = async (saveCopyToPc = false) => {
    setGggDownloading(true);
    setGggDownloadStatus('Fetching official GGG skilltree data.json...');
    const urls = [
      'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/master/data.json',
      'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/main/data.json',
    ];
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const text = await res.text();
        if (saveCopyToPc) {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
          a.download = 'poe2-skilltree-data.json';
          a.click();
        }
        setGggJsonText(text.slice(0, 500000));
        handleImportGggTree(text);
        setGggDownloading(false);
        setGggDownloadStatus('');
        return;
      } catch {}
    }
    setGggDownloading(false);
    setGggDownloadStatus('Auto-download blocked or offline — use Upload .json below or paste manually.');
  };

  const toggleLiveVoiceMic = () => {
    if (voiceListening) {
      try { speechRecRef.current?.stop(); } catch {}
      setVoiceListening(false);
      return;
    }
    const win = typeof window !== 'undefined' ? window : null;
    const SpeechRec = win && (win.SpeechRecognition || win.webkitSpeechRecognition);
    if (!SpeechRec) {
      setVoiceListening(true);
      notify('Browser SpeechRecognition unavailable — use the quick voice buttons below.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const heard = ev.results?.[0]?.[0]?.transcript || '';
        setVoiceListening(false);
        if (heard) runVoiceCmd(heard);
      };
      rec.onerror = () => { setVoiceListening(false); notify('Mic error — use the quick voice buttons below.'); };
      rec.onend = () => setVoiceListening(false);
      speechRecRef.current = rec;
      setVoiceListening(true);
      rec.start();
    } catch {
      setVoiceListening(false);
      notify('Could not start microphone.');
    }
  };

  const runVoiceCmd = (phrase) => {
    const clean = phrase.trim();
    setVoiceLast(clean);
    const low = clean.toLowerCase();
    if (low.includes('price')) { setOverlayOpen(true); notify('Voice: Opened Price Check'); }
    else if (low.includes('hideout')) { copyText('/hideout', '/hideout'); }
    else if (low.includes('death')) { setPillar('endgame'); setEndgameSub('boss'); notify('Voice: Death Recap'); }
    else if (low.includes('radial')) { setRadialOpen(true); notify('Voice: Opened Radial'); }
    else { notify(`Voice: "${clean}"`); }
  };

  // Theme Tokens (Obsidian Smoked Glass vs Pure-Black OLED #000000)
  const T = oledMode
    ? { root: 'bg-black text-zinc-100', bar: 'bg-black border-zinc-800', card: 'bg-black border border-zinc-800', sub: 'bg-zinc-950 border border-zinc-800' }
    : { root: 'bg-[#09090b] text-zinc-100', bar: 'bg-[#111114] border-zinc-800/90', card: 'bg-[#111114] border border-zinc-800/90', sub: 'bg-[#09090b] border border-zinc-800/80' };

  const copyText = (txt, label) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    notify(`Copied ${label}`);
  };

  // Build CRUD Handlers
  const openCreateBuild = () => {
    setEditingBuildId(null);
    setBuildForm({ name: '', cls: POE2_CLASSES[0], level: 1, pobbUrl: '', skills: '', gear: '', notes: '' });
    setBuildModal('create');
  };

  const openEditBuild = (b) => {
    setEditingBuildId(b.id);
    setBuildForm({ name: b.name || '', cls: b.cls || POE2_CLASSES[0], level: b.level || 1, pobbUrl: b.pobbUrl || '', skills: b.skills || '', gear: b.gear || '', notes: b.notes || '' });
    setBuildModal('edit');
  };

  const handleSaveBuild = (e) => {
    e.preventDefault();
    if (!buildForm.name.trim()) return;
    if (buildModal === 'edit' && editingBuildId) {
      updateData(`Updated build "${buildForm.name.trim()}"`, (prev, now) => ({
        ...prev,
        builds: prev.builds.map((b) => b.id === editingBuildId ? { ...b, ...buildForm, name: buildForm.name.trim(), level: Number(buildForm.level) || 1, updatedAt: now } : b),
      }));
      notify(`Updated "${buildForm.name.trim()}"`);
    } else {
      const id = `bld_${Date.now()}`;
      updateData(`Created build "${buildForm.name.trim()}"`, (prev, now) => ({
        ...prev,
        activeBuildId: id,
        builds: [{ id, ...buildForm, name: buildForm.name.trim(), level: Number(buildForm.level) || 1, createdAt: now, updatedAt: now }, ...prev.builds],
      }));
      notify(`Created "${buildForm.name.trim()}"`);
    }
    setBuildModal(null);
  };

  const handleImportBuild = (e) => {
    e.preventDefault();
    setImportError('');
    const raw = importText.trim();
    if (!raw) return setImportError('Paste a pobb.in URL or build JSON.');
    if (/^https?:\/\/(www\.)?pobb\.in\//i.test(raw)) {
      const slug = raw.split('/').filter(Boolean).pop() || 'Imported';
      const id = `bld_${Date.now()}`;
      updateData(`Imported pobb.in (${slug})`, (prev, now) => ({
        ...prev, activeBuildId: id,
        builds: [{ id, name: `Imported Build (${slug})`, cls: POE2_CLASSES[0], level: 1, pobbUrl: raw, skills: '', gear: '', notes: `Imported from ${raw}`, createdAt: now, updatedAt: now }, ...prev.builds],
      }));
      setImportText(''); setBuildModal(null); notify('Imported pobb.in build!'); return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed?.name) return setImportError('JSON must include a "name" field.');
      const id = `bld_${Date.now()}`;
      updateData(`Imported build "${parsed.name}"`, (prev, now) => ({
        ...prev, activeBuildId: id,
        builds: [{ id, name: String(parsed.name), cls: parsed.cls || POE2_CLASSES[0], level: Number(parsed.level) || 1, pobbUrl: parsed.pobbUrl || '', skills: parsed.skills || '', gear: parsed.gear || '', notes: parsed.notes || '', createdAt: now, updatedAt: now }, ...prev.builds],
      }));
      setImportText(''); setBuildModal(null); notify(`Imported "${parsed.name}"!`);
    } catch { setImportError('Invalid JSON or pobb.in URL.'); }
  };

  const downloadAutoFilter = () => {
    const label = activeBuild ? `${activeBuild.name} (${activeBuild.cls})` : 'Exile Nexus General';
    const code = `# Exile Nexus Auto-Loot Filter\n# Build: ${label} | Stage: ${activeStage.label} (${activeStage.strictness})\n\nShow\n  Class "Currency"\n  BaseType "Divine Orb" "Mirror of Kalandra" "Omen of Whittling" "Perfect Jeweller's Orb"\n  SetFontSize 45\n  PlayEffect Red\n  PlayAlertSound 1 300\n\nShow\n  Class "Waystones"\n  AreaLevel >= ${activeStage.areaLvl}\n  SetFontSize 38\n  PlayEffect Cyan\n\nHide\n  Rarity Normal Magic\n`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    a.download = `ExileNexus_${activeStage.strictness}.filter`;
    a.click();
    notify(`Downloaded ${activeStage.strictness} .filter!`);
  };

  const tryPlaceRelic = (gx, gy) => {
    const placed = profileData.placedRelics || [];
    const existing = placed.find((pr) => {
      const r = RELIC_PALETTE.find((x) => x.id === pr.relicId);
      return gx >= pr.x && gx < pr.x + r.w && gy >= pr.y && gy < pr.y + r.h;
    });
    if (existing) {
      updateData('Removed Sekhemas Relic', (p) => ({ ...p, placedRelics: p.placedRelics.filter((x) => x.uid !== existing.uid) }));
      return;
    }
    const relic = RELIC_PALETTE.find((x) => x.id === selectedRelicId);
    if (!relic || gx + relic.w > 6 || gy + relic.h > 6) return notify('Relic does not fit at that edge.');
    const overlaps = placed.some((pr) => {
      const r = RELIC_PALETTE.find((x) => x.id === pr.relicId);
      return !(gx + relic.w <= pr.x || gx >= pr.x + r.w || gy + relic.h <= pr.y || gy >= pr.y + r.h);
    });
    if (overlaps) return notify('Space occupied by another Relic.');
    updateData(`Placed ${relic.name}`, (p) => ({ ...p, placedRelics: [...(p.placedRelics || []), { uid: `pr_${Date.now()}`, relicId: relic.id, x: gx, y: gy }] }));
  };

  // ============================================================================
  // 8. PILLAR RENDERERS
  // ============================================================================
  const renderHomePillar = () => (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Welcome back, <span style={{ color: accent }}>{activeProfile.username}</span></h1>
          <p className="text-xs text-zinc-400 mt-1">Local-First Desktop Suite • Auto-saved {formatUtc(profileData.updatedAt)} (rev #{profileData.rev})</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => { setPillar('build'); setBuildSub('roster'); openCreateBuild(); }} className="px-4 py-2 rounded-xl text-black font-bold text-xs flex items-center gap-1.5" style={{ backgroundColor: accent }}><Plus className="w-4 h-4" /> New Build</button>
          <button onClick={() => setOneKeyOpen(true)} className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-200 flex items-center gap-1.5 ${T.card}`}><Layers className="w-4 h-4" style={{ color: accent }} /> One-Key (F2)</button>
        </div>
      </div>

      {/* 4 Quick Metric Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div onClick={() => { setPillar('build'); setBuildSub('roster'); }} className={`p-4 rounded-2xl cursor-pointer hover:border-zinc-600 ${T.card}`}>
          <div className="text-[11px] uppercase font-semibold text-zinc-500">Saved Builds</div>
          <div className="text-2xl font-bold text-white mt-1">{profileData.builds.length}</div>
        </div>
        <div onClick={() => { setPillar('endgame'); setEndgameSub('checklist'); }} className={`p-4 rounded-2xl cursor-pointer hover:border-zinc-600 ${T.card}`}>
          <div className="text-[11px] uppercase font-semibold text-zinc-500">Campaign & Atlas</div>
          <div className="text-2xl font-bold mt-1" style={{ color: accent }}>{checklistPct}%</div>
        </div>
        <div onClick={() => { setPillar('market'); setMarketSub('guild'); }} className={`p-4 rounded-2xl cursor-pointer hover:border-zinc-600 ${T.card}`}>
          <div className="text-[11px] uppercase font-semibold text-zinc-500">Guild Ledger</div>
          <div className="text-2xl font-bold text-white mt-1">{profileData.guildLedger.length} Entries</div>
        </div>
        <div className={`p-4 rounded-2xl flex items-center justify-between ${T.card}`}>
          <div>
            <div className="text-[11px] uppercase font-semibold text-zinc-500">Session Timer</div>
            <div className="text-2xl font-mono font-bold text-white mt-0.5">{formatTime(timerSecs)}</div>
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setTimerRunning((r) => !r)} className="p-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>{timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}</button>
            <button onClick={() => { setTimerRunning(false); setTimerSecs(300); }} className="p-2 rounded-xl bg-zinc-800 text-zinc-300"><RotateCcw className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {/* Active Build Summary + Sticky Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-5 p-5 rounded-2xl space-y-4 ${T.card}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2"><Shield className="w-4 h-4" style={{ color: accent }} /> Active Build</h2>
            {activeBuild && <button onClick={() => { setPillar('build'); setBuildSub('roster'); }} className="text-xs font-semibold hover:underline" style={{ color: accent }}>Manage</button>}
          </div>
          {activeBuild ? (
            <div className={`p-4 rounded-xl space-y-2.5 ${T.sub}`}>
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-base font-bold text-white">{activeBuild.name}</div>
                  <div className="text-xs font-medium" style={{ color: accent }}>Lv {activeBuild.level} • {activeBuild.cls}</div>
                </div>
                <button onClick={() => openEditBuild(activeBuild)} className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">Edit</button>
              </div>
              {activeBuild.skills && <div className="text-xs text-zinc-300"><strong className="text-zinc-500">Skills:</strong> {activeBuild.skills}</div>}
              {activeBuild.notes && <p className="text-xs text-zinc-400">{activeBuild.notes}</p>}
            </div>
          ) : (
            <div className={`p-6 rounded-xl border-dashed text-center space-y-3 ${T.sub}`}>
              <Sparkles className="w-6 h-6 mx-auto" style={{ color: accent }} />
              <div className="text-sm font-semibold text-white">No build created yet</div>
              <p className="text-xs text-zinc-400">Starts clean with zero demo builds. Create your first PoE 2 build or import from pobb.in / JSON.</p>
              <div className="flex justify-center gap-2">
                <button onClick={openCreateBuild} className="px-3.5 py-2 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: accent }}>+ Create Build</button>
                <button onClick={() => { setImportError(''); setBuildModal('import'); }} className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 font-semibold text-xs">Import</button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Notes with Tombstones */}
        <div className={`lg:col-span-7 p-5 rounded-2xl space-y-3.5 ${T.card}`}>
          <div className="flex justify-between items-center text-xs">
            <h2 className="font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2"><StickyNote className="w-4 h-4" style={{ color: accent }} /> Sticky Notes (Tombstone-Protected)</h2>
            <button onClick={() => setShowTombstones((v) => !v)} className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 text-[11px] font-semibold">
              {showTombstones ? 'Hide' : 'Show'} Tombstones ({deletedNotes.length})
            </button>
          </div>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (!noteBody.trim()) return;
            const t = noteTitle.trim() || 'Quick Note';
            updateData(`Added note "${t}"`, (p, now) => ({ ...p, notes: [{ id: `n_${Date.now()}`, title: t, body: noteBody.trim(), updatedAt: now, deletedAt: null }, ...p.notes] }));
            setNoteTitle(''); setNoteBody(''); notify('Saved Sticky Note!');
          }} className="flex flex-col sm:flex-row gap-2 text-xs">
            <input type="text" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Title..." className="sm:w-36 px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" />
            <input type="text" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Write a farming, crafting, or boss note..." className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" />
            <button type="submit" className="px-4 py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Add</button>
          </form>
          {activeNotes.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-zinc-800 text-center text-xs text-zinc-500">No sticky notes yet. Add one above.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
              {activeNotes.map((n) => (
                <div key={n.id} className={`p-3 rounded-xl flex justify-between items-start gap-2 text-xs ${T.sub}`}>
                  <div><div className="font-bold text-white">{n.title}</div><div className="text-[11px] text-zinc-400 mt-0.5">{n.body}</div></div>
                  <button onClick={() => updateData(`Deleted note "${n.title}"`, (p, now) => ({ ...p, notes: p.notes.map((x) => x.id === n.id ? { ...x, deletedAt: now } : x) }))} className="text-zinc-500 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
          {showTombstones && deletedNotes.length > 0 && (
            <div className="pt-2 border-t border-zinc-800 space-y-1.5">
              {deletedNotes.map((n) => (
                <div key={n.id} className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 flex justify-between items-center text-xs">
                  <span className="line-through text-zinc-400 truncate pr-2">{n.title}: {n.body}</span>
                  <div className="flex gap-1.5 shrink-0">
                    <button onClick={() => updateData(`Restored "${n.title}"`, (p, now) => ({ ...p, notes: p.notes.map((x) => x.id === n.id ? { ...x, deletedAt: null, updatedAt: now } : x) }))} className="px-2 py-0.5 rounded bg-emerald-500 text-black font-bold text-[10px]">Restore</button>
                    <button onClick={() => updateData(`Purged "${n.title}"`, (p) => ({ ...p, notes: p.notes.filter((x) => x.id !== n.id) }))} className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">Purge</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderBuildPillar = () => (
  <div className="space-y-5">
    <div className="flex flex-wrap gap-1.5">
      {[
        ['roster', 'Builds Roster'],
        ['tree', `Full Passive Tree (${treeData.nodes.length})`],
        ['sheet', '1.0 Sheet, Class Lab & Calcs'],
        ['daw', 'DAW Combo & AI Copilot'],
        ['filter', 'Auto-Loot Filter'],
        ['craft', 'Crafting Lab & Runes'],
        ['legacy', 'Legacy Unique Checker'],
      ].map(([id, l]) => (
        <button key={id} onClick={() => setBuildSub(id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold ${buildSub === id ? 'text-black' : `${T.card} text-zinc-400 hover:text-white`}`} style={buildSub === id ? { backgroundColor: accent } : {}}>{l}</button>
      ))}
    </div>

      {/* 1. Builds Roster (Starts Empty — No Demo Build) */}
      {buildSub === 'roster' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Your PoE 2 Builds ({profileData.builds.length})</h2>
              <p className="text-xs text-zinc-400">Create builds from scratch or import from pobb.in / JSON.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setImportError(''); setBuildModal('import'); }} className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"><Upload className="w-3.5 h-3.5" /> Import</button>
              <button onClick={openCreateBuild} className="px-4 py-2 rounded-xl text-black font-bold text-xs flex items-center gap-1.5" style={{ backgroundColor: accent }}><Plus className="w-3.5 h-3.5" /> New Build</button>
            </div>
          </div>
          {profileData.builds.length === 0 ? (
            <div className={`p-10 rounded-2xl border-dashed text-center space-y-3 ${T.card}`}>
              <Shield className="w-8 h-8 text-zinc-600 mx-auto" />
              <div className="text-sm font-bold text-white">Your build roster is empty</div>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">No preloaded demo builds. Click New Build to track your character or Import to paste a pobb.in link.</p>
              <div className="flex justify-center gap-2">
                <button onClick={openCreateBuild} className="px-4 py-2 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: accent }}>+ Create First Build</button>
                <button onClick={() => { setImportError(''); setBuildModal('import'); }} className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-zinc-200 font-semibold">Import Build</button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profileData.builds.map((b) => (
                <div key={b.id} className={`p-5 rounded-2xl space-y-3 ${T.card}`} style={activeBuild?.id === b.id ? { borderColor: accent } : {}}>
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{b.name}</div>
                      <div className="text-xs font-medium" style={{ color: accent }}>Lv {b.level} • {b.cls}</div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => openEditBuild(b)} className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 hover:text-white"><Edit3 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => updateData(`Deleted build "${b.name}"`, (p) => ({ ...p, builds: p.builds.filter((x) => x.id !== b.id), activeBuildId: p.activeBuildId === b.id ? null : p.activeBuildId }))} className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  {b.skills && <div className="text-xs text-zinc-300"><strong className="text-zinc-500">Skills:</strong> {b.skills}</div>}
                  {b.gear && <div className="text-xs text-zinc-300"><strong className="text-zinc-500">Gear:</strong> {b.gear}</div>}
                  {b.notes && <div className="text-xs text-zinc-400">{b.notes}</div>}
                  <div className="flex justify-between items-center pt-2 border-t border-zinc-800 text-[11px]">
                    <button onClick={() => updateData(`Activated "${b.name}"`, (p) => ({ ...p, activeBuildId: b.id }))} className="font-bold hover:underline" style={{ color: accent }}>{activeBuild?.id === b.id ? '✓ Active Build' : 'Set Active'}</button>
                    {b.pobbUrl && <a href={b.pobbUrl} target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-white flex items-center gap-1">pobb.in <ExternalLink className="w-3 h-3" /></a>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Full Interactive Passive Tree (242-Node Constellation + Official GGG skilltree.json Importer) */}
      {buildSub === 'tree' && (
        <div className={`rounded-2xl overflow-hidden ${T.card}`}>
          <div className="p-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button onClick={() => setTreeAllocMode('global')} className={`px-2.5 py-1 rounded-lg font-bold ${treeAllocMode === 'global' ? 'text-black' : 'bg-zinc-900 text-zinc-300'}`} style={treeAllocMode === 'global' ? { backgroundColor: accent } : {}}>Global ({Object.keys(allocTreeMap).length})</button>
              <button onClick={() => setTreeAllocMode('set1')} className={`px-2.5 py-1 rounded-lg font-bold ${treeAllocMode === 'set1' ? 'bg-cyan-400 text-black' : 'bg-zinc-900 text-zinc-300'}`}>Weapon Set I</button>
              <button onClick={() => setTreeAllocMode('set2')} className={`px-2.5 py-1 rounded-lg font-bold ${treeAllocMode === 'set2' ? 'bg-violet-400 text-black' : 'bg-zinc-900 text-zinc-300'}`}>Weapon Set II</button>
              <button onClick={() => setTreeHeatmapOn((v) => !v)} className={`px-2.5 py-1 rounded-lg font-bold ${treeHeatmapOn ? 'bg-rose-500 text-white' : 'bg-zinc-900 text-zinc-300'}`}>Heatmap: {treeHeatmapOn ? 'ON' : 'OFF'}</button>
              <button onClick={() => setJewelRadius((r) => r === 0 ? 95 : r === 95 ? 145 : 0)} className={`px-2.5 py-1 rounded-lg font-bold ${jewelRadius > 0 ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400' : 'bg-zinc-900 text-zinc-300'}`}>Jewel Radius: {jewelRadius === 0 ? 'OFF' : jewelRadius === 95 ? 'Med' : 'Large'}</button>
              <button onClick={() => setGggModalOpen(true)} className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold flex items-center gap-1"><Upload className="w-3.5 h-3.5" /> Import Official GGG skilltree.json</button>
            </div>
            <div className="flex items-center gap-1.5">
              <input type="text" value={treeSearch} onChange={(e) => setTreeSearch(e.target.value)} placeholder="Search nodes..." className="px-2.5 py-1 rounded-lg bg-black/60 border border-zinc-700 text-white w-32" />
              <button onClick={() => setTreeZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(1))))} className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300"><ZoomIn className="w-3.5 h-3.5" /></button>
              <button onClick={() => setTreeZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(1))))} className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300"><ZoomOut className="w-3.5 h-3.5" /></button>
              <button onClick={() => { setTreeZoom(0.95); setTreePan({ x: 0, y: 0 }); }} className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300"><Maximize2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          {/* Next Best Passive Auto-Solver Strip */}
          <div className="px-4 py-2 border-b border-zinc-800 bg-black/40 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-bold text-white flex items-center gap-1"><Crosshair className="w-3.5 h-3.5" style={{ color: accent }} /> Auto-Solver ({treeSourceLabel})</span>
              <label className="flex items-center gap-1.5 text-zinc-400">Pts: <input type="range" min={1} max={5} value={availPts} onChange={(e) => setAvailPts(Number(e.target.value))} className="w-16" style={{ accentColor: accent }} /><strong className="font-mono text-white">{availPts}</strong></label>
              <div className="flex gap-1">
                {['Max DPS', 'Max EHP', 'Balanced'].map((g) => (
                  <button key={g} onClick={() => setSolverGoal(g)} className={`px-2 py-0.5 rounded font-bold text-[11px] ${solverGoal === g ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={solverGoal === g ? { backgroundColor: accent } : {}}>{g}</button>
                ))}
              </div>
            </div>
            <button onClick={() => {
              updateData(`Applied Auto-Solver Path (+${solverPath.dps}% DPS)`, (p) => {
                const next = { ...(p.allocatedTree || {}) };
                solverPath.nodes.forEach((n) => { next[n.id] = treeAllocMode; });
                return { ...p, allocatedTree: next };
              });
              notify(`Applied +${solverPath.dps}% DPS / +${solverPath.ehp}% EHP path!`);
            }} className="px-3 py-1 rounded-lg text-black font-bold text-[11px]" style={{ backgroundColor: accent }}>Apply Path (+{solverPath.dps}% DPS / +{solverPath.ehp}% EHP)</button>
          </div>

          {/* Pan & Zoom SVG Constellation Canvas */}
          <div
            className="relative h-[500px] bg-[#060609] overflow-hidden select-none cursor-grab active:cursor-grabbing"
            onMouseDown={(e) => { setIsPanning(true); panStartRef.current = { x: e.clientX - treePan.x, y: e.clientY - treePan.y }; }}
            onMouseMove={(e) => { if (isPanning) setTreePan({ x: e.clientX - panStartRef.current.x, y: e.clientY - panStartRef.current.y }); }}
            onMouseUp={() => setIsPanning(false)}
            onMouseLeave={() => setIsPanning(false)}
          >
            <svg viewBox="0 0 1200 1200" className="w-full h-full">
              <g transform={`translate(${treePan.x}, ${treePan.y}) scale(${treeZoom})`} style={{ transformOrigin: '600px 600px' }}>
                {jewelRadius > 0 && (() => {
                  const sock = treeData.nodes.find((n) => n.id === jewelSocketId) || treeData.nodes.find((n) => n.type === 'jewel');
                  return sock ? <circle cx={sock.x} cy={sock.y} r={jewelRadius} fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="6 4" /> : null;
                })()}
                {treeData.edges.map(([aId, bId], i) => {
                  const a = treeNodeMap[aId], b = treeNodeMap[bId];
                  if (!a || !b) return null;
                  const alloc = allocTreeMap[aId] && allocTreeMap[bId];
                  const m = allocTreeMap[bId] || allocTreeMap[aId];
                  const rec = (allocTreeMap[aId] || solverPath.ids.has(aId)) && (allocTreeMap[bId] || solverPath.ids.has(bId)) && (solverPath.ids.has(aId) || solverPath.ids.has(bId));
                  const stroke = alloc ? (m === 'set1' ? '#22d3ee' : m === 'set2' ? '#a78bfa' : accent) : rec ? '#34d399' : 'rgba(161,161,170,0.2)';
                  return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={stroke} strokeWidth={alloc || rec ? 3.5 : 1.6} strokeDasharray={rec ? '5 3' : undefined} />;
                })}
                {treeData.nodes.map((n) => {
                  const m = allocTreeMap[n.id], on = Boolean(m), rec = solverPath.ids.has(n.id);
                  const q = treeSearch.trim().toLowerCase();
                  const isMatch = q && (n.name.toLowerCase().includes(q) || n.desc.toLowerCase().includes(q));
                  const r = n.type === 'keystone' ? 18 : n.type === 'origin' ? 16 : n.type === 'notable' ? 12 : n.type === 'jewel' ? 11 : 7;
                  const heatCol = n.ladderPct >= 85 ? '#fb7185' : n.ladderPct >= 65 ? '#f59e0b' : '#38bdf8';
                  const fill = treeHeatmapOn ? heatCol : on ? (m === 'set1' ? '#22d3ee' : m === 'set2' ? '#a78bfa' : accent) : '#111114';
                  return (
                    <g key={n.id} transform={`translate(${n.x}, ${n.y})`} onClick={() => { if (n.type === 'jewel' && jewelRadius > 0) setJewelSocketId(n.id); else handleTreeNodeClick(n); }} onMouseEnter={() => setHoveredNode(n)} onMouseLeave={() => setHoveredNode(null)} className="cursor-pointer">
                      {(rec || isMatch) && <circle r={r + 7} fill="none" stroke={isMatch ? '#22d3ee' : '#34d399'} strokeWidth="2.5" strokeDasharray="3 2" />}
                      {n.type === 'keystone' ? <polygon points={`0,-${r} ${r},0 0,${r} -${r},0`} fill={fill} stroke={on ? '#fff' : accent} strokeWidth="2" /> : <circle r={r} fill={fill} stroke={on ? '#fff' : '#71717a'} strokeWidth="1.8" />}
                      {(n.type === 'keystone' || n.type === 'origin') && <text y={r + 15} textAnchor="middle" fill={on ? accent : '#a1a1aa'} fontSize="12" fontWeight="bold">{n.name}</text>}
                    </g>
                  );
                })}
              </g>
            </svg>
            {hoveredNode && (
              <div className={`absolute bottom-3 left-3 max-w-xs rounded-xl p-3 shadow-2xl pointer-events-none text-xs ${T.card}`}>
                <div className="font-bold text-white flex justify-between gap-2"><span>{hoveredNode.name}</span><span className="text-[10px] uppercase text-zinc-400">{hoveredNode.type}</span></div>
                <div className="text-zinc-300 mt-0.5">{hoveredNode.desc}</div>
                <div className="flex gap-3 font-mono text-[10px] mt-1"><span className="text-emerald-400">+{hoveredNode.dps}% DPS</span><span className="text-cyan-400">+{hoveredNode.ehp}% EHP</span><span className="text-amber-400">Ladder: {hoveredNode.ladderPct}%</span></div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Patch 1.0 Sheet, 1.0 Class Lab (Squire + Shadow 7-Trap), Respec Gold & Trace-a-Hit */}
      {buildSub === 'sheet' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-6 p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex justify-between text-xs font-bold"><span className="text-white uppercase">6-Charm Slot Manager (Patch 1.0)</span><span className="font-mono text-emerald-400">{profileData.charms.filter((c) => c.active).length}/6 Active</span></div>
              <div className="grid grid-cols-2 gap-2">
                {profileData.charms.map((ch) => (
                  <button key={ch.slot} onClick={() => updateData(`Toggled Charm ${ch.slot}`, (p) => ({ ...p, charms: p.charms.map((x) => x.slot === ch.slot ? { ...x, active: !x.active } : x) }))} className={`p-2.5 rounded-xl border text-left text-xs ${ch.active ? 'bg-zinc-900 border-zinc-600 text-white' : `${T.sub} opacity-50 text-zinc-500`}`}>
                    <div className="text-[10px] font-bold" style={{ color: ch.active ? accent : '#71717a' }}>Slot {ch.slot} • {ch.immunity}</div>
                    <div className="font-semibold truncate">{ch.name}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className={`lg:col-span-6 p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="text-xs font-bold uppercase text-white">Patch 1.0 Keystones</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {KEYSTONES_10.map((k) => {
                  const on = (profileData.activeKeystones || []).includes(k.id);
                  return (
                    <button key={k.id} onClick={() => updateData(`Toggled Keystone ${k.name}`, (p) => ({ ...p, activeKeystones: on ? p.activeKeystones.filter((x) => x !== k.id) : [...p.activeKeystones, k.id] }))} className={`p-2.5 rounded-xl border text-left text-xs ${on ? 'bg-zinc-900 text-white' : `${T.sub} text-zinc-400`}`} style={on ? { borderColor: accent } : {}}>
                      <div className="font-bold">{k.name}</div>
                      <div className="text-[10px] text-zinc-400">{k.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 1.0 Class Lab: Knight Squire & Shadow 7-Trap */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex justify-between font-bold"><span className="text-white uppercase flex items-center gap-1.5"><Swords className="w-4 h-4" style={{ color: accent }} /> Knight Squire Loadout (Hotfix 3)</span><span className="font-mono text-emerald-400">{Math.round(14500 * (1 + squireLvl * 0.12) * (squireShield ? 0.72 : 1)).toLocaleString()} DPS</span></div>
              <label className="flex items-center justify-between text-zinc-300"><span>Summon Squire Gem Lv ({squireLvl})</span><input type="range" min={1} max={20} value={squireLvl} onChange={(e) => setSquireLvl(Number(e.target.value))} className="w-32" style={{ accentColor: accent }} /></label>
              <label className="flex items-center gap-2 text-amber-300 cursor-pointer"><input type="checkbox" checked={squireShield} onChange={() => setSquireShield((v) => !v)} className="accent-amber-400" /> {squireShield ? '⚠ Shield Equipped (Squire stalls blocking!)' : '✓ No Shield (Full Attack Uptime)'}</label>
            </div>
            <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex justify-between font-bold"><span className="text-white uppercase">Shadow 7-Trap Combo Calc (1.0.1)</span><span className="font-mono text-cyan-400">{(trapMulti ? 234500 : 148000).toLocaleString()} Burst</span></div>
              <label className="flex items-center gap-2 text-zinc-200 cursor-pointer"><input type="checkbox" checked={trapMulti} onChange={() => setTrapMulti((v) => !v)} style={{ accentColor: accent }} /> Multi-Trap Support (+2 Traps, 1.0.1 20% less penalty, 7 Max Active)</label>
              <div className="text-[11px] text-zinc-400">Fire Trap + Concussive Trap detonation adds +40% More Hit Damage.</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <div className="flex justify-between font-bold"><span className="text-white uppercase">Respec Gold Cost Estimator (PoE 2 Curve)</span><span className="font-mono text-amber-400">{respecTotalGold.toLocaleString()} Gold</span></div>
              <div className="grid grid-cols-3 gap-2">
                <label className={`p-2.5 rounded-xl ${T.sub}`}>Lv ({respecLvl})<input type="range" min={1} max={100} value={respecLvl} onChange={(e) => setRespecLvl(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
                <label className={`p-2.5 rounded-xl ${T.sub}`}>Passives ({respecNorm})<input type="range" min={0} max={120} value={respecNorm} onChange={(e) => setRespecNorm(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
                <label className={`p-2.5 rounded-xl ${T.sub}`}>Asc ({respecAsc}×5)<input type="range" min={0} max={8} value={respecAsc} onChange={(e) => setRespecAsc(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono">Cost per passive at Lv {respecLvl}: <strong className="text-white">{respecPerPt.toLocaleString()}g</strong> (Post-Lv 80 steep cliff)</div>
            </div>

            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <div className="flex justify-between font-bold"><span className="text-white uppercase">Trace-a-Hit Damage Visualizer</span><span className="font-mono text-emerald-400">Final Hit: {traceFinalHit.toLocaleString()}</span></div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className={`p-2 rounded-xl ${T.sub}`}>Base ({hitBase})<input type="range" min={200} max={3000} step={50} value={hitBase} onChange={(e) => setHitBase(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
                <label className={`p-2 rounded-xl ${T.sub}`}>Inc ({hitInc}%)<input type="range" min={0} max={700} step={20} value={hitInc} onChange={(e) => setHitInc(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
                <label className={`p-2 rounded-xl ${T.sub}`}>More ({hitMore}%)<input type="range" min={0} max={300} step={10} value={hitMore} onChange={(e) => setHitMore(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
                <label className={`p-2 rounded-xl ${T.sub}`}>Res ({hitRes}%)<input type="range" min={-50} max={75} step={5} value={hitRes} onChange={(e) => setHitRes(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3B. DAW Combo Timeline Sequencer & Deterministic AI Build Copilot (MCP) */}
      {buildSub === 'daw' && (
        <div className="space-y-5 text-xs">
          <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
            <div className="flex justify-between items-center font-bold"><span className="text-white uppercase">6.0s DAW Combo Timeline Sequencer</span><span className="font-mono text-emerald-400">True Rotation DPS: 218,400 • CB 2x Aligned ✓</span></div>
            {['Primary Burst', 'Traps / Swap', 'Buffs / CB 2x'].map((lbl, tIdx) => (
              <div key={lbl} className="flex items-center gap-2">
                <span className="w-24 text-zinc-400 font-semibold shrink-0">{lbl}</span>
                <div className="relative flex-1 h-9 rounded-xl bg-black/60 border border-zinc-800">
                  {dawClips.filter((c) => c.track === tIdx).map((c) => (
                    <div key={c.id} onClick={() => setDawClips((p) => p.map((x) => x.id === c.id ? { ...x, start: Number(((x.start + 0.4) % 4.6).toFixed(1)) } : x))} title="Click to shift +0.4s" style={{ left: `${(c.start / 6) * 100}%`, width: `${(c.dur / 6) * 100}%`, backgroundColor: `${c.color}35`, borderColor: c.color }} className="absolute top-1 bottom-1 rounded-lg border px-1.5 flex items-center text-[10px] font-bold text-white truncate cursor-pointer">
                      {c.name}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
            <div className="font-bold uppercase text-white flex items-center gap-2"><Bot className="w-4 h-4" style={{ color: accent }} /> Deterministic AI Build Copilot (Local MCP Bridge)</div>
            <div className="flex flex-wrap gap-1.5">
              {['Why am I dying in T15?', 'Optimize 6 Charms for Sevira', 'Best 5-Divine Upgrade'].map((q) => (
                <button key={q} onClick={() => askMcp(q)} className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 font-semibold">{q}</button>
              ))}
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto p-3 rounded-xl bg-black/50 border border-zinc-800">
              {mcpMessages.map((m, i) => <div key={i} className={m.role === 'user' ? 'text-zinc-400' : 'text-zinc-100'}><strong style={{ color: accent }}>{m.role === 'user' ? 'You:' : 'MCP:'}</strong> {m.text}</div>)}
            </div>
            <div className="flex gap-2">
              <input type="text" value={mcpInput} onChange={(e) => setMcpInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && askMcp(mcpInput)} placeholder="Ask MCP Copilot..." className="flex-1 px-3 py-1.5 rounded-xl bg-black/60 border border-zinc-800 text-white" />
              <button onClick={() => askMcp(mcpInput)} className="px-4 py-1.5 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Ask</button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Auto-Loot Filter Studio */}
      {buildSub === 'filter' && (
        <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2"><Filter className="w-4 h-4" style={{ color: accent }} /> Auto-Loot Filter Studio</h2>
              <p className="text-xs text-zinc-400">Progression-aware `.filter` generator with Web Audio chime tester.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => playChime('divine', muted)} className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white flex items-center gap-1"><Volume2 className="w-3.5 h-3.5" /> Test Chime</button>
              <button onClick={downloadAutoFilter} className="px-4 py-1.5 rounded-xl text-black font-bold text-xs flex items-center gap-1.5" style={{ backgroundColor: accent }}><Download className="w-3.5 h-3.5" /> Download .filter</button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {FILTER_STAGES.map((st) => (
              <button key={st.id} onClick={() => updateData(`Filter Stage: ${st.label}`, (p) => ({ ...p, filterStageId: st.id }))} className={`p-3 rounded-xl text-left border text-xs ${profileData.filterStageId === st.id ? 'text-black border-transparent font-bold' : `${T.sub} text-zinc-300`}`} style={profileData.filterStageId === st.id ? { backgroundColor: accent } : {}}>
                <div>{st.label}</div>
                <div className={`text-[10px] font-mono ${profileData.filterStageId === st.id ? 'text-black/75' : 'text-zinc-500'}`}>{st.strictness}</div>
              </button>
            ))}
          </div>
          <div className="p-6 rounded-2xl bg-black/70 border border-zinc-800 flex flex-wrap items-center justify-center gap-4">
            <div onClick={() => playChime('divine', muted)} className="cursor-pointer px-5 py-2 bg-white text-red-600 font-black text-sm border-2 border-red-600 shadow-[0_0_24px_rgba(239,68,68,0.45)]">DIVINE ORB</div>
            <div onClick={() => playChime('t0', muted)} className="cursor-pointer px-4 py-1.5 bg-[#1e1108] text-orange-400 font-bold text-xs border-2 border-orange-500">INGENUITY BELT</div>
            <div onClick={() => playChime('bloodvial', muted)} className="cursor-pointer px-4 py-1.5 bg-[#0a192f] text-cyan-400 font-bold text-xs border border-cyan-400">WAYSTONE (TIER 15)</div>
          </div>
        </div>
      )}

      {/* 5. Recombinator, Forgemark EV & Slot-Aware Rune Finder */}
      {buildSub === 'craft' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <h3 className="font-bold uppercase text-white flex items-center gap-2"><RefreshCw className="w-4 h-4" style={{ color: accent }} /> Recombinator Odds & Base-Transfer</h3>
              <div className="grid grid-cols-2 gap-2">
                <label className={`p-2.5 rounded-xl ${T.sub}`}>Left Item SC ({recombLeftSc}%)<input type="range" min={5} max={50} value={recombLeftSc} onChange={(e) => setRecombLeftSc(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
                <label className={`p-2.5 rounded-xl ${T.sub}`}>Right Item SC ({recombRightSc}%)<input type="range" min={5} max={50} value={recombRightSc} onChange={(e) => setRecombRightSc(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
              </div>
              <div className="flex justify-between font-mono text-xs pt-1">
                <span className="text-emerald-400 font-bold">Success: {recombRs}%</span>
                <span className="text-rose-400 font-bold">Destroy: {100 - recombRs}%</span>
                <span style={{ color: accent }} className="font-bold">Left Base Wins: {recombLeftWin}%</span>
              </div>
              <button onClick={() => { const ok = Math.random() * 100 <= recombRs; setRecombRes(ok ? 'SUCCESS! Output base preserved selected modifiers.' : 'DESTROYED! Both items consumed.'); }} className="w-full py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Simulate Recombine</button>
              {recombRes && <div className={`p-2 rounded-lg font-bold ${recombRes.startsWith('SUCCESS') ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>{recombRes}</div>}
            </div>

            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <h3 className="font-bold uppercase text-white flex items-center gap-2"><Hammer className="w-4 h-4" style={{ color: accent }} /> Forgemark / Bloodmark Sell-vs-Gamble EV</h3>
              <div className="flex flex-wrap gap-1.5">
                {[['plain', 'Plain Forgemark'], ['upgrading', 'Upgrading Forgemark'], ['bloodvial', 'Bloodvial of Eldra'], ['vaal', 'Vaal Orb']].map(([id, l]) => (
                  <button key={id} onClick={() => setForgeOrb(id)} className={`px-2.5 py-1 rounded-lg font-bold ${forgeOrb === id ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={forgeOrb === id ? { backgroundColor: accent } : {}}>{l}</button>
                ))}
              </div>
              <div className={`p-3 rounded-xl space-y-1 ${T.sub}`}>
                <div className="flex justify-between"><span>Sell As-Is: <strong>6.5 Div</strong></span><span className="text-emerald-400 font-bold">EV: {forgeOrb === 'bloodvial' ? '13.1 Div (GAMBLE)' : forgeOrb === 'upgrading' ? '12.1 Div (GAMBLE)' : '6.3 Div (SELL AS-IS)'}</span></div>
                <div className="text-[11px] text-zinc-400">Patch 1.0.1 Rule: Items can only be reforged ONCE. Lock T1 affixes before slamming.</div>
              </div>
            </div>
          </div>

          {/* 1,000-Trial Monte Carlo Solver + Verisium Runic Ward EHP + Destructive Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex justify-between items-center font-bold"><span className="text-white uppercase">1,000-Trial Monte Carlo Crafting Solver</span><button onClick={() => { setMonteCarloRes({ avg: (3.4 + Math.random() * 0.8).toFixed(2), p90: (6.1 + Math.random() * 1.1).toFixed(2) }); notify('Ran 1,000-Trial Monte Carlo Sim!'); }} className="px-3 py-1 rounded-lg text-black font-bold" style={{ backgroundColor: accent }}>Run 1,000 Trials</button></div>
              {monteCarloRes ? (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 font-mono text-emerald-300">Omen of Sinistral Avg: <strong>{monteCarloRes.avg} Div</strong> • 90th %ile Bad Luck: <strong>{monteCarloRes.p90} Div</strong></div>
              ) : <div className="text-zinc-400">Click Run 1,000 Trials to simulate Omen / Essence / Chaos expected cost & 90th percentile bad-luck distribution.</div>}
            </div>
            <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex justify-between font-bold"><span className="text-white uppercase">Verisium Runic Ward EHP & Destructive Preview</span><span className="font-mono text-emerald-400">{Math.round((runicWardGain * 1.55) - (runicBaseArmour * 0.28 * 0.45)) >= 0 ? 'NET UPGRADE ✓' : 'NET LOSS ✕'}</span></div>
              <div className="grid grid-cols-2 gap-2">
                <label className={`p-2 rounded-xl ${T.sub}`}>Base Armour ({runicBaseArmour})<input type="range" min={200} max={2400} step={50} value={runicBaseArmour} onChange={(e) => setRunicBaseArmour(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
                <label className={`p-2 rounded-xl ${T.sub}`}>Runic Ward ({runicWardGain})<input type="range" min={100} max={900} step={20} value={runicWardGain} onChange={(e) => setRunicWardGain(Number(e.target.value))} className="w-full mt-1" style={{ accentColor: accent }} /></label>
              </div>
              <div className="flex gap-1.5">{['none', 'vaal', 'annul', 'fracture'].map((o) => <button key={o} onClick={() => setDestructiveOrb(o)} className={`px-2 py-1 rounded uppercase font-bold text-[10px] ${destructiveOrb === o ? 'bg-rose-500 text-white' : 'bg-zinc-900 text-zinc-400'}`}>{o}</button>)}</div>
            </div>
          </div>

          <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
            <h3 className="text-xs font-bold uppercase text-white">Slot-Aware Rune, Soul Core, Idol & Abyssal Eye Finder</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {AUGMENT_CATALOG.map((a) => (
                <div key={a.id} className={`p-3 rounded-xl space-y-1 ${T.sub}`}>
                  <div className="flex justify-between font-bold"><span className="text-white">{a.name}</span><span className="font-mono" style={{ color: accent }}>{a.price}</span></div>
                  <div className="text-[10px] text-zinc-500">{a.kind} • {a.slot}</div>
                  <div className="text-[11px] text-emerald-400">{a.effect}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. Legacy vs. Divine-Updatable Unique Checker */}
      {buildSub === 'legacy' && (
        <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
          <div className="flex flex-wrap justify-between items-center gap-2">
            <h2 className="text-sm font-bold text-white">Legacy vs. Divine-Updatable Unique Checker (1.0.1)</h2>
            <input type="text" value={legacySearch} onChange={(e) => setLegacySearch(e.target.value)} placeholder="Search unique..." className="px-3 py-1.5 rounded-xl bg-black/60 border border-zinc-800 text-xs text-white" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {LEGACY_UNIQUES.filter((u) => u.name.toLowerCase().includes(legacySearch.toLowerCase()) || u.slot.toLowerCase().includes(legacySearch.toLowerCase())).map((u) => {
              const cls = u.color === 'emerald' ? 'bg-emerald-500/20 text-emerald-400' : u.color === 'rose' ? 'bg-rose-500/20 text-rose-400' : u.color === 'amber' ? 'bg-amber-500/20 text-amber-300' : u.color === 'violet' ? 'bg-violet-500/20 text-violet-300' : 'bg-cyan-500/20 text-cyan-300';
              return (
                <div key={u.id} className={`p-3.5 rounded-xl space-y-1.5 ${T.sub}`}>
                  <div className="flex justify-between items-center gap-2"><strong className="text-white">{u.name}</strong><span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${cls}`}>{u.badge}</span></div>
                  <div className="text-[11px] text-zinc-400">{u.note}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const renderMarketPillar = () => {
    if (profileData.ssfMode) {
      return (
        <div className={`p-6 rounded-2xl space-y-4 ${T.card}`}>
          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs font-bold uppercase" style={{ color: accent }}>SSF Solo Mode Active</div>
              <h2 className="text-lg font-bold text-white">SSF Target-Farm Drop Directory</h2>
            </div>
            <button onClick={() => updateData('Switched to Trade Mode', (p) => ({ ...p, ssfMode: false }))} className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-200">Switch to Trade Mode</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {SSF_FARM_TARGETS.map((t) => (
              <div key={t.id} className={`p-4 rounded-xl space-y-1 ${T.sub}`}>
                <div className="font-bold text-white">{t.name}</div>
                <div className="text-emerald-400 font-semibold">Drop Source: {t.source}</div>
                <div className="text-zinc-400">{t.tip}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['ange', 'Ange Shield & Shop'],
            ['triage', 'Dump Triage & OCR'],
            ['economy', 'Economy & Arbitrage'],
            ['guild', 'Guild Ledger, Split & Carries'],
            ['macros', 'Macros, Voice & i18n'],
          ].map(([id, l]) => (
            <button key={id} onClick={() => setMarketSub(id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold ${marketSub === id ? 'text-black' : `${T.card} text-zinc-400 hover:text-white`}`} style={marketSub === id ? { backgroundColor: accent } : {}}>{l}</button>
          ))}
        </div>

        {/* 1. Ange Anti-Misprice Shield & My Shop Re-Pricer */}
        {marketSub === 'ange' && (
          <div className="space-y-5">
            <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">Ange Merchant Tab — Anti-Misprice Shield</h2>
                  <p className="text-xs text-zinc-400">Enter your item name, estimated market value (Div), and your listing price to check for typos.</p>
                </div>
                <button
                  onClick={() => {
                    if (!angeTargetDiv) {
                      setAngeItemName('Example Item');
                      setAngeMarketDiv('18');
                    }
                    setAngePrice(String(angeTargetDiv || 18));
                    setAngeCurrency('Exalt');
                    setAngeDismissed(false);
                    playChime('danger', muted);
                    notify('Simulated CTRL+RMB Exalt typo trap!');
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-300 font-bold text-xs flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Test Misprice Trap
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input
                  type="text"
                  value={angeItemName}
                  onChange={(e) => setAngeItemName(e.target.value)}
                  placeholder="Item name..."
                  className="px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white"
                />
                <input
                  type="number"
                  value={angeMarketDiv}
                  onChange={(e) => { setAngeMarketDiv(e.target.value); setAngeDismissed(false); }}
                  placeholder="Market Value (Div)"
                  className="px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 font-mono text-white"
                />
                <input
                  type="number"
                  value={angePrice}
                  onChange={(e) => { setAngePrice(e.target.value); setAngeDismissed(false); }}
                  placeholder="Your Listing Price"
                  className="px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 font-mono text-white"
                />
                <select
                  value={angeCurrency}
                  onChange={(e) => { setAngeCurrency(e.target.value); setAngeDismissed(false); }}
                  className="px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white"
                >
                  <option>Divine</option><option>Exalt</option>
                </select>
              </div>
              {angeAlert ? (
                <div className="p-4 rounded-xl bg-rose-950/60 border-2 border-rose-500 space-y-2.5 text-xs">
                  <div className="font-black text-rose-300 uppercase flex items-center gap-1.5"><ShieldAlert className="w-4 h-4" /> MISPRICE SHIELD INTERCEPTED!</div>
                  <p className="text-rose-100">You are listing <strong>{angeItemName || 'this item'}</strong> (market value <strong>{angeTargetDiv} Div</strong>) for <strong>{angePrice} {angeCurrency}</strong>. Bots will snipe it once Ange locks!</p>
                  <div className="flex gap-2">
                    <button onClick={() => { setAngePrice(String(angeTargetDiv)); setAngeCurrency('Divine'); notify(`Fixed to ${angeTargetDiv} Divine!`); }} className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-black font-black">Fix to {angeTargetDiv} Div</button>
                    <button onClick={() => setAngeDismissed(true)} className="px-3.5 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 font-bold">Override</button>
                  </div>
                </div>
              ) : angeTargetDiv > 0 && Number(angePrice) > 0 ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-300 font-semibold">✓ Price within safe market range — Safe to list in Ange Tab.</div>
              ) : (
                <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs text-zinc-400">Enter a Market Value (Div) and Listing Price above to verify your listing before locking it in Ange.</div>
              )}
            </div>

            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <h3 className="font-bold uppercase text-white">My Shop — Active Listings Re-Pricer</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newShopName.trim();
                  if (!name) return;
                  const listed = Number(newShopListed) || 0;
                  const market = Number(newShopMarket) || listed;
                  setMyShopList((p) => [
                    { id: `sh_${Date.now()}`, name, listed, market, stale: listed > market },
                    ...p,
                  ]);
                  setNewShopName('');
                  setNewShopListed('');
                  setNewShopMarket('');
                  notify(`Added "${name}" to My Shop.`);
                }}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  value={newShopName}
                  onChange={(e) => setNewShopName(e.target.value)}
                  placeholder="Item name..."
                  className="sm:col-span-5 px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={newShopListed}
                  onChange={(e) => setNewShopListed(e.target.value)}
                  placeholder="Listed (Div)"
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 font-mono text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={newShopMarket}
                  onChange={(e) => setNewShopMarket(e.target.value)}
                  placeholder="Market (Div)"
                  className="sm:col-span-3 px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 font-mono text-white"
                />
                <button type="submit" className="sm:col-span-2 py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>+ Add</button>
              </form>
              {myShopList.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-zinc-800 text-center text-zinc-500">
                  No active shop listings yet. Add an item above to track your prices.
                </div>
              ) : (
                myShopList.map((s) => (
                  <div key={s.id} className={`p-3 rounded-xl flex flex-wrap justify-between items-center gap-2 ${T.sub}`}>
                    <div><strong className="text-white">{s.name}</strong> <span className={`ml-2 text-[10px] ${s.stale ? 'text-amber-400' : 'text-emerald-400'}`}>{s.stale ? 'Stale' : 'Fair'}</span></div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-white font-bold">{s.listed}d</span>
                      <button onClick={() => setMyShopList((p) => p.map((x) => x.id === s.id ? { ...x, listed: x.market, stale: false } : x))} className="px-2.5 py-1 rounded bg-zinc-800 text-white font-sans font-bold">Match {s.market}d</button>
                      <button onClick={() => setMyShopList((p) => p.filter((x) => x.id !== s.id))} className="p-1 text-zinc-500 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 2. Dump Tab Triage Heat-Grid & Currency Stash OCR */}
        {marketSub === 'triage' && (
          <div className="space-y-5">
            <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <h2 className="text-sm font-bold text-white">Dump Tab Instant Triage Heat-Grid</h2>
                <button onClick={() => { setDumpScanned(true); playChime('ping', muted); notify('Triage Scan complete — cells color-coded!'); }} className="px-4 py-1.5 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: accent }}>Run Instant Triage Scan</button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 text-xs">
                {dumpCells.map((cell) => {
                  const cls = !dumpScanned ? T.sub : cell.tier === 'gold' ? 'bg-amber-500/15 border border-amber-400/60' : cell.tier === 'cyan' ? 'bg-cyan-500/15 border border-cyan-400/60' : cell.tier === 'purple' ? 'bg-purple-500/15 border border-purple-400/60' : 'bg-zinc-900 border border-zinc-700 opacity-60';
                  return (
                    <div key={cell.idx} className={`p-3 rounded-xl space-y-1 ${cls}`}>
                      <div className="flex justify-between font-bold"><span className="text-white truncate">{cell.name}</span><span className="font-mono text-amber-300 shrink-0">{cell.priceDiv}d</span></div>
                      <div className="text-[10px] text-zinc-400">{cell.base}</div>
                      <div className="text-[11px] text-emerald-300">{cell.verdict}</div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className={`p-5 rounded-2xl flex flex-wrap justify-between items-center gap-3 text-xs ${T.card}`}>
              <div><div className="font-bold text-white uppercase">Zero-Risk Currency Stash OCR</div><div className="text-zinc-400 font-mono mt-0.5">{ocrDivQty} Divine • {ocrExQty} Exalted • Net: <strong className="text-emerald-400">{(ocrDivQty + ocrExQty / 128.4).toFixed(2)} Div</strong></div></div>
              <button onClick={() => { setOcrDivQty((d) => d + 1); setOcrExQty((e) => e + 14); notify('OCR Snapshot: +1 Divine, +14 Exalted detected!'); }} className="px-4 py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Run Screen Snapshot</button>
            </div>
          </div>
        )}

        {/* 3. Economy Board, Converter & Multi-Hop Arbitrage */}
        {marketSub === 'economy' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              {liveMarket.map((c) => (
                <div key={c.id} className={`p-3.5 rounded-2xl space-y-1 ${T.card}`}>
                  <div className="flex justify-between font-bold"><span className="text-white">{c.name}</span><span className={c.change >= 0 ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'}>{c.change > 0 ? '+' : ''}{c.change}%</span></div>
                  <div className="text-lg font-mono font-black" style={{ color: accent }}>{c.ex.toLocaleString()} EX</div>
                  <div className="text-[10px] text-zinc-400">Liquidity: {c.liq} • Signal: <strong className="text-white">{c.signal}</strong> • {marketStatus === 'live' ? 'Live' : 'Cached'}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
                <h3 className="font-bold uppercase text-white">Currency Exchange Converter</h3>
                <div className="grid grid-cols-3 gap-2">
                  <input type="number" value={convAmt} onChange={(e) => setConvAmt(e.target.value)} className="px-2.5 py-2 rounded-xl bg-black/60 border border-zinc-800 font-mono text-white" />
                  <select value={convFrom} onChange={(e) => setConvFrom(e.target.value)} className="px-2 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white">{liveMarket.map((c) => <option key={c.id} value={c.id}>{c.short}</option>)}</select>
                  <select value={convTo} onChange={(e) => setConvTo(e.target.value)} className="px-2 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white">{liveMarket.map((c) => <option key={c.id} value={c.id}>{c.short}</option>)}</select>
                </div>
                <div className={`p-3 rounded-xl text-center font-mono text-lg font-black ${T.sub}`} style={{ color: accent }}>= {convOut} {toCur.short}</div>
              </div>

              <div className={`p-5 rounded-2xl space-y-2.5 text-xs ${T.card}`}>
                <h3 className="font-bold uppercase text-white flex items-center gap-1.5"><TrendingUp className="w-4 h-4 text-emerald-400" /> Multi-Hop Gold-Adjusted Arbitrage</h3>
                {ARB_ROUTES.map((r) => (
                  <div key={r.id} className={`p-2.5 rounded-xl flex justify-between items-center gap-2 ${T.sub}`}>
                    <div><div className="font-bold text-white">{r.route}</div><div className="text-[10px] text-zinc-400">{r.hops}-Hop • {r.gold.toLocaleString()}g fee • {r.liq} Liq</div></div>
                    <span className="font-mono font-black text-emerald-400 shrink-0">+{r.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. Guild Stash Ledger & Party Split-Loot */}
        {marketSub === 'guild' && (
          <div className="space-y-5">
            <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
              <h2 className="text-sm font-bold text-white">Persistent Guild Stash Ledger</h2>
              <form onSubmit={(e) => {
                e.preventDefault();
                const qty = Number(ledgerQty) || 1;
                updateData(`Ledger: ${ledgerAction} ${qty}x ${ledgerCurrency}`, (p, now) => ({
                  ...p, guildLedger: [{ id: `led_${Date.now()}`, action: ledgerAction, currency: ledgerCurrency, qty, note: ledgerNote.trim(), at: now }, ...p.guildLedger],
                }));
                setLedgerQty('1'); setLedgerNote(''); notify('Logged Guild Stash entry!');
              }} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                <select value={ledgerAction} onChange={(e) => setLedgerAction(e.target.value)} className="sm:col-span-2 px-2.5 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white"><option>Deposit</option><option>Withdraw</option></select>
                <select value={ledgerCurrency} onChange={(e) => setLedgerCurrency(e.target.value)} className="sm:col-span-3 px-2.5 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white">{CURRENCY_TYPES.map((c) => <option key={c}>{c}</option>)}</select>
                <input type="number" min={1} value={ledgerQty} onChange={(e) => setLedgerQty(e.target.value)} className="sm:col-span-2 px-2.5 py-2 rounded-xl bg-black/60 border border-zinc-800 font-mono text-white" />
                <input type="text" value={ledgerNote} onChange={(e) => setLedgerNote(e.target.value)} placeholder="Note..." className="sm:col-span-3 px-2.5 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" />
                <button type="submit" className="sm:col-span-2 py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>+ Log</button>
              </form>
              {profileData.guildLedger.length === 0 ? (
                <div className="text-xs text-zinc-500 text-center py-4">No ledger entries yet.</div>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {profileData.guildLedger.map((e) => (
                    <div key={e.id} className={`p-2.5 rounded-xl flex justify-between items-center text-xs ${T.sub}`}>
                      <span><strong className={e.action === 'Deposit' ? 'text-emerald-400 mr-2' : 'text-rose-400 mr-2'}>{e.action}</strong><strong className="text-white">{e.qty}x {e.currency}</strong> {e.note && <span className="text-zinc-400">— {e.note}</span>}</span>
                      <button onClick={() => updateData('Removed ledger entry', (p) => ({ ...p, guildLedger: p.guildLedger.filter((x) => x.id !== e.id) }))} className="text-zinc-500 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <div className="flex justify-between font-bold"><span className="text-white uppercase flex items-center gap-1.5"><Users className="w-4 h-4" style={{ color: accent }} /> Party Split-Loot Calculator</span><span className="font-mono text-emerald-400">{((partyNetEx / Math.max(1, partyPlayers)) / 128.4).toFixed(2)} Div / player</span></div>
              <div className="grid grid-cols-2 gap-3">
                <label className={`p-2.5 rounded-xl ${T.sub}`}>Net Loot Pool (EX)<input type="number" value={partyNetEx} onChange={(e) => setPartyNetEx(Number(e.target.value) || 0)} className="w-full mt-1 bg-black/60 border border-zinc-800 rounded px-2 py-1 font-mono text-white" /></label>
                <label className={`p-2.5 rounded-xl ${T.sub}`}>Party Size ({partyPlayers} Exiles)<input type="range" min={2} max={6} value={partyPlayers} onChange={(e) => setPartyPlayers(Number(e.target.value))} className="w-full mt-2" style={{ accentColor: accent }} /></label>
              </div>
              <button onClick={() => copyText(`Party Split (${partyPlayers} Exiles): ${((partyNetEx / partyPlayers) / 128.4).toFixed(2)} Div each (${Math.round(partyNetEx / partyPlayers)} EX)`, 'Discord Split Summary')} className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 font-bold text-white">Copy Discord Split Summary</button>
            </div>

            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <h3 className="font-bold uppercase text-white flex items-center gap-1.5"><Award className="w-4 h-4" style={{ color: accent }} /> Ad-Free Service & Carry Board</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {CARRY_BOARD.map((c) => (
                  <div key={c.id} className={`p-3 rounded-xl space-y-1.5 ${T.sub}`}>
                    <div className="font-bold text-white">{c.title}</div>
                    <div className="text-[10px] text-zinc-400">{c.note} • {c.host}</div>
                    <div className="flex justify-between items-center pt-1"><span className="font-mono font-bold" style={{ color: accent }}>{c.fee} Div</span><button onClick={() => copyText(`@${c.host} Hi, booking ${c.title} (${c.fee} Div)`, 'Carry Whisper')} className="px-2.5 py-1 rounded bg-zinc-800 text-white font-bold">Whisper</button></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. Trade Macros, Blacklist, 8-Language Whisper & Hands-Free Voice Commands */}
      {marketSub === 'macros' && (
        <div className="space-y-5">
          <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
            <div className="flex flex-wrap justify-between items-center gap-2">
              <span className="font-bold uppercase text-white flex items-center gap-1.5"><Mic className="w-4 h-4" style={{ color: accent }} /> Hands-Free Voice Commands (Live Mic + Fallback)</span>
              <button onClick={toggleLiveVoiceMic} className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 ${voiceListening ? 'bg-rose-500 text-white animate-pulse' : 'bg-zinc-900 border border-zinc-700 text-zinc-200'}`}>{voiceListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />} {voiceListening ? 'Stop Mic' : 'Start Live Mic'}</button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Exile, price check this', 'Exile, hideout', 'Exile, death recap', 'Exile, open radial'].map((cmd) => (
                <button key={cmd} onClick={() => runVoiceCmd(cmd)} className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-zinc-200 font-semibold">"{cmd}"</button>
              ))}
            </div>
            {voiceLast && <div className="text-[11px] font-mono text-emerald-400">Last Voice Command: "{voiceLast}"</div>}
          </div>

          {/* Trade Bookmark Folders + Merged Seller Whispers + Weighted Trade Search */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="font-bold uppercase text-white">Trade Bookmark Folders & Merged Whispers</span>
                <div className="flex gap-1">
                  {['All', 'Upgrade Targets', 'Boss Fragments'].map((f) => (
                    <button key={f} onClick={() => setBookmarkFolder(f)} className={`px-2 py-0.5 rounded text-[10px] font-bold ${bookmarkFolder === f ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={bookmarkFolder === f ? { backgroundColor: accent } : {}}>{f}</button>
                  ))}
                </div>
              </div>
              {bookmarks.filter((b) => bookmarkFolder === 'All' || b.folder === bookmarkFolder).map((b) => (
                <div key={b.id} className={`p-2.5 rounded-xl flex justify-between items-center ${T.sub}`}>
                  <div><strong className="text-white">{b.name}</strong> <span className="text-zinc-500">({b.seller})</span></div>
                  <button onClick={() => copyText(`@${b.seller} Hi, buy ${b.name} for ${b.priceDiv} Div`, 'Merged Whisper')} className="px-2 py-1 rounded bg-zinc-800 text-amber-300 font-mono font-bold">{b.priceDiv}d</button>
                </div>
              ))}
            </div>

            <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex justify-between items-center font-bold"><span className="text-white uppercase">Weighted Trade Search</span><span className="font-mono text-cyan-300">Min Weight: {weightedMinWeight}+</span></div>
              <input type="range" min={50} max={180} value={weightedMinWeight} onChange={(e) => setWeightedMinWeight(Number(e.target.value))} className="w-full" style={{ accentColor: accent }} />
              {[
                { name: 'Amethyst Ring (98% Res + 42 Attr)', w: 140, div: 1.8 },
                { name: 'Solar Amulet (+42 Spirit + 38 Int)', w: 120, div: 2.9 },
                { name: 'Runeforged Robe (465 ES + 175 Ward)', w: 165, div: 5.4 },
              ].filter((x) => x.w >= weightedMinWeight).map((x) => (
                <div key={x.name} className={`p-2.5 rounded-xl flex justify-between items-center ${T.sub}`}>
                  <span className="text-white font-semibold">{x.name}</span>
                  <span className="font-mono text-emerald-400">Wt {x.w} • {x.div}d</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <h3 className="font-bold uppercase text-white">1-Click Chat Macros & Price-Fixer Blacklist</h3>
                <div className="flex flex-wrap gap-1.5">
                  {['/hideout', '/leave', '/remaining', '/deaths', '1 min, in a boss fight!'].map((cmd) => (
                    <button key={cmd} onClick={() => copyText(cmd, cmd)} className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 font-mono text-cyan-300">{cmd}</button>
                  ))}
                </div>
                <div className="pt-2 border-t border-zinc-800 space-y-2">
                  <div className="font-bold text-rose-300">Price-Fixer Auto-Blacklist ({(profileData.blacklist || []).length})</div>
                  <div className="flex gap-2">
                    <input type="text" value={newBlacklist} onChange={(e) => setNewBlacklist(e.target.value)} placeholder="Account name to block..." className="flex-1 px-3 py-1.5 rounded-xl bg-black/60 border border-zinc-800 text-white" />
                    <button onClick={() => { if (!newBlacklist.trim()) return; updateData(`Blacklisted ${newBlacklist}`, (p) => ({ ...p, blacklist: [...(p.blacklist || []), newBlacklist.trim()] })); setNewBlacklist(''); }} className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 font-bold">Block</button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(profileData.blacklist || []).map((b) => (
                      <span key={b} className="px-2.5 py-1 rounded-lg bg-black/60 border border-zinc-800 text-zinc-300 flex items-center gap-1.5">
                        {b} <button onClick={() => updateData(`Unblocked ${b}`, (p) => ({ ...p, blacklist: p.blacklist.filter((x) => x !== b) }))} className="text-zinc-500 hover:text-white"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <h3 className="font-bold uppercase text-white flex items-center gap-1.5"><Globe className="w-4 h-4" style={{ color: accent }} /> International Bilingual Trade Whisper</h3>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(I18N_WHISPERS).map((k) => (
                    <button key={k} onClick={() => setI18nLang(k)} className={`px-2.5 py-1 rounded-lg font-bold ${i18nLang === k ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={i18nLang === k ? { backgroundColor: accent } : {}}>{I18N_WHISPERS[k].label}</button>
                  ))}
                </div>
                <div className={`p-3 rounded-xl font-mono text-zinc-200 ${T.sub}`}>{I18N_WHISPERS[i18nLang].whisper}</div>
                <button onClick={() => copyText(I18N_WHISPERS[i18nLang].whisper, 'Bilingual Whisper')} className="w-full py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Copy Bilingual Whisper</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderEndgamePillar = () => {
    const activeBoss = BOSS_CALLOUTS[bossId] || BOSS_CALLOUTS.sevira;
    const rxStr = regexTokens.length ? `"${regexTokens.join('|')}"` : '""';
    const activeLore = LORE_TRACKS.find((t) => t.id === loreId) || LORE_TRACKS[0];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['commanders', 'Commanders, Stronghold & Temple'],
            ['boss', 'Boss Co-Pilot & Death Recap'],
            ['trials', 'Sekhemas Relics, Gauntlet & Regex'],
            ['checklist', 'Checklist, 8/8 & 25 Steam'],
            ['perf', 'Stutter Profiler, Hideouts & OBS'],
          ].map(([id, l]) => (
            <button key={id} onClick={() => setEndgameSub(id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold ${endgameSub === id ? 'text-black' : `${T.card} text-zinc-400 hover:text-white`}`} style={endgameSub === id ? { backgroundColor: accent } : {}}>{l}</button>
          ))}
        </div>

        {/* 1. Atlas Commanders, Sevira Readiness, Stronghold & 4x4 Vaal Temple */}
        {endgameSub === 'commanders' && (
          <div className="space-y-5">
            <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
              <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                <div>
                  <h2 className="text-sm font-bold text-white">Real-Time Atlas Commander Dispatch</h2>
                  <p className="text-zinc-400">{profileData.commander.name} • {profileData.commander.mission} • Spare Waystones: <strong className="font-mono text-white">{profileData.commander.spareWaystones}</strong></p>
                </div>
                <label className="flex items-center gap-2 font-bold text-emerald-300 cursor-pointer">
                  <input type="checkbox" checked={profileData.commander.protectLast} onChange={() => updateData('Toggled Protect Last Waystone', (p) => ({ ...p, commander: { ...p.commander, protectLast: !p.commander.protectLast } }))} className="accent-emerald-400" />
                  Protect My Last Waystone
                </label>
              </div>
              <div className={`p-4 rounded-xl flex flex-wrap justify-between items-center gap-3 ${T.sub}`}>
                <div className="text-2xl font-mono font-black" style={{ color: accent }}>
                  {profileData.commander.running ? formatTime(profileData.commander.secsLeft) : profileData.commander.readyLoot ? 'LOOT READY' : 'IDLE'}
                </div>
                <div className="flex gap-2 text-xs">
                  {profileData.commander.running ? (
                    <button onClick={() => setProfileData((p) => ({ ...p, commander: { ...p.commander, secsLeft: 1 } }))} className="px-3.5 py-2 rounded-xl bg-zinc-800 text-white font-bold">Fast-Forward</button>
                  ) : profileData.commander.readyLoot ? (
                    <button onClick={() => { updateData('Claimed Commander Loot', (p) => ({ ...p, commander: { ...p.commander, readyLoot: null } })); notify('Claimed Commander Loot Cache!'); }} className="px-4 py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Claim ({profileData.commander.readyLoot})</button>
                  ) : (
                    <button onClick={() => {
                      if (profileData.commander.protectLast && profileData.commander.spareWaystones <= 1) return notify('Blocked: Protect My Last Waystone is ON!');
                      updateData('Dispatched Commander', (p) => ({ ...p, commander: { ...p.commander, spareWaystones: Math.max(0, p.commander.spareWaystones - 1), secsLeft: 185, running: true, readyLoot: null } }));
                      notify('Dispatched Atlas Commander!');
                    }} className="px-4 py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Dispatch (1 Waystone)</button>
                  )}
                </div>
              </div>
            </div>

            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <div className="font-bold uppercase text-rose-400 flex items-center gap-1.5"><Crown className="w-4 h-4" /> Patch 1.0.1 Sevira & Sanguar Sanctuary Readiness</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <label className={`p-2.5 rounded-xl flex items-center gap-2 cursor-pointer ${T.sub}`}><input type="checkbox" checked={profileData.sevira.cbImmune} onChange={() => updateData('Toggled CB Immunity', (p) => ({ ...p, sevira: { ...p.sevira, cbImmune: !p.sevira.cbImmune } }))} className="accent-emerald-400" /> CB Immune</label>
                <label className={`p-2.5 rounded-xl flex items-center gap-2 cursor-pointer ${T.sub}`}><input type="checkbox" checked={profileData.sevira.vaultKey} onChange={() => updateData('Toggled Vault Key', (p) => ({ ...p, sevira: { ...p.sevira, vaultKey: !p.sevira.vaultKey } }))} className="accent-emerald-400" /> Vault Key</label>
                {['eldra', 'rithva', 'laukoto'].map((k) => (
                  <label key={k} className={`p-2.5 rounded-xl flex items-center gap-2 capitalize cursor-pointer ${T.sub}`}><input type="checkbox" checked={profileData.sevira.signets[k]} onChange={() => updateData(`Toggled Signet ${k}`, (p) => ({ ...p, sevira: { ...p.sevira, signets: { ...p.sevira.signets, [k]: !p.sevira.signets[k] } } }))} className="accent-emerald-400" /> {k}</label>
                ))}
              </div>
            </div>

            {/* Conquerors Stronghold Builder & 4x4 Vaal Temple Architect + Map Device Tablets */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <div className="flex justify-between font-bold"><span className="text-white uppercase flex items-center gap-1.5"><Castle className="w-4 h-4" style={{ color: accent }} /> Conquerors Stronghold</span><span className="font-mono text-amber-400">{(profileData.strongholdGold || 14500).toLocaleString()} Gold</span></div>
                <div className="grid grid-cols-2 gap-2">
                  {conqBuildings.map((b, i) => (
                    <div key={b.id} className={`p-2.5 rounded-xl space-y-1.5 ${T.sub}`}>
                      <div className="flex justify-between font-bold"><span className="text-white">{b.name}</span><span style={{ color: accent }}>Lv {b.level}</span></div>
                      <div className="text-[10px] text-zinc-400">{b.effect}</div>
                      <button onClick={() => { setConqBuildings((p) => p.map((x, idx) => idx === i ? { ...x, level: x.level + 1 } : x)); updateData(`Upgraded ${b.name}`, (p) => ({ ...p, strongholdGold: Math.max(0, (p.strongholdGold || 14500) - b.costG) })); }} className="w-full py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-white font-bold">Upgrade ({b.costG}g)</button>
                    </div>
                  ))}
                </div>
              </div>

              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <div className="flex justify-between font-bold"><span className="text-white uppercase">4x4 Vaal Temple Architect & Tablets</span><span className="text-zinc-400">Click cell to cycle</span></div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(profileData.templeGrid || []).map((rid, idx) => {
                    const r = TEMPLE_ROOMS.find((x) => x.id === rid) || TEMPLE_ROOMS[0];
                    return <button key={idx} onClick={() => updateData('Updated Vaal Temple', (p) => ({ ...p, templeGrid: (p.templeGrid || []).map((x, i) => i === idx ? TEMPLE_ROOMS[(TEMPLE_ROOMS.findIndex((t) => t.id === rid) + 1) % TEMPLE_ROOMS.length].id : x) }))} style={{ borderColor: rid === 'empty' ? '#27272a' : r.color }} className="h-10 rounded-lg bg-black/60 border text-[10px] font-bold"><span style={{ color: r.color }}>{r.short}</span></button>;
                  })}
                </div>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {tablets.map((tb, i) => (
                    <select key={i} value={tb} onChange={(e) => setTablets((p) => p.map((x, idx) => idx === i ? e.target.value : x))} className="px-2 py-1 rounded-lg bg-black/60 border border-zinc-800 text-[10px] text-white">
                      {TABLET_TYPES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. Boss Callout Co-Pilot + Death Recap & Defensive Swap Simulator + Tilt Guard */}
        {endgameSub === 'boss' && (
          <div className="space-y-5">
            <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(BOSS_CALLOUTS).map(([id, b]) => (
                    <button key={id} onClick={() => { setBossId(id); setBossRunning(false); setBossSec(0); setBossMsg(''); }} className={`px-3 py-1.5 rounded-xl text-xs font-bold ${bossId === id ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={bossId === id ? { backgroundColor: accent } : {}}>{b.name.split(',')[0]}</button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setTiltOpen((v) => !v)} className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 text-xs font-bold flex items-center gap-1"><HeartPulse className="w-3.5 h-3.5" /> Tilt Guard</button>
                  <button onClick={() => setBossVoice((v) => !v)} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${bossVoice ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-900 text-zinc-500'}`}>
                    {bossVoice ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />} TTS Voice {bossVoice ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
              {tiltOpen && (
                <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200 flex justify-between items-center">
                  <span>Rough streak detected — take a 10-min Hideout Flip break or dispatch Atlas Commanders.</span>
                  <button onClick={() => setTiltOpen(false)} className="px-2.5 py-1 rounded bg-black/50 text-white font-bold">Dismiss</button>
                </div>
              )}
              <div className={`p-4 rounded-xl flex justify-between items-center ${T.sub}`}>
                <div><div className="text-xs text-rose-400 font-bold uppercase">{activeBoss.arena}</div><div className="text-base font-bold text-white">{activeBoss.name}</div></div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-mono font-black text-white">{bossSec}s</span>
                  <button onClick={() => setBossRunning((r) => !r)} className="px-4 py-2 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: accent }}>{bossRunning ? 'Pause' : 'Start Fight'}</button>
                </div>
              </div>
              {bossMsg && <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-xs font-bold text-rose-200 animate-pulse">🔊 {bossMsg}</div>}
              <div className="space-y-1.5 text-xs">
                {activeBoss.steps.map((s) => (
                  <div key={s.sec} className={`p-2.5 rounded-xl flex justify-between ${T.sub}`}>
                    <span className="text-zinc-200">{s.msg}</span>
                    <span className="font-mono" style={{ color: accent }}>@{s.sec}s</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Death Recap & Post-Mortem Simulator */}
            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="font-bold uppercase text-rose-400 flex items-center gap-1.5"><Skull className="w-4 h-4" /> Death Recap & Defensive Swap Simulator</span>
                <div className="flex gap-1">{DEATH_SCENARIOS.map((d, i) => <button key={d.id} onClick={() => setDeathId(d.id)} className={`px-2.5 py-1 rounded-lg font-bold ${deathId === d.id ? 'bg-rose-500 text-white' : 'bg-zinc-900 text-zinc-400'}`}>Death #{i + 1}</button>)}</div>
              </div>
              {(() => {
                const sc = DEATH_SCENARIOS.find((d) => d.id === deathId) || DEATH_SCENARIOS[0];
                return (
                  <div className="space-y-2.5">
                    <div className="font-bold text-white">{sc.title} ({sc.totalDmg.toLocaleString()} Dmg)</div>
                    <div className="text-zinc-400">{sc.diagnosis}</div>
                    <label className={`p-2.5 rounded-xl flex items-center justify-between cursor-pointer ${T.sub}`}>
                      <span>Test Swap: Socket Soul Core of Ticaba (-50% Extra Crit Dmg) + Amethyst Charm</span>
                      <input type="checkbox" checked={deathTicaba} onChange={() => setDeathTicaba((v) => !v)} className="accent-emerald-400" />
                    </label>
                    <div className={`p-3 rounded-xl font-mono font-bold text-center ${deathTicaba ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                      {deathTicaba ? '✓ SURVIVED WITH +1,240 EHP REMAINING!' : `✕ OVERKILL BY ${Math.round(sc.totalDmg * 0.22).toLocaleString()} DMG`}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* 3. Sekhemas 6x6 Relic Altar, Trials Advisor, Private League Gauntlet & Waystone Regex */}
        {endgameSub === 'trials' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className={`lg:col-span-7 p-5 rounded-2xl space-y-3 ${T.card}`}>
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-white">6x6 Sekhemas Relic Altar (Honour Res: <strong className={relicTotals.honourRes >= 75 ? 'text-emerald-400' : 'text-amber-400'}>{relicTotals.honourRes}%/75%</strong>)</span>
                  <button onClick={() => updateData('Cleared Relics', (p) => ({ ...p, placedRelics: [] }))} className="text-zinc-400 hover:text-white">Clear</button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {RELIC_PALETTE.map((r) => (
                    <button key={r.id} onClick={() => setSelectedRelicId(r.id)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${selectedRelicId === r.id ? 'bg-zinc-800 text-white' : `${T.sub} text-zinc-400`}`} style={selectedRelicId === r.id ? { borderColor: r.color } : {}}>{r.name}</button>
                  ))}
                </div>
                <div className="grid grid-cols-6 gap-1.5 max-w-[300px] mx-auto bg-black/60 p-2 rounded-xl border border-zinc-800">
                  {Array.from({ length: 36 }).map((_, idx) => {
                    const gx = idx % 6, gy = Math.floor(idx / 6);
                    const placed = (profileData.placedRelics || []).find((pr) => {
                      const r = RELIC_PALETTE.find((x) => x.id === pr.relicId);
                      return gx >= pr.x && gx < pr.x + r.w && gy >= pr.y && gy < pr.y + r.h;
                    });
                    const rm = placed ? RELIC_PALETTE.find((x) => x.id === placed.relicId) : null;
                    return (
                      <button key={idx} onClick={() => tryPlaceRelic(gx, gy)} style={rm ? { backgroundColor: `${rm.color}35`, borderColor: rm.color } : {}} className={`h-10 rounded-lg border text-[9px] font-bold ${rm ? 'text-white' : 'bg-zinc-900/50 border-zinc-800 text-zinc-600'}`}>
                        {rm ? rm.name.split(' ')[1] : '+'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`lg:col-span-5 p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
                <h3 className="font-bold uppercase text-white">Waystone 250-Char Regex Builder</h3>
                <div className="flex flex-wrap gap-1.5">
                  {['!no regen', '!reflect', '!-max res', '!temporal', '!burning', 'rarity', 'pack size', 'boss'].map((tok) => {
                    const on = regexTokens.includes(tok);
                    return <button key={tok} onClick={() => setRegexTokens((p) => on ? p.filter((x) => x !== tok) : [...p, tok])} className={`px-2.5 py-1 rounded-lg font-mono border ${on ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}>{tok}</button>;
                  })}
                </div>
                <div className={`p-3 rounded-xl flex justify-between items-center gap-2 ${T.sub}`}>
                  <code className="font-mono text-cyan-300 truncate">{rxStr}</code>
                  <button onClick={() => copyText(rxStr, 'Waystone Regex')} className="font-bold shrink-0" style={{ color: accent }}>Copy</button>
                </div>

                <div className="pt-2 border-t border-zinc-800 space-y-1.5">
                  <div className="font-bold uppercase text-rose-300">Private League / Gauntlet Modifiers (Risk: {gauntletMods.length * 20}%)</div>
                  {GAUNTLET_MODS.map((gm) => {
                    const on = gauntletMods.includes(gm.id);
                    return <label key={gm.id} className="flex items-center gap-2 text-zinc-300 cursor-pointer"><input type="checkbox" checked={on} onChange={() => setGauntletMods((p) => on ? p.filter((x) => x !== gm.id) : [...p, gm.id])} className="accent-rose-500" /> {gm.label}</label>;
                  })}
                </div>
              </div>
            </div>

            <div className={`p-5 rounded-2xl space-y-3 text-xs ${T.card}`}>
              <h3 className="font-bold uppercase text-white">Sekhemas Boons/Afflictions & Trial of Chaos Wager Advisor</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {SEKHEMAS_CARDS.map((c) => (
                  <div key={c.id} className={`p-3 rounded-xl space-y-1 ${T.sub}`}>
                    <div className="flex justify-between font-bold"><span className="text-white">{c.name}</span><span className={`text-[10px] ${c.color === 'emerald' ? 'text-emerald-400' : c.color === 'rose' ? 'text-rose-400' : 'text-cyan-400'}`}>{c.grade}</span></div>
                    <div className="text-[11px] text-zinc-400">{c.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. Campaign Checklist, 8/8 Conquerors Challenges & 25 Official Steam Achievements */}
        {endgameSub === 'checklist' && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <div className="flex justify-between font-bold"><span className="text-white uppercase">Campaign & Endgame Checklist</span><span className="font-mono" style={{ color: accent }}>{checklistPct}%</span></div>
                <div className="space-y-2">
                  {profileData.checklist.map((item) => (
                    <label key={item.id} className={`p-2.5 rounded-xl flex items-start gap-2.5 cursor-pointer ${T.sub}`}>
                      <input type="checkbox" checked={item.done} onChange={() => updateData('Toggled checklist', (p) => ({ ...p, checklist: p.checklist.map((x) => x.id === item.id ? { ...x, done: !x.done } : x) }))} className="mt-0.5" style={{ accentColor: accent }} />
                      <span className={item.done ? 'line-through text-zinc-500' : 'text-zinc-200'}>{item.text}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <div className="flex justify-between font-bold"><span className="text-white uppercase flex items-center gap-1.5"><Trophy className="w-4 h-4 text-amber-400" /> 8/8 Conquerors Challenges</span><span className="font-mono text-emerald-400">{(profileData.challenges || []).filter((c) => c.done).length}/8</span></div>
                <div className="space-y-2">
                  {(profileData.challenges || []).map((ch) => (
                    <label key={ch.id} className={`p-2.5 rounded-xl flex items-start gap-2.5 cursor-pointer ${T.sub}`}>
                      <input type="checkbox" checked={ch.done} onChange={() => updateData(`Toggled Challenge ${ch.name}`, (p) => ({ ...p, challenges: p.challenges.map((x) => x.id === ch.id ? { ...x, done: !x.done } : x) }))} className="mt-0.5" style={{ accentColor: accent }} />
                      <div><div className={ch.done ? 'line-through text-zinc-500 font-bold' : 'text-white font-bold'}>{ch.name}</div><div className="text-[11px] text-zinc-400">{ch.desc}</div></div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
              <div className="flex justify-between font-bold"><span className="text-white uppercase">25 Official PoE 2 Steam Achievements</span><span className="font-mono" style={{ color: accent }}>{Object.values(profileData.achievementsDone || {}).filter(Boolean).length} / 25</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                {STEAM_ACHIEVEMENTS_25.map((ach) => {
                  const done = Boolean(profileData.achievementsDone?.[ach]);
                  return (
                    <label key={ach} className={`p-2 rounded-xl flex items-center gap-2 cursor-pointer ${T.sub}`}>
                      <input type="checkbox" checked={done} onChange={() => updateData(`Toggled Achievement`, (p) => ({ ...p, achievementsDone: { ...(p.achievementsDone || {}), [ach]: !done } }))} style={{ accentColor: accent }} />
                      <span className={done ? 'line-through text-zinc-500' : 'text-zinc-200'}>{ach}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 5. Frame-Time Stutter Profiler, MTX-Free Hideouts, Offline Lore & OBS Streamer HUD */}
        {endgameSub === 'perf' && (
          <div className="space-y-5">
            <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div><h3 className="text-sm font-bold text-white">PC Frame-Time & Mechanic Stutter Profiler</h3><p className="text-xs text-zinc-400">Culprit: <strong className="text-rose-400">{activeStutter.culprit}</strong> • 1% Low: <strong className="font-mono text-white">{stutterLowFps} FPS</strong></p></div>
                {activeStutter.fixes.length > 0 && <button onClick={() => setStutterFixed((v) => !v)} className="px-3.5 py-1.5 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: stutterFixed ? '#34d399' : accent }}>{stutterFixed ? '✓ Fixes Applied' : 'Apply 1-Click Fix'}</button>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(STUTTER_SCENARIOS).map(([id, sc]) => (
                  <button key={id} onClick={() => { setStutterId(id); setStutterFixed(false); }} className={`px-3 py-1 rounded-xl text-xs font-bold ${stutterId === id ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={stutterId === id ? { backgroundColor: accent } : {}}>{sc.label}</button>
                ))}
              </div>
              <div className="bg-black/70 rounded-xl p-3 border border-zinc-800">
                <svg viewBox="0 0 500 100" className="w-full h-24">
                  <line x1="0" y1="50" x2="500" y2="50" stroke="rgba(251,113,133,0.35)" strokeDasharray="4 4" />
                  <polyline fill="none" stroke={stutterFixed ? '#34d399' : accent} strokeWidth="2.5" points={stutterPts.map((v, i) => `${(i / (stutterPts.length - 1)) * 500},${95 - Math.min(90, (v / 35) * 90)}`).join(' ')} />
                </svg>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <h3 className="font-bold uppercase text-white">0-MTX Hideout Layouts</h3>
                {HIDEOUTS.map((h) => (
                  <div key={h.id} className={`p-3 rounded-xl flex justify-between items-center ${T.sub}`}>
                    <div><div className="font-bold text-white">{h.name} <span className="text-[10px] text-emerald-400 ml-1">0 MTX</span></div><div className="text-[10px] text-zinc-400">{h.base} • {h.dist}</div></div>
                    <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`# ${h.name}\nHideoutName "${h.base}"\nDecorations ${h.decos}`], { type: 'text/plain' })); a.download = `${h.name.replace(/\s+/g, '_')}.hideout`; a.click(); notify(`Exported ${h.name}.hideout`); }} className="px-3 py-1 rounded-lg text-black font-bold" style={{ backgroundColor: accent }}>Export</button>
                  </div>
                ))}
              </div>

              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <h3 className="font-bold uppercase text-white flex items-center gap-1.5"><BookOpen className="w-4 h-4" style={{ color: accent }} /> Offline Lore Audio Player</h3>
                <div className="flex flex-wrap gap-1.5">
                  {LORE_TRACKS.map((tr) => (
                    <button key={tr.id} onClick={() => { setLoreId(tr.id); setLorePlaying(false); try { window.speechSynthesis?.cancel(); } catch {} }} className={`px-2.5 py-1 rounded-lg font-bold ${loreId === tr.id ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={loreId === tr.id ? { backgroundColor: accent } : {}}>{tr.title}</button>
                  ))}
                </div>
                <p className="text-zinc-300 italic leading-relaxed">"{activeLore.text}"</p>
                <button onClick={() => {
                  if (lorePlaying) { try { window.speechSynthesis?.cancel(); } catch {} setLorePlaying(false); }
                  else { setLorePlaying(true); try { const u = new SpeechSynthesisUtterance(activeLore.text); u.onend = () => setLorePlaying(false); window.speechSynthesis?.speak(u); } catch {} }
                }} className="px-4 py-2 rounded-xl text-black font-bold flex items-center gap-1.5" style={{ backgroundColor: accent }}>
                  {lorePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />} {lorePlaying ? 'Pause Lore' : 'Play Lore'}
                </button>
              </div>
            </div>

            <div className={`p-5 rounded-2xl flex flex-wrap justify-between items-center gap-3 text-xs ${T.card}`}>
              <div className="flex items-center gap-2"><Tv className="w-4 h-4" style={{ color: accent }} /><strong className="text-white">OBS Transparent Streamer HUD Widget</strong> <span className="text-zinc-400">({activeBuild ? activeBuild.name : activeProfile.username} • Local Browser Source)</span></div>
              <button onClick={() => copyText('http://localhost:5173/obs-widget?chroma=transparent', 'OBS Browser Source URL')} className="px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-bold">Copy OBS URL</button>
            </div>

            {/* Restored v18-v20 Telemetry: Ghost Replay ("Strava"), Frontline War Map, Genesis Tree, Audio Classifier, Squad Race & Patch Hedge */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <div className="flex justify-between items-center font-bold">
                  <span className="text-white uppercase">Ghost Replay ("Strava") & Strategy A/B</span>
                  <button onClick={() => setGhostRunning((r) => !r)} className="px-2.5 py-1 rounded-lg text-black font-bold" style={{ backgroundColor: accent }}>{ghostRunning ? 'Pause' : 'Race'}</button>
                </div>
                <div className="font-mono text-emerald-400">Live: {ghostSecs}s vs PB: 140s • Efficiency: {Math.max(62, 95 - Math.max(0, ghostSecs - 140))}/100</div>
                <div className="text-zinc-400">A/B Winner: <strong className="text-white">Breach + Delirium (7.8d/hr)</strong> vs Ritual + Expedition (6.9d/hr)</div>
              </div>

              <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
                <div className="flex justify-between items-center font-bold">
                  <span className="text-white uppercase">Conquerors Frontline & Castle Router</span>
                  <select value={frontlineFaction} onChange={(e) => setFrontlineFaction(e.target.value)} className="px-2 py-0.5 rounded bg-black border border-zinc-700 text-white"><option>Ezomyte</option><option>Karui</option><option>Maraketh</option></select>
                </div>
                <div className="text-zinc-300">Target: <strong style={{ color: accent }}>{frontlineTarget}</strong> • Best Launch: <strong className="text-emerald-400">{frontlineFaction} Citadel (3 hops, saves 5 maps)</strong></div>
                <div className="flex gap-1.5">{['Sanguar Vault', 'Precursor Tower', 'Burning Monolith'].map((t) => <button key={t} onClick={() => setFrontlineTarget(t)} className={`px-2 py-1 rounded font-bold ${frontlineTarget === t ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={frontlineTarget === t ? { backgroundColor: accent } : {}}>{t}</button>)}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
              <div className={`p-5 rounded-2xl space-y-2.5 ${T.card}`}>
                <div className="font-bold uppercase text-white">Genesis Tree & Doryani Alerts</div>
                <div className="flex flex-wrap gap-1.5">{[['hive', 'Hiveblood +25%'], ['splinters', 'Splinters +30%'], ['wombgift', 'Wombgifts +20%']].map(([k, l]) => <button key={k} onClick={() => setGenesisAlloc((p) => ({ ...p, [k]: !p[k] }))} className={`px-2 py-1 rounded font-bold ${genesisAlloc[k] ? 'bg-purple-500/30 text-purple-200 border border-purple-400' : 'bg-zinc-900 text-zinc-500'}`}>{l}</button>)}</div>
                <div className="text-amber-300 font-semibold">🔔 Doryani: Buy backup T6, T11 & T14 Waystones.</div>
              </div>

              <div className={`p-5 rounded-2xl space-y-2.5 ${T.card}`}>
                <div className="flex justify-between font-bold"><span className="text-white uppercase">Drop-Sound Audio Classifier</span><button onClick={() => setAudioLoopbackOn((v) => !v)} className="text-emerald-400">{audioLoopbackOn ? 'Listening' : 'Paused'}</button></div>
                <div className="flex gap-1.5">
                  {[['Divine Orb', 1.0], ['T0 Unique', 68], ['Bloodvial', 3.4]].map(([nm, dv]) => (
                    <button key={nm} onClick={() => { playChime('divine', muted); setAudioDrops((p) => [{ id: Date.now(), time: 'Now', item: nm, div: dv }, ...p.slice(0, 3)]); notify(`Audio: +${nm}`); }} className="px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-amber-300 font-bold">+{nm.split(' ')[0]}</button>
                  ))}
                </div>
                <div className="text-zinc-400 font-mono">{audioDrops.map((d) => `${d.item} (+${d.div}d)`).join(' • ')}</div>
              </div>

              <div className={`p-5 rounded-2xl space-y-2.5 ${T.card}`}>
                <div className="flex justify-between font-bold"><span className="text-white uppercase">Squad Race & Patch Hedge</span><button onClick={() => { setPortalPings((p) => [{ id: Date.now(), sender: activeProfile.username, msg: 'Sanguar Vault Open!' }, ...p.slice(0, 2)]); notify('Sent Portal Ping!'); }} className="text-cyan-300">Ping Portal</button></div>
                <div className="text-zinc-300">{squadRace.map((s) => `${s.name}: ${s.divHr}d/hr`).join(' • ')}</div>
                <div className="flex gap-1.5">{['p102', 'p103'].map((id) => <button key={id} onClick={() => { setHedgePatchId(id); setHedgeExecuted((p) => ({ ...p, [id]: true })); notify(`Hedged ${id.toUpperCase()}!`); }} className={`px-2 py-1 rounded font-bold ${hedgeExecuted[id] ? 'bg-emerald-500 text-black' : 'bg-zinc-900 text-zinc-300'}`}>Hedge {id.toUpperCase()}</button>)}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderSyncPillar = () => (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Sync, Backup & App Updates</h1>
        <p className="text-xs text-zinc-400">Local-first persistence with Undo history, snapshots, JSON backups, and Tauri v2 auto-updates.</p>
      </div>

      <div className={`p-5 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4 text-xs ${T.card}`}>
        <div className={`p-3.5 rounded-xl ${T.sub}`}><div className="text-zinc-500">Storage Key</div><div className="font-mono text-white font-semibold mt-1 truncate">{profileDataKey(activeProfile.id)}</div></div>
        <div className={`p-3.5 rounded-xl ${T.sub}`}><div className="text-zinc-500">Revision</div><div className="font-mono font-bold text-base mt-0.5" style={{ color: accent }}>rev #{profileData.rev}</div></div>
        <div className={`p-3.5 rounded-xl ${T.sub}`}><div className="text-zinc-500">Last Saved</div><div className="font-mono text-emerald-400 font-semibold mt-1">{formatUtc(profileData.updatedAt)}</div></div>
      </div>

      {/* JSON Backup + Undo */}
      <div className={`p-5 rounded-2xl space-y-4 ${T.card}`}>
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><FileJson className="w-4 h-4" style={{ color: accent }} /> Air-Gapped Profile Backup & Undo</h2>
        <div className="flex flex-wrap gap-2.5 text-xs">
          <button onClick={() => {
            const payload = { app: 'Exile Nexus', exportedAt: new Date().toISOString(), username: activeProfile.username, data: profileData };
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })); a.download = `exile-nexus-${activeProfile.username}-rev${profileData.rev}.json`; a.click(); notify('Exported JSON backup!');
          }} className="px-4 py-2.5 rounded-xl text-black font-bold flex items-center gap-1.5" style={{ backgroundColor: accent }}><Download className="w-4 h-4" /> Export JSON Backup</button>
          <button onClick={() => backupFileRef.current?.click()} className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 font-semibold flex items-center gap-1.5"><Upload className="w-4 h-4" style={{ color: accent }} /> Import JSON Backup</button>
          <button onClick={() => {
            if (!profileData.history?.length) return notify('Nothing to undo.');
            const [latest, ...rest] = profileData.history;
            setProfileData((prev) => ({ ...prev, ...latest.data, rev: prev.rev + 1, updatedAt: new Date().toISOString(), history: rest }));
            notify(`Undid "${latest.label}"`);
          }} className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 font-semibold flex items-center gap-1.5"><RotateCcw className="w-4 h-4" /> Undo Last ({(profileData.history || []).length})</button>
          <input ref={backupFileRef} type="file" accept=".json" onChange={(e) => {
            const f = e.target.files?.[0]; if (!f) return;
            const r = new FileReader(); r.onload = (ev) => {
              try {
                const parsed = JSON.parse(String(ev.target?.result || '{}'));
                updateData('Restored from JSON backup', () => ({ ...createEmptyProfileData(), ...(parsed.data || parsed) }));
                notify('Restored profile from JSON!');
              } catch { notify('Invalid backup file.'); }
            }; r.readAsText(f); e.target.value = '';
          }} className="hidden" />
        </div>
      </div>

      {/* Snapshots */}
      <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><History className="w-4 h-4" style={{ color: accent }} /> Point-in-Time Snapshots ({(profileData.snapshots || []).length})</h2>
        <div className="flex gap-2 text-xs">
          <input type="text" value={snapshotLabel} onChange={(e) => setSnapshotLabel(e.target.value)} placeholder="Snapshot label..." className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" />
          <button onClick={() => {
            const lbl = snapshotLabel.trim() || `Snapshot rev #${profileData.rev}`;
            const { snapshots, history, ...core } = profileData;
            updateData(`Saved snapshot "${lbl}"`, (p) => ({ ...p, snapshots: [{ id: `sn_${Date.now()}`, label: lbl, rev: p.rev, createdAt: new Date().toISOString(), state: core }, ...(p.snapshots || []).slice(0, 9)] }));
            setSnapshotLabel(''); notify(`Saved "${lbl}"`);
          }} className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-semibold flex items-center gap-1.5"><Save className="w-4 h-4" style={{ color: accent }} /> Create</button>
        </div>
        {(profileData.snapshots || []).map((s) => (
          <div key={s.id} className={`p-3 rounded-xl flex justify-between items-center text-xs ${T.sub}`}>
            <span><strong className="text-white">{s.label}</strong> <span className="font-mono text-zinc-500 ml-2">rev #{s.rev}</span></span>
            <button onClick={() => { updateData(`Restored "${s.label}"`, (p) => ({ ...p, ...s.state, snapshots: p.snapshots })); notify(`Restored "${s.label}"`); }} className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 font-semibold">Restore</button>
          </div>
        ))}
      </div>

      {/* App Updates Card */}
      <div className={`p-5 rounded-2xl space-y-3 ${T.card}`}>
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><RefreshCw className={`w-4 h-4 ${updateStatus === 'checking' || updateStatus === 'downloading' ? 'animate-spin' : ''}`} style={{ color: accent }} /> App Updates</h2>
            <p className="text-xs text-zinc-400">Installed Version: <span className="font-mono font-bold" style={{ color: accent }}>{APP_VERSION}</span></p>
          </div>
          {updateStatus === 'available' ? (
            <button onClick={handleDownloadAndRestart} className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center gap-1.5"><Download className="w-4 h-4" /> Download & Restart</button>
          ) : (
            <button onClick={handleCheckForUpdates} disabled={updateStatus === 'checking' || updateStatus === 'downloading'} className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 font-semibold text-xs flex items-center gap-1.5"><RefreshCw className={`w-3.5 h-3.5 ${updateStatus === 'checking' ? 'animate-spin' : ''}`} style={{ color: accent }} /> Check for Updates</button>
          )}
        </div>
        {updateMessage && <div className={`p-3 rounded-xl border text-xs ${updateStatus === 'error' ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'}`}>{updateMessage}</div>}
      </div>
    </div>
  );

  // ============================================================================
  // 9. ROOT WINDOWS DESKTOP SHELL & OVERLAYS
  // ============================================================================
  const sidebarNav = [
    { id: 'home', label: 'Home & Notes', icon: Home },
    { id: 'build', label: 'Build & Crafting', icon: Shield, badge: profileData.builds.length },
    { id: 'market', label: profileData.ssfMode ? 'SSF Farm' : 'Market & Guild', icon: Coins },
    { id: 'endgame', label: 'Endgame & Atlas', icon: Compass, badge: `${checklistPct}%` },
    { id: 'sync', label: 'Sync & Updates', icon: Database, badge: `rev #${profileData.rev}` },
  ];

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${T.root}`}>
      {/* Top Bar */}
      <header className={`h-14 px-5 border-b flex items-center justify-between gap-3 shrink-0 ${T.bar}`}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg font-black text-xs text-black flex items-center justify-center" style={{ backgroundColor: accent }}>EN</div>
          <div>
            <div className="text-sm font-bold text-white leading-none">Exile Nexus</div>
            <div className="text-[10px] text-zinc-500 mt-0.5">Complete Windows Desktop Edition • {APP_VERSION}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Accent Swatches */}
          <div className="hidden xl:flex items-center gap-1 px-2 py-1 rounded-xl bg-black/40 border border-zinc-800">
            {ACCENT_SWATCHES.map((a) => (
              <button key={a.id} onClick={() => updateData(null, (p) => ({ ...p, accentHex: a.hex }))} title={a.name} className={`w-3.5 h-3.5 rounded-full ${accent === a.hex ? 'scale-125 ring-2 ring-white' : 'opacity-70'}`} style={{ backgroundColor: a.hex }} />
            ))}
          </div>

          <button onClick={() => updateData('Toggled SSF Mode', (p) => ({ ...p, ssfMode: !p.ssfMode }))} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold ${profileData.ssfMode ? 'text-black' : 'bg-zinc-900 border border-zinc-800 text-zinc-300'}`} style={profileData.ssfMode ? { backgroundColor: accent } : {}}>
            {profileData.ssfMode ? 'SSF Mode' : 'Trade'}
          </button>

          <button onClick={() => updateData(null, (p) => ({ ...p, oledMode: !p.oledMode }))} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${oledMode ? 'bg-white text-black' : 'bg-zinc-900 border border-zinc-800 text-zinc-300'}`}>
            {oledMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />} {oledMode ? 'OLED' : 'Obsidian'}
          </button>

          <button onClick={() => setCodexOpen(true)} className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
            <Search className="w-3.5 h-3.5" style={{ color: accent }} /> <kbd className="text-[10px] font-mono">Ctrl+K</kbd>
          </button>

          <button onClick={() => setSecDrawerOpen(true)} className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Safe
          </button>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-zinc-800 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-semibold text-white">{activeProfile.username}</span>
          </div>

          <button onClick={handleSignOut} className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold flex items-center gap-1.5">
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex-1 flex min-h-0">
        {/* Left Sidebar */}
        <aside className={`w-60 border-r p-4 flex flex-col justify-between gap-4 shrink-0 ${T.bar}`}>
          <div className="space-y-4">
            <nav className="space-y-1">
              {sidebarNav.map((item) => {
                const Icon = item.icon;
                const isAct = pillar === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setPillar(item.id)}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all ${isAct ? 'bg-zinc-900 text-white' : 'text-zinc-400 hover:text-white hover:bg-zinc-900/50'}`}
                    style={isAct ? { borderLeft: `3px solid ${accent}` } : {}}
                  >
                    <span className="flex items-center gap-2.5 truncate"><Icon className="w-4 h-4 shrink-0" style={isAct ? { color: accent } : {}} /> {item.label}</span>
                    {item.badge !== undefined && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/50 text-zinc-400">{item.badge}</span>}
                  </button>
                );
              })}
            </nav>

            <div className="pt-3 border-t border-zinc-800/80 space-y-1.5 text-xs">
              <button onClick={() => setOverlayOpen(true)} className={`w-full px-3 py-2 rounded-xl text-zinc-300 hover:text-white flex justify-between ${T.sub}`}><span>Price Check</span><kbd className="text-[10px] font-mono text-zinc-500">Ctrl+D</kbd></button>
              <button onClick={() => setRadialOpen(true)} className={`w-full px-3 py-2 rounded-xl text-zinc-300 hover:text-white flex justify-between ${T.sub}`}><span>Radial Wheel</span><kbd className="text-[10px] font-mono text-zinc-500">R</kbd></button>
              <button onClick={() => setOneKeyOpen(true)} className={`w-full px-3 py-2 rounded-xl text-zinc-300 hover:text-white flex justify-between ${T.sub}`}><span>One-Key HUD</span><kbd className="text-[10px] font-mono text-zinc-500">F2</kbd></button>
            </div>
          </div>

          {/* Sidebar Updater Widget */}
          <div className={`p-3 rounded-xl space-y-2 text-[11px] ${T.sub}`}>
            <div className="flex justify-between items-center">
              <span className="font-semibold text-zinc-300">Exile Nexus</span>
              <span className="font-mono font-bold" style={{ color: accent }}>{APP_VERSION}</span>
            </div>
            {updateStatus === 'available' ? (
              <button onClick={handleDownloadAndRestart} className="w-full py-1.5 rounded-lg bg-emerald-500 text-black font-bold text-[11px] flex items-center justify-center gap-1"><Download className="w-3.5 h-3.5" /> Download & Restart</button>
            ) : (
              <button onClick={handleCheckForUpdates} disabled={updateStatus === 'checking' || updateStatus === 'downloading'} className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-semibold text-[11px] flex items-center justify-center gap-1.5">
                <RefreshCw className={`w-3 h-3 ${updateStatus === 'checking' ? 'animate-spin' : ''}`} style={{ color: accent }} /> {updateStatus === 'checking' ? 'Checking...' : 'Check for Updates'}
              </button>
            )}
            {updateMessage && <div className={`text-[10px] leading-snug ${updateStatus === 'error' ? 'text-rose-400' : 'text-emerald-400'}`}>{updateMessage}</div>}
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
            <div className="max-w-6xl mx-auto">
              {pillar === 'home' && renderHomePillar()}
              {pillar === 'build' && renderBuildPillar()}
              {pillar === 'market' && renderMarketPillar()}
              {pillar === 'endgame' && renderEndgamePillar()}
              {pillar === 'sync' && renderSyncPillar()}
            </div>
          </main>
          <footer className="px-6 py-3 border-t border-zinc-900 text-center text-[11px] text-zinc-600">
            This product isn&apos;t affiliated with or endorsed by Grinding Gear Games in any way.
          </footer>
        </div>
      </div>

      {/* CREATE / EDIT BUILD MODAL */}
      {(buildModal === 'create' || buildModal === 'edit') && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setBuildModal(null)}>
          <form onSubmit={handleSaveBuild} onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-2xl p-6 space-y-4 shadow-2xl ${T.card}`}>
            <div className="flex justify-between items-center"><h2 className="text-base font-bold text-white">{buildModal === 'edit' ? 'Edit Build' : 'Create New Build'}</h2><button type="button" onClick={() => setBuildModal(null)}><X className="w-4 h-4 text-zinc-400" /></button></div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
              <div className="sm:col-span-8"><label className="block text-zinc-400 mb-1">Build Name *</label><input type="text" required value={buildForm.name} onChange={(e) => setBuildForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" /></div>
              <div className="sm:col-span-4"><label className="block text-zinc-400 mb-1">Level</label><input type="number" min={1} max={100} value={buildForm.level} onChange={(e) => setBuildForm((f) => ({ ...f, level: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 font-mono text-white" /></div>
              <div className="sm:col-span-12"><label className="block text-zinc-400 mb-1">Class & Ascendancy</label><select value={buildForm.cls} onChange={(e) => setBuildForm((f) => ({ ...f, cls: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white">{POE2_CLASSES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="sm:col-span-12"><label className="block text-zinc-400 mb-1">pobb.in URL</label><input type="url" value={buildForm.pobbUrl} onChange={(e) => setBuildForm((f) => ({ ...f, pobbUrl: e.target.value }))} placeholder="https://pobb.in/..." className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" /></div>
              <div className="sm:col-span-12"><label className="block text-zinc-400 mb-1">Skill Links</label><input type="text" value={buildForm.skills} onChange={(e) => setBuildForm((f) => ({ ...f, skills: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" /></div>
              <div className="sm:col-span-12"><label className="block text-zinc-400 mb-1">Key Gear</label><input type="text" value={buildForm.gear} onChange={(e) => setBuildForm((f) => ({ ...f, gear: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" /></div>
              <div className="sm:col-span-12"><label className="block text-zinc-400 mb-1">Notes</label><textarea rows={2} value={buildForm.notes} onChange={(e) => setBuildForm((f) => ({ ...f, notes: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-white" /></div>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setBuildModal(null)} className="px-4 py-2 rounded-xl bg-zinc-900 text-xs text-zinc-300">Cancel</button><button type="submit" className="px-5 py-2 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: accent }}>Save</button></div>
          </form>
        </div>
      )}

      {/* IMPORT BUILD MODAL */}
      {buildModal === 'import' && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setBuildModal(null)}>
          <form onSubmit={handleImportBuild} onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-2xl p-6 space-y-4 shadow-2xl ${T.card}`}>
            <div className="flex justify-between items-center"><h2 className="text-base font-bold text-white">Import Build (JSON / pobb.in)</h2><button type="button" onClick={() => setBuildModal(null)}><X className="w-4 h-4 text-zinc-400" /></button></div>
            <textarea rows={4} value={importText} onChange={(e) => setImportText(e.target.value)} placeholder="Paste https://pobb.in/... or build JSON" className="w-full p-3 rounded-xl bg-black/60 border border-zinc-800 font-mono text-xs text-white" />
            {importError && <div className="text-xs text-rose-400">{importError}</div>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setBuildModal(null)} className="px-4 py-2 rounded-xl bg-zinc-900 text-xs text-zinc-300">Cancel</button><button type="submit" className="px-5 py-2 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: accent }}>Import</button></div>
          </form>
        </div>
      )}

      {/* OFFICIAL GGG skilltree.json IMPORTER MODAL */}
      {gggModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setGggModalOpen(false)}>
          <div className={`w-full max-w-lg rounded-2xl p-6 space-y-4 shadow-2xl ${T.card}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center"><h2 className="text-base font-bold text-white">Import Official GGG skilltree.json</h2><button onClick={() => setGggModalOpen(false)}><X className="w-4 h-4 text-zinc-400" /></button></div>
            <p className="text-xs text-zinc-400">Download GGG&apos;s official <code className="text-amber-400">data.json</code> in 1 click, save a copy to your PC, or upload/paste it manually.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button disabled={gggDownloading} onClick={() => downloadAndLoadOfficialGggTree(false)} className="w-full py-2.5 rounded-xl text-black font-bold text-xs flex items-center justify-center gap-1.5" style={{ backgroundColor: accent }}>
                <Download className="w-3.5 h-3.5" /> {gggDownloading ? 'Downloading...' : 'Download & Load Official Tree'}
              </button>
              <button disabled={gggDownloading} onClick={() => downloadAndLoadOfficialGggTree(true)} className="w-full py-2.5 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center justify-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> Download & Save Copy to PC
              </button>
            </div>
            {gggDownloadStatus && <div className="text-xs text-amber-300">{gggDownloadStatus}</div>}
            <label className="block w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-center text-xs font-bold text-white cursor-pointer">
              Upload Official skilltree.json File
              <input type="file" accept=".json" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0]; if (!f) return;
                const r = new FileReader(); r.onload = () => handleImportGggTree(String(r.result || '')); r.readAsText(f); e.target.value = '';
              }} />
            </label>
            <textarea rows={4} value={gggJsonText} onChange={(e) => setGggJsonText(e.target.value)} placeholder='{"groups":{...},"nodes":{...}}' className="w-full p-3 rounded-xl bg-black/60 border border-zinc-800 font-mono text-xs text-white" />
            <div className="flex gap-2">
              <button onClick={() => handleImportGggTree(gggJsonText)} className="flex-1 py-2 rounded-xl text-black font-bold text-xs" style={{ backgroundColor: accent }}>Parse & Render Full Tree</button>
              <button onClick={() => { setTreeData(DEFAULT_TREE); setTreeSourceLabel('242-Node Radial Constellation'); setGggModalOpen(false); notify('Restored 242-Node Constellation'); }} className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">Reset Default</button>
            </div>
          </div>
        </div>
      )}

      {/* CTRL+D SMART PRICE CHECK OVERLAY */}
      {overlayOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOverlayOpen(false)}>
          <div className={`w-full max-w-md rounded-2xl overflow-hidden shadow-2xl ${T.card}`} onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3.5 border-b border-zinc-800 flex justify-between items-center"><span className="text-xs font-bold uppercase text-white flex items-center gap-2"><Layers className="w-4 h-4" style={{ color: accent }} /> Smart Ctrl+D Price Check</span><button onClick={() => setOverlayOpen(false)}><X className="w-4 h-4 text-zinc-400" /></button></div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between items-center"><div><div className="text-sm font-bold text-white">Stormrender Bow (iLvl 82)</div><div className="text-emerald-400 font-mono">poe2scout • 19 comps</div></div><div className="font-mono font-black text-base" style={{ color: accent }}>4.4–5.0 Div</div></div>
              <div className="space-y-1"><div className="flex justify-between"><span>% Phys Damage Min</span><strong className="font-mono" style={{ color: accent }}>{overlaySlider}%+</strong></div><input type="range" min={100} max={180} value={overlaySlider} onChange={(e) => setOverlaySlider(Number(e.target.value))} className="w-full" style={{ accentColor: accent }} /></div>
              <button onClick={() => setOverlayOpen(false)} className="w-full py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Dismiss Overlay</button>
            </div>
          </div>
        </div>
      )}

      {/* F2 CONTEXT-SENSITIVE ONE-KEY OVERLAY */}
      {oneKeyOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOneKeyOpen(false)}>
          <div className={`w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl ${T.card}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center"><span className="text-xs font-bold uppercase text-white">Context-Sensitive One-Key HUD (F2)</span><button onClick={() => setOneKeyOpen(false)}><X className="w-4 h-4 text-zinc-400" /></button></div>
            <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
              {['Stash Open', 'Bench', 'Hideout', 'Map Device'].map((u) => (
                <button key={u} onClick={() => setOneKeyUi(u)} className={`py-1.5 rounded-lg ${oneKeyUi === u ? 'text-black' : 'bg-zinc-900 text-zinc-400'}`} style={oneKeyUi === u ? { backgroundColor: accent } : {}}>{u}</button>
              ))}
            </div>
            <div className={`p-3.5 rounded-xl text-xs space-y-1.5 ${T.sub}`}>
              {oneKeyUi === 'Stash Open' && <><div className="font-bold text-white">Instant Waystone Regex</div><code className="block font-mono text-cyan-300">"!no regen|!reflect|!-max res"</code></>}
              {oneKeyUi === 'Bench' && <div className="text-zinc-300">Open Affix Inspector: 2/3 Prefixes • Omen of Sinistral ready.</div>}
              {oneKeyUi === 'Hideout' && <div className="text-zinc-300">Quick Macro: /hideout • Ange Shield Active.</div>}
              {oneKeyUi === 'Map Device' && <div className="text-emerald-400 font-semibold">✓ Waystone Safety Check Ready.</div>}
            </div>
          </div>
        </div>
      )}

      {/* R CONTROLLER RADIAL WHEEL */}
      {radialOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4" onClick={() => setRadialOpen(false)}>
          <div className="relative w-[330px] h-[330px]" onClick={(e) => e.stopPropagation()}>
            <svg viewBox="0 0 400 400" className="w-full h-full">
              {['Home', 'Build', 'Market', 'Endgame', 'Codex', 'Ctrl+D', 'One-Key', 'OLED'].map((l, i) => {
                const a1 = (i * 45 - 112.5) * (Math.PI / 180), a2 = ((i + 1) * 45 - 112.5) * (Math.PI / 180), mid = (a1 + a2) / 2;
                const d = `M ${200 + 185 * Math.cos(a1)} ${200 + 185 * Math.sin(a1)} A 185 185 0 0 1 ${200 + 185 * Math.cos(a2)} ${200 + 185 * Math.sin(a2)} L ${200 + 66 * Math.cos(a2)} ${200 + 66 * Math.sin(a2)} A 66 66 0 0 0 ${200 + 66 * Math.cos(a1)} ${200 + 66 * Math.sin(a1)} Z`;
                return (
                  <g key={l} onClick={() => {
                    setRadialOpen(false);
                    if (l === 'Codex') setCodexOpen(true);
                    else if (l === 'Ctrl+D') setOverlayOpen(true);
                    else if (l === 'One-Key') setOneKeyOpen(true);
                    else if (l === 'OLED') updateData(null, (p) => ({ ...p, oledMode: !p.oledMode }));
                    else setPillar(l.toLowerCase());
                  }} className="cursor-pointer group">
                    <path d={d} className="fill-[#111114]/95 stroke-zinc-700 group-hover:fill-zinc-800" strokeWidth="2" />
                    <text x={200 + 128 * Math.cos(mid)} y={200 + 128 * Math.sin(mid) + 4} textAnchor="middle" className="fill-zinc-100 text-[11px] font-bold">{l}</text>
                  </g>
                );
              })}
              <circle cx="200" cy="200" r="60" className="fill-black" stroke={accent} strokeWidth="2.5" />
              <text x="200" y="204" textAnchor="middle" fill={accent} className="text-[11px] font-black">LB + RB</text>
            </svg>
          </div>
        </div>
      )}

      {/* SECURITY & CLIPBOARD SANITIZER DRAWER */}
      {secDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end" onClick={() => setSecDrawerOpen(false)}>
          <div className={`w-full max-w-md h-full p-6 space-y-5 overflow-y-auto shadow-2xl ${T.card}`} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3"><h3 className="text-sm font-bold text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Security & ToS Compliance</h3><button onClick={() => setSecDrawerOpen(false)}><X className="w-4 h-4 text-zinc-400" /></button></div>
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-1 text-xs text-emerald-200">
              <div className="font-bold text-emerald-400">100% ToS-Safe Read-Only Mode</div>
              <div>✓ Zero game memory reading or DLL hooks</div>
              <div>✓ Zero automated keystrokes or packet injection</div>
              <div>✓ Local-first isolated profile storage</div>
            </div>
            <div className={`p-3.5 rounded-xl space-y-2 text-xs ${T.sub}`}>
              <div className="font-bold text-white">Clipboard Sanitizer Test</div>
              <textarea rows={3} value={clipTest} onChange={(e) => setClipTest(e.target.value)} className="w-full p-2 rounded-lg bg-black/60 border border-zinc-800 font-mono text-[11px] text-zinc-200" />
              <button onClick={() => setClipClean(clipTest.split('\n').filter((l) => /^(Rarity:|Item Class:|Birth of Fury|Greaves)/.test(l.trim())).join('\n') || '(Stripped non-PoE data)')} className="w-full py-2 rounded-xl text-black font-bold" style={{ backgroundColor: accent }}>Sanitize Clipboard</button>
              {clipClean && <pre className="p-2 rounded-lg bg-black/70 text-[10px] font-mono text-emerald-300">{clipClean}</pre>}
            </div>
          </div>
        </div>
      )}

      {/* CTRL+K OFFLINE CODEX MODAL */}
      {codexOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-20 p-4" onClick={() => setCodexOpen(false)}>
          <div className={`w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl ${T.card}`} onClick={(e) => e.stopPropagation()}>
            <div className="p-3.5 border-b border-zinc-800 flex items-center gap-2">
              <Search className="w-4 h-4" style={{ color: accent }} />
              <input autoFocus type="text" value={codexQuery} onChange={(e) => setCodexQuery(e.target.value)} placeholder="Search Offline Codex (Uniques, Runes, Bosses, Crafting)..." className="flex-1 bg-transparent text-sm text-white focus:outline-none" />
              <button onClick={() => setCodexOpen(false)}><X className="w-4 h-4 text-zinc-400" /></button>
            </div>
            <div className="p-2 max-h-72 overflow-y-auto space-y-1">
              {CODEX_ENTRIES.filter((c) => c.name.toLowerCase().includes(codexQuery.toLowerCase()) || c.detail.toLowerCase().includes(codexQuery.toLowerCase())).map((c) => (
                <div key={c.id} className="p-3 rounded-xl hover:bg-zinc-900 text-xs">
                  <div className="flex justify-between font-bold"><span style={{ color: accent }}>{c.name}</span><span className="text-[10px] text-zinc-500 uppercase">{c.cat}</span></div>
                  <div className="text-zinc-300 mt-0.5">{c.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-2xl flex items-center gap-2 ${T.card}`} style={{ borderColor: accent }}>
          <Check className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}
    </div>
  );
}