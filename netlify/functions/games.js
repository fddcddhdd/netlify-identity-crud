import {
  error,
  getUser,
  isAdminUser,
  json,
  loadGames,
  makeId,
  normalizeGameInput,
  parseJsonBody,
  saveGames
} from "./_lib/data.js";

export const handler = async (event, context) => {
  const user = getUser(context);
  const admin = isAdminUser(user);

  try {
    const games = await loadGames();

    if (event.httpMethod === "GET") {
      return json({ games, isAdmin: admin });
    }

    if (!user) return error("ログインが必要です。", 401);
    if (!admin) return error("管理ユーザだけ実行できます。", 403);

    if (event.httpMethod === "POST") {
      const input = parseJsonBody(event);
      const values = normalizeGameInput(input);
      const now = new Date().toISOString();
      const game = {
        id: makeId(),
        ...values,
        createdAt: now,
        updatedAt: now
      };
      await saveGames([game, ...games]);
      return json({ game }, 201);
    }

    if (event.httpMethod === "PUT") {
      const input = parseJsonBody(event);
      const id = String(input.id ?? "").trim();
      const index = games.findIndex((game) => game.id === id);
      if (index === -1) return error("対象のゲームが見つかりません。", 404);

      const values = normalizeGameInput(input, { partial: true });
      games[index] = {
        ...games[index],
        ...values,
        updatedAt: new Date().toISOString()
      };
      await saveGames(games);
      return json({ game: games[index] });
    }

    if (event.httpMethod === "DELETE") {
      const id = String(event.queryStringParameters?.id ?? "").trim();
      const index = games.findIndex((game) => game.id === id);
      if (index === -1) return error("対象のゲームが見つかりません。", 404);
      const [deleted] = games.splice(index, 1);
      await saveGames(games);
      return json({ deleted });
    }

    return error("許可されていないHTTPメソッドです。", 405);
  } catch (err) {
    return error(err.message ?? "処理に失敗しました。", 400);
  }
};
