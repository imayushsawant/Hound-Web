export const stages = ["Saved", "Applied", "Screening", "OA", "Interview", "Offer", "Rejected", "Ghosted", "Withdrawn"] as const;
export type Stage = typeof stages[number];
export type Round = { id: string; title: string; date: string; status: "Upcoming" | "Completed" | "Skipped"; prep: string; notes: string };
export type Application = {
  id: string; company: string; role: string; stage: Stage; location: string;
  source: string; url: string; applied: string; updated: string; employment: string;
  nextAction: string; followUpDone: boolean; resumeId: string | null; resumeName: string;
  notes: string; offer: string; rejection: string; rounds: Round[];
};
export type Board = { id: string; name: string; url: string; frequency: number; checked: string };
export type Company = { name: string; domain: string; overview: string; notes: string };
export type Store = { version: 1; applications: Application[]; companies: Company[]; boards: Board[]; settings: { name: string; followUpDays: number; country: string }; demo: boolean };
export const terminal: readonly Stage[] = ["Offer", "Rejected", "Ghosted", "Withdrawn"];
export const active = (a: Application) => !terminal.includes(a.stage) && a.stage !== "Saved";
export function day(offset = 0) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDays(date: string, count: number) {
  const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + count);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function nextAction(a: Application, followUpDays = 7, today = day()) {
  if (a.nextAction.trim()) return a.nextAction.trim();
  if (terminal.includes(a.stage)) return a.stage === "Offer" ? "Review offer" : "";
  const round = a.rounds.filter(r => r.status === "Upcoming" && r.date).sort((x,y) => x.date.localeCompare(y.date))[0];
  if (round) return `${round.title} · ${formatDate(round.date)}`;
  if (a.applied && active(a) && !a.followUpDone && addDays(a.applied, followUpDays) <= today) return "Follow up";
  return "";
}
export function formatDate(value: string) { return value ? new Date(`${value.slice(0,10)}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"; }
export function safeUrl(value: string) { try { const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); return ["http:","https:"].includes(url.protocol) ? url.href : ""; } catch { return ""; } }
export function emptyStore(): Store { return { version: 1, demo: false, applications: [], companies: [], boards: [], settings: { name: "", followUpDays: 7, country: "India" } }; }
export function demoStore(): Store {
  const specs: [string,string,Stage,string,number][] = [
    ["Linear","Product Designer","Interview","San Francisco, CA",-9],
    ["Vercel","Design Engineer","Applied","Remote",-3],
    ["Notion","Product Designer","Screening","New York, NY",-5],
    ["Figma","Brand Designer","Interview","San Francisco, CA",-12],
    ["Stripe","Product Designer","Applied","Remote",-10],
    ["Raycast","Design Engineer","Saved","Remote",0],
    ["Framer","Product Designer","Offer","Amsterdam, NL",-18],
    ["Spotify","Product Designer","Rejected","London, UK",-21],
  ];
  return { ...emptyStore(), demo: true,
    companies: specs.map(([name]) => ({name, domain: `${name.toLowerCase()}.${name === "Linear" ? "app" : name === "Notion" ? "so" : "com"}`, overview: "", notes: ""})),
    applications: specs.map(([company,role,stage,location,offset],i) => ({id:`demo-${i}`, company,role,stage,location,source:i%2 ? "Company website" : "LinkedIn",url:"",applied:stage === "Saved" ? "" : day(offset), updated: day(-i%3),employment:"Full-time",nextAction:"",followUpDone:false,resumeId:null,resumeName:"",notes:"",offer:stage === "Offer" ? "Offer received — add compensation details" : "",rejection:"",rounds:i === 0 || i === 3 ? [{id:`round-${i}`,title:i === 0 ? "Portfolio review" : "Design interview",date:day(i === 0 ? 1 : 3), status:"Upcoming",prep:"",notes:""}] : []})),
    boards: [{id:"board-1",name:"LinkedIn",url:"https://www.linkedin.com/jobs",frequency:2,checked:day(-3)},{id:"board-2",name:"Wellfound",url:"https://wellfound.com/jobs",frequency:3,checked:day(-1)}],
  };
}
export function validStore(value: unknown): value is Store {
  if (!value || typeof value !== "object") return false;
  const s = value as Store;
  return s.version === 1 && Array.isArray(s.applications) && s.applications.every(a => typeof a.id === "string" && typeof a.company === "string" && typeof a.role === "string" && stages.includes(a.stage) && Array.isArray(a.rounds)) && Array.isArray(s.companies) && Array.isArray(s.boards) && !!s.settings && Number.isInteger(s.settings.followUpDays) && s.settings.followUpDays > 0;
}
