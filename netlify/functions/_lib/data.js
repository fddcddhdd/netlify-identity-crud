import { getStore } from "@netlify/blobs";
import { randomUUID } from "node:crypto";
import { defaultGames } from "./default-games.js";

const STORE_NAME = "boardgame-cafe";
const GAMES_KEY = "games.json";
const RECORDS_KEY = "records.json";

export const json = (data, status = 200) => ({
  statusCode: status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  },
  body: JSON.stringify(data)
});

export const error = (message, status = 400) => json({ error: message }, status);

export const parseJsonBody = (event) => {
  if (!event.body) return {};
  try {
    return JSON.parse(event.body);
  } catch {
    throw new Error("JSONの形式が正しくありません。");
  }
};

export const makeId = () => {
  if (typeof randomUUID === "function") return randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const readJson = async (key, fallback) => {
  const store = getStore(STORE_NAME);
  const value = await store.get(key, { type: "json" });
  if (Array.isArray(value)) return value;
  return fallback;
};

const writeJson = async (key, value) => {
  const store = getStore(STORE_NAME);
  await store.setJSON(key, value, {
    metadata: {
      updatedAt: new Date().toISOString()
    }
  });
};

export const loadGames = async () => readJson(GAMES_KEY, defaultGames);
export const saveGames = async (games) => writeJson(GAMES_KEY, games);
export const resetGames = async () => {
  await saveGames(defaultGames);
  return defaultGames;
};

export const loadRecords = async () => readJson(RECORDS_KEY, []);
export const saveRecords = async (records) => writeJson(RECORDS_KEY, records);

const splitEnvList = (value = "") =>
  String(value)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

export const getRoles = (user) => {
  const values = [
    user?.roles,
    user?.app_metadata?.roles,
    user?.user_metadata?.roles
  ];

  return values
    .filter(Array.isArray)
    .flat()
    .map((role) => String(role).toLowerCase());
};

export const isAdminUser = (user) => {
  if (!user) return false;
  const roles = getRoles(user);
  const adminEmails = splitEnvList(process.env.ADMIN_EMAILS);
  const email = String(user.email ?? "").toLowerCase();
  return roles.includes("admin") || adminEmails.includes(email);
};

export const getUser = (context) => context?.clientContext?.user ?? null;

export const userSummary = (user) => {
  if (!user) return null;
  return {
    id: user.sub ?? user.id ?? user.user_id ?? "",
    email: user.email ?? "",
    roles: getRoles(user),
    isAdmin: isAdminUser(user)
  };
};

export const userId = (user) => user?.sub ?? user?.id ?? user?.user_id ?? "";

export const normalizeGameInput = (input, { partial = false } = {}) => {
  const output = {};

  const read = (name) => input[name];

  if (!partial || read("title") !== undefined) {
    const title = String(read("title") ?? "").trim();
    if (!title) throw new Error("ゲーム名は必須です。");
    if (title.length > 80) throw new Error("ゲーム名は80文字以内にしてください。");
    output.title = title;
  }

  if (!partial || read("players") !== undefined) {
    const players = String(read("players") ?? "").trim();
    if (!players) throw new Error("人数は必須です。");
    if (players.length > 30) throw new Error("人数は30文字以内にしてください。");
    output.players = players;
  }

  if (!partial || read("minutes") !== undefined) {
    const minutes = Number(read("minutes") ?? 0);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) {
      throw new Error("時間は1〜600分で入力してください。");
    }
    output.minutes = Math.round(minutes);
  }

  if (!partial || read("difficulty") !== undefined) {
    const difficulty = String(read("difficulty") ?? "").trim();
    if (!["初級", "中級", "上級"].includes(difficulty)) {
      throw new Error("難易度の値が正しくありません。");
    }
    output.difficulty = difficulty;
  }

  if (!partial || read("category") !== undefined) {
    const category = String(read("category") ?? "").trim();
    if (!category) throw new Error("カテゴリは必須です。");
    if (category.length > 50) throw new Error("カテゴリは50文字以内にしてください。");
    output.category = category;
  }

  if (!partial || read("summary") !== undefined) {
    const summary = String(read("summary") ?? "").trim();
    if (!summary) throw new Error("紹介文は必須です。");
    if (summary.length > 240) throw new Error("紹介文は240文字以内にしてください。");
    output.summary = summary;
  }

  if (!partial || read("tags") !== undefined) {
    const rawTags = Array.isArray(read("tags"))
      ? read("tags")
      : String(read("tags") ?? "").split(/[、,]/u);
    output.tags = rawTags
      .map((tag) => String(tag).trim())
      .filter(Boolean)
      .slice(0, 8);
  }

  return output;
};

export const normalizeRecordInput = (input, { partial = false } = {}) => {
  const output = {};

  if (!partial || input.gameId !== undefined) {
    const gameId = String(input.gameId ?? "").trim();
    if (!gameId) throw new Error("ゲームを選択してください。");
    output.gameId = gameId;
  }

  if (!partial || input.status !== undefined) {
    const status = String(input.status ?? "").trim();
    if (!["want", "played"].includes(status)) {
      throw new Error("状態の値が正しくありません。");
    }
    output.status = status;
  }

  if (!partial || input.rating !== undefined) {
    const rating = Number(input.rating ?? 0);
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      throw new Error("評価は0〜5で入力してください。");
    }
    output.rating = Math.round(rating);
  }

  if (!partial || input.memo !== undefined) {
    const memo = String(input.memo ?? "").trim();
    if (memo.length > 500) throw new Error("メモは500文字以内にしてください。");
    output.memo = memo;
  }

  return output;
};
