interface Env {
  GITHUB_APP_ID: string;
  GITHUB_APP_INSTALLATION_ID: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_OWNER: string;
  GITHUB_REPO: string;
  GITHUB_WORKFLOW_ID: string;
  GITHUB_WORKFLOW_REF: string;
}

const GITHUB_API = "https://api.github.com";
const GITHUB_API_VERSION = "2022-11-28";

export default {
  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(triggerUptimeWorkflow(env));
  },
};

async function triggerUptimeWorkflow(env: Env): Promise<void> {
  const token = await createInstallationToken(env);
  const endpoint = new URL(
    `/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}` +
      `/actions/workflows/${encodeURIComponent(env.GITHUB_WORKFLOW_ID)}/dispatches`,
    GITHUB_API,
  );

  const response = await fetch(endpoint, {
    method: "POST",
    headers: githubHeaders(token),
    body: JSON.stringify({ ref: env.GITHUB_WORKFLOW_REF }),
  });

  if (!response.ok) {
    throw new Error(
      `GitHub workflow dispatch failed with HTTP ${response.status}`,
    );
  }

  console.log(
    `Dispatched ${env.GITHUB_OWNER}/${env.GITHUB_REPO} workflow ${env.GITHUB_WORKFLOW_ID} on ${env.GITHUB_WORKFLOW_REF}`,
  );
}

async function createInstallationToken(env: Env): Promise<string> {
  const jwt = await createAppJwt(env.GITHUB_APP_ID, env.GITHUB_APP_PRIVATE_KEY);
  const endpoint = new URL(
    `/app/installations/${encodeURIComponent(env.GITHUB_APP_INSTALLATION_ID)}/access_tokens`,
    GITHUB_API,
  );
  const response = await fetch(endpoint, {
    method: "POST",
    headers: githubHeaders(jwt),
    body: JSON.stringify({
      repositories: [env.GITHUB_REPO],
      permissions: { actions: "write" },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `GitHub App installation token request failed with HTTP ${response.status}`,
    );
  }

  const result = (await response.json()) as { token?: unknown };
  if (typeof result.token !== "string" || result.token.length === 0) {
    throw new Error("GitHub did not return an installation token");
  }

  return result.token;
}

async function createAppJwt(
  appId: string,
  privateKeyPem: string,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({ iss: appId, iat: now - 60, exp: now + 9 * 60 }),
  );
  const unsignedToken = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(privateKeyPem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsignedToken),
  );

  return `${unsignedToken}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const encoded = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");
  const binary = atob(encoded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return bytes.buffer;
}

function base64UrlEncode(value: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(value));
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function githubHeaders(token: string): HeadersInit {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "ansible-community-status-page-trigger",
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
  };
}
