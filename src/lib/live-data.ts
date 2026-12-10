"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { POST_COLUMNS } from "./constants";
import type { Connection, Post } from "./types";

export type LiveStatus = "connecting" | "live" | "offline";

type ConnectionRow = Pick<Connection, "id" | "post_id" | "initiator_id" | "post_owner_id" | "status">;

export type LiveHandlers = {
  onConnectionInsert?: (row: ConnectionRow) => void;
  onConnectionUpdate?: (row: ConnectionRow) => void;
};

const POST_SELECT = `${POST_COLUMNS}, owner:profiles!posts_owner_id_fkey(display_name)`;
const CONNECTION_SELECT = `id, post_id, initiator_id, post_owner_id, status, created_at, updated_at,
  post:posts(${POST_COLUMNS}),
  initiator:profiles!connections_initiator_id_fkey(display_name),
  owner:profiles!connections_post_owner_id_fkey(display_name)`;

type Resource<T> = { data: T; loading: boolean; error: string | null };

export function useLiveData(enabled: boolean, handlers: LiveHandlers) {
  const [posts, setPosts] = useState<Resource<Post[]>>({ data: [], loading: true, error: null });
  const [connections, setConnections] = useState<Resource<Connection[]>>({ data: [], loading: true, error: null });
  const [live, setLive] = useState<LiveStatus>("connecting");
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  const fetchPosts = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("posts")
      .select(POST_SELECT)
      .eq("status", "open")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(300);
    setPosts((prev) =>
      error
        ? { ...prev, loading: false, error: error.message }
        : { data: data as unknown as Post[], loading: false, error: null },
    );
  }, []);

  const fetchConnections = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("connections")
      .select(CONNECTION_SELECT)
      .order("created_at", { ascending: false });
    setConnections((prev) =>
      error
        ? { ...prev, loading: false, error: error.message }
        : { data: data as unknown as Connection[], loading: false, error: null },
    );
  }, []);

  // Coalesce bursts of Realtime events into one refetch per resource.
  const timers = useRef<{ posts?: ReturnType<typeof setTimeout>; connections?: ReturnType<typeof setTimeout> }>({});
  const schedule = useCallback(
    (key: "posts" | "connections") => {
      clearTimeout(timers.current[key]);
      timers.current[key] = setTimeout(key === "posts" ? fetchPosts : fetchConnections, 120);
    },
    [fetchPosts, fetchConnections],
  );

  useEffect(() => {
    if (!enabled || !supabase) return;
    const client = supabase;
    const pending = timers.current;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- setState runs after await
    fetchPosts();
    fetchConnections();
    const channel = client
      .channel("skill-relay-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => {
        schedule("posts");
        schedule("connections");
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "connections" }, (payload) => {
        schedule("connections");
        handlersRef.current.onConnectionInsert?.(payload.new as ConnectionRow);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "connections" }, (payload) => {
        schedule("connections");
        handlersRef.current.onConnectionUpdate?.(payload.new as ConnectionRow);
      })
      .subscribe((status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setLive("live");
          // Catch up on anything missed while (re)connecting.
          fetchPosts();
          fetchConnections();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setLive("offline");
        }
      });

    return () => {
      active = false;
      clearTimeout(pending.posts);
      clearTimeout(pending.connections);
      client.removeChannel(channel);
    };
  }, [enabled, schedule, fetchPosts, fetchConnections]);

  return { posts, connections, live, fetchPosts, fetchConnections };
}
