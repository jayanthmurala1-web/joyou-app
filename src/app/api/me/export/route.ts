import { db } from "@/lib/db";
import { toClient } from "@/lib/facts";
import { currentUserId, unauthorized } from "@/lib/session";

// Everything we store about the user, as one downloadable JSON file.
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const d = await db();
  const [user, facts, resumes, customConnectors, contacts, applications] = await Promise.all([
    d.collection("users").findOne({ _id: userId }, { projection: { _id: 0, clerkId: 0 } }),
    d.collection("facts").find({ userId }).toArray(),
    d.collection("resumes").find({ userId }, { projection: { _id: 0, userId: 0 } }).toArray(),
    // Names and URLs only: login tokens are credentials, not the user's data.
    d.collection("mcp_servers").find({ userId }, { projection: { _id: 0, name: 1, url: 1, status: 1 } }).toArray(),
    d.collection("contacts").find({ userId }, { projection: { _id: 0, userId: 0 } }).toArray(),
    d.collection("applications").find({ userId }, { projection: { _id: 0, userId: 0 } }).toArray(),
  ]);
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), user, facts: facts.map(f => toClient(f as never)), resumes, customConnectors, contacts, applications }, null, 2);
  return new Response(body, {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="joyou-export.json"' },
  });
}
