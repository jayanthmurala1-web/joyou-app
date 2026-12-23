import { db } from "@/lib/db";
import { getConnection } from "@/lib/connections";
import { fetchRepos, reposToFacts } from "@/lib/github";
import { currentUserId, unauthorized } from "@/lib/session";

export async function POST() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const gh = await getConnection(userId, "github");
  if (!gh) return Response.json({ error: "Connect GitHub first on the Connections page." }, { status: 400 });
  const repos = await fetchRepos(gh.token);
  if (repos === "unauthorized") return Response.json({ error: "GitHub access expired. Reconnect GitHub on the Connections page." }, { status: 401 });

  const facts = reposToFacts(repos);
  if (!facts.length) return Response.json({ imported: 0 });

  const now = new Date();
  // Upsert by (user, repo/language). Pipeline update keeps any text the user edited by hand.
  await (await db()).collection("facts").bulkWrite(facts.map(f => ({
    updateOne: {
      filter: { userId, "source.type": "github", "source.ref": f.ref },
      update: [{ $set: {
        userId, kind: f.kind, source: { type: "github", ref: f.ref },
        text: { $cond: [{ $eq: ["$editedByUser", true] }, "$text", f.text] },
        editedByUser: { $ifNull: ["$editedByUser", false] },
        createdAt: { $ifNull: ["$createdAt", now] },
        updatedAt: now,
      } }],
      upsert: true,
    },
  })), { ordered: false });

  return Response.json({ imported: facts.length });
}
