import { getUser, json, userSummary } from "./_lib/data.js";

export const handler = async (event, context) => {
  const user = getUser(context);
  return json({ user: userSummary(user) });
};
