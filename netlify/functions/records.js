import {
  error,
  getUser,
  isAdminUser,
  json,
  loadGames,
  loadRecords,
  makeId,
  normalizeRecordInput,
  parseJsonBody,
  saveRecords,
  userId
} from "./_lib/data.js";

const canTouch = (user, record) => isAdminUser(user) || record.ownerId === userId(user);

export const handler = async (event, context) => {
  const user = getUser(context);
  if (!user) return error("ログインが必要です。", 401);

  const admin = isAdminUser(user);
  const ownerId = userId(user);

  try {
    const [games, records] = await Promise.all([loadGames(), loadRecords()]);

    if (event.httpMethod === "GET") {
      const visibleRecords = admin ? records : records.filter((record) => record.ownerId === ownerId);
      return json({ records: visibleRecords, isAdmin: admin });
    }

    if (event.httpMethod === "POST") {
      const input = parseJsonBody(event);
      const values = normalizeRecordInput(input);
      const game = games.find((current) => current.id === values.gameId);
      if (!game) return error("対象のゲームが見つかりません。", 404);

      const now = new Date().toISOString();
      const existingIndex = records.findIndex(
        (record) => record.ownerId === ownerId && record.gameId === values.gameId
      );

      if (existingIndex >= 0) {
        records[existingIndex] = {
          ...records[existingIndex],
          ...values,
          gameTitle: game.title,
          ownerEmail: user.email ?? "",
          updatedAt: now
        };
        await saveRecords(records);
        return json({ record: records[existingIndex] });
      }

      const record = {
        id: makeId(),
        ...values,
        gameTitle: game.title,
        ownerId,
        ownerEmail: user.email ?? "",
        createdAt: now,
        updatedAt: now
      };
      records.unshift(record);
      await saveRecords(records);
      return json({ record }, 201);
    }

    if (event.httpMethod === "PUT") {
      const input = parseJsonBody(event);
      const id = String(input.id ?? "").trim();
      const index = records.findIndex((record) => record.id === id);
      if (index === -1) return error("対象の記録が見つかりません。", 404);
      if (!canTouch(user, records[index])) return error("この記録を編集する権限がありません。", 403);

      const values = normalizeRecordInput(input, { partial: true });
      if (values.gameId) {
        const game = games.find((current) => current.id === values.gameId);
        if (!game) return error("対象のゲームが見つかりません。", 404);
        values.gameTitle = game.title;
      }

      records[index] = {
        ...records[index],
        ...values,
        updatedAt: new Date().toISOString()
      };
      await saveRecords(records);
      return json({ record: records[index] });
    }

    if (event.httpMethod === "DELETE") {
      const id = String(event.queryStringParameters?.id ?? "").trim();
      const index = records.findIndex((record) => record.id === id);
      if (index === -1) return error("対象の記録が見つかりません。", 404);
      if (!canTouch(user, records[index])) return error("この記録を削除する権限がありません。", 403);
      const [deleted] = records.splice(index, 1);
      await saveRecords(records);
      return json({ deleted });
    }

    return error("許可されていないHTTPメソッドです。", 405);
  } catch (err) {
    return error(err.message ?? "処理に失敗しました。", 400);
  }
};
