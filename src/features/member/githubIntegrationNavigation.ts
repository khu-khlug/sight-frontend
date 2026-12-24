const GITHUB_RETURN_KEY = "github-integration-return";

type GithubConnectionIntent = {
  userId: number;
  returnPath: string;
  enablePersonalUsage: boolean;
};

export function rememberGithubConnection(intent: GithubConnectionIntent) {
  sessionStorage.setItem(GITHUB_RETURN_KEY, JSON.stringify(intent));
}

export function takeGithubConnectionIntent(userId: number): GithubConnectionIntent | null {
  const stored = sessionStorage.getItem(GITHUB_RETURN_KEY);
  sessionStorage.removeItem(GITHUB_RETURN_KEY);
  if (!stored) return null;
  try {
    const intent: Partial<GithubConnectionIntent> | null = JSON.parse(stored);
    if (intent?.userId !== userId || typeof intent.returnPath !== "string" || typeof intent.enablePersonalUsage !== "boolean") return null;
    const path = new URL(intent.returnPath, window.location.origin);
    if (path.origin !== window.location.origin || !/^\/dev\/group\/[^/]+\/?$/.test(path.pathname)) return null;
    return { userId, returnPath: path.pathname + path.search + path.hash, enablePersonalUsage: intent.enablePersonalUsage };
  } catch {
    return null;
  }
}
