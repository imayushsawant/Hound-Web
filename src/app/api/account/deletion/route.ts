import { requestAccountDeletion } from "@/lib/server/account-deletion";
import { accountId, BodyTooLarge, json, jsonBody } from "@/lib/server/api";

export async function POST(request: Request) {
  const owner = await accountId();
  if (!owner) return json({ error: "Sign in to delete your account." }, 401);
  try {
    const body = await jsonBody(request, 256);
    if (
      !body ||
      typeof body !== "object" ||
      !("confirmation" in body) ||
      body.confirmation !== "DELETE"
    ) {
      return json({ error: "Type DELETE to confirm account deletion." }, 400);
    }
    await requestAccountDeletion(owner);
    return json({ requested: true }, 202);
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof BodyTooLarge)
      return json({ error: "Invalid deletion request." }, 400);
    console.error("Account deletion request could not be saved");
    return json({ error: "Couldn’t request deletion. Please try again." }, 503);
  }
}
