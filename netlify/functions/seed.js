import { error, getUser, isAdminUser, json, resetGames } from "./_lib/data.js";

export const handler = async (event, context) => {
  const user = getUser(context);
  if (!user) return error("ログインが必要です。", 401);
  if (!isAdminUser(user)) return error("管理ユーザだけ実行できます。", 403);
  if (event.httpMethod !== "POST") return error("POSTで実行してください。", 405);

  const games = await resetGames();
  return json({ message: "初期ゲーム一覧に戻しました。", games });
};
