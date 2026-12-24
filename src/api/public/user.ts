import { isAxiosError } from "axios";
import apiV2Client from "../client/v2";

type GetCurrentUserResponseDto = {
  id: number;
  name: string;
  manager: boolean;
  status: string;
  studentStatus: string;
  createdAt: string;
  updatedAt: string;
};

type GetDiscordIntegrationResponseDto = {
  id: string;
  discordUserId: string;
  createdAt: string;
};

type IssueDiscordIntegrationUrlResponseDto = {
  url: string;
};

const getCurrentUser = async (): Promise<GetCurrentUserResponseDto> => {
  const response =
    await apiV2Client.get<GetCurrentUserResponseDto>("/users/@me");
  return response.data;
};

const getDiscordIntegration =
  async (): Promise<GetDiscordIntegrationResponseDto | null> => {
    try {
      const response = await apiV2Client.get<GetDiscordIntegrationResponseDto>(
        "/users/@me/discord-integration",
      );
      return response.data;
    } catch (e) {
      if (isAxiosError(e) && e.response?.status === 404) {
        return null;
      } else {
        throw e;
      }
    }
  };

const issueAndRedirectToDiscordOAuth2Url = async (): Promise<void> => {
  const response = await apiV2Client.post<IssueDiscordIntegrationUrlResponseDto>(
    "/users/@me/discord-integration/issue-url",
  );
  window.location.href = response.data.url;
};

const disconnectDiscordIntegration = async (): Promise<void> => {
  await apiV2Client.delete("/users/@me/discord-integration");
};

const checkFirstTodayLogin = async (): Promise<void> => {
  await apiV2Client.post("/users/@me/check-first-today-login");
};

// 그룹 아이디를 받지 않는 회원 전역 설정이다.
export type UpdateUserPreferenceRequestDto = {
  usePersonalGithubUsage: boolean;
};

export type GetUserPreferenceResponseDto = UpdateUserPreferenceRequestDto & {
  githubConnected: boolean;
};

const createGithubAuthorizationUrl = async (): Promise<string> => {
  const response = await apiV2Client.post<{ url: string }>("/users/@me/github-integration/issue-url");
  return response.data.url;
};

const disconnectGithubIntegration = async (): Promise<"pending" | "complete"> => {
  const response = await apiV2Client.delete("/users/@me/github-integration");
  return response.status === 202 ? "pending" : "complete";
};

const updatePreference = async (input: UpdateUserPreferenceRequestDto): Promise<void> => {
  await apiV2Client.patch("/users/@me/preference", input);
};

export type UserPublicApiDto = {
  GetDiscordIntegrationResponseDto: GetDiscordIntegrationResponseDto;
};

export const UserPublicApi = {
  getCurrentUser,
  getDiscordIntegration,
  issueAndRedirectToDiscordOAuth2Url,
  disconnectDiscordIntegration,
  checkFirstTodayLogin,
  updatePreference,
  createGithubAuthorizationUrl,
  disconnectGithubIntegration,
  getPreference: async (): Promise<GetUserPreferenceResponseDto> => (await apiV2Client.get<GetUserPreferenceResponseDto>("/users/@me/preference")).data,
};
