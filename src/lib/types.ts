import type { CategoryId } from "./constants";

export type PostKind = "need" | "offer";
export type Availability = "now" | "30min";
export type ConnectionStatus = "pending" | "accepted" | "declined";

export type Profile = { id: string; display_name: string };

export type Post = {
  id: string;
  owner_id: string;
  kind: PostKind;
  category: CategoryId;
  title: string;
  description: string;
  availability: Availability;
  meetup_hint: string | null;
  status: "open" | "closed";
  created_at: string;
  expires_at: string;
  owner: { display_name: string } | null;
};

export type Connection = {
  id: string;
  post_id: string;
  initiator_id: string;
  post_owner_id: string;
  status: ConnectionStatus;
  created_at: string;
  updated_at: string;
  post: Omit<Post, "owner"> | null;
  initiator: { display_name: string } | null;
  owner: { display_name: string } | null;
};

export type PostDraft = Pick<Post, "kind" | "category" | "title" | "description" | "availability"> & {
  meetup_hint: string;
};
