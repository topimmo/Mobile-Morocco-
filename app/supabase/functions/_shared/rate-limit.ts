type RateLimitRpcResult = {
  data: boolean | null;
  error: { message: string } | null;
};

type RateLimitRpcClient = {
  rpc: (
    functionName: string,
    args: {
      p_scope: string;
      p_target_id: string;
      p_max_events: number;
      p_window_seconds: number;
    },
  ) => PromiseLike<RateLimitRpcResult>;
};

export type EdgeRateLimitOptions = {
  scope: string;
  targetId: string;
  maxRequests: number;
  windowSeconds: number;
};

export type EdgeRateLimitDecision = {
  allowed: boolean;
  retryAfterSeconds: number;
};

/**
 * Uses the existing private salted-IP bucket through a service-role-only RPC.
 * The Cloudflare-verified client IP is forwarded to PostgREST in an internal
 * x-mm-client-ip header; caller-supplied forwarded-for values are ignored.
 */
export async function enforceEdgeRateLimit(
  admin: RateLimitRpcClient,
  request: Request,
  options: EdgeRateLimitOptions,
): Promise<EdgeRateLimitDecision> {
  const clientIp = request.headers.get("cf-connecting-ip")?.trim();
  if (!clientIp || clientIp.length > 64 || !/^[0-9a-fA-F:.]+$/.test(clientIp)) {
    throw new Error("trusted_client_ip_unavailable");
  }

  const { data, error } = await admin.rpc("consume_edge_function_rate_limit", {
    p_scope: options.scope,
    p_target_id: options.targetId,
    p_max_events: options.maxRequests,
    p_window_seconds: options.windowSeconds,
  });

  if (error || typeof data !== "boolean") {
    throw new Error("edge_rate_limit_check_failed");
  }

  return {
    allowed: data,
    retryAfterSeconds: options.windowSeconds,
  };
}
