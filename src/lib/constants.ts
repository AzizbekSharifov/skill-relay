export const CATEGORIES = [
  { id: "supabase", label: "Supabase & Backend" },
  { id: "database", label: "Database & SQL" },
  { id: "frontend", label: "Frontend & UI" },
  { id: "ai", label: "AI & Machine Learning" },
  { id: "devops", label: "DevOps & Cloud" },
  { id: "data", label: "Data Engineering" },
  { id: "product", label: "Product & Design" },
  { id: "other", label: "Other" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? "Other";

export const KIND_LABEL = { need: "Need help", offer: "Can help" } as const;
export const AVAILABILITY_LABEL = { now: "Available now", "30min": "Within 30 min" } as const;

export const LIMITS = { name: 32, title: 80, description: 500, hint: 80 } as const;

export const POST_COLUMNS =
  "id, owner_id, kind, category, title, description, availability, meetup_hint, status, created_at, expires_at";
