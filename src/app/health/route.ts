import { database } from "../../server/db";
export const dynamic = "force-dynamic";
export function GET() {
  database().prepare("SELECT 1").get();
  return Response.json({ ok: true });
}
