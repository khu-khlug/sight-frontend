import { useEffect, useRef, useState } from "react";
import { Box, Heading, Stack, Text } from "@chakra-ui/react";
import { Link, useSearchParams } from "react-router-dom";
import { UserPublicApi } from "../../../api/public/user";
import Button from "../../../components/Button";
import Container from "../../../components/Container";
import { takeGithubConnectionIntent } from "../../../features/member/githubIntegrationNavigation";
import { useCurrentUser } from "../../../hooks/user/useCurrentUser";
import SimpleLogoLayout from "../../../layouts/SimpleLogoLayout";
import { extractErrorMessage } from "../../../util/extractErrorMessage";

export default function IntegrateGithubPage() {
  const [params] = useSearchParams();
  const result = params.get("result");
  const { data: currentUser } = useCurrentUser();
  const handled = useRef(false);
  const [returnPath, setReturnPath] = useState("/");
  const [message, setMessage] = useState("GitHub 계정 연동 결과를 확인하고 있습니다.");

  useEffect(() => {
    if (!currentUser || handled.current) return;
    handled.current = true;
    const intent = takeGithubConnectionIntent(currentUser.id);
    if (intent) setReturnPath(intent.returnPath);

    if (result !== "connected") {
      setMessage(result === "cancelled" ? "GitHub 계정 연동을 취소했습니다." : "GitHub 계정을 연동하지 못했습니다.");
      return;
    }

    void (async () => {
      try {
        const preference = await UserPublicApi.getPreference();
        if (!preference.githubConnected) {
          setMessage("GitHub 계정 연동을 확인하지 못했습니다. 개인 설정에서 다시 시도해 주세요.");
          return;
        }
        if (intent?.enablePersonalUsage && !preference.usePersonalGithubUsage) {
          await UserPublicApi.updatePreference({ usePersonalGithubUsage: true });
          setMessage("GitHub 계정을 연동하고 개인 사용량을 켰습니다.");
        } else {
          setMessage("GitHub 계정을 연동했습니다.");
        }
      } catch (error) {
        setMessage(error instanceof Error ? extractErrorMessage(error) : "GitHub 개인 사용량 설정을 확인할 수 없습니다.");
      }
    })();
  }, [currentUser, result]);

  return (
    <SimpleLogoLayout>
      <Box as="main" maxW="480px" mx="auto" px="4" pb="8">
        <Container>
          <Stack gap="4" align="center" textAlign="center">
            <Heading as="h1" size="xl">GitHub 계정 연동</Heading>
            <Text role="status">{message}</Text>
            <Button asChild>
              <Link to={returnPath}>
                {returnPath === "/" ? "홈으로 돌아가기" : "그룹으로 돌아가기"}
              </Link>
            </Button>
          </Stack>
        </Container>
      </Box>
    </SimpleLogoLayout>
  );
}
