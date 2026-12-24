import { GroupSettingsApi } from "../../../../../api/public/group/GroupSettingsApi";
import { UserPublicApi, type GetUserPreferenceResponseDto } from "../../../../../api/public/user";
import { useGroupAction } from "../../../../../hooks/group/useGroupAction";
import { useUnsavedChangesBeforeUnload } from "../../../../../hooks/browser/useUnsavedChangesBeforeUnload";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "../../../../../hooks/user/useCurrentUser";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { BookOpen, Circle, CircleHelp, LogOut, RefreshCw, Settings2, ShieldAlert, SquarePen, Undo2, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import AppTooltip from "../../../../../components/AppTooltip";
import { GroupCategory, GroupStatus } from "../../../../../constant";
import { extractErrorMessage } from "../../../../../util/extractErrorMessage";
import { rememberGithubConnection } from "../../../githubIntegrationNavigation";
import { GroupInfo } from "../GroupInfo/types";
import { groupPagePreferences } from "../../groupPagePreferences";
import { useGroupPagePreferences } from "../../useGroupPagePreferences";
import GroupInfoEditor, { type EditableGroupInfo } from "./GroupInfoEditor";
import styles from "./style.module.css";

export type SettingsEntryRequest = { id: number; target: "info" | "status" };

type Props = {
  onStartTutorial: () => void;
  entryRequest?: SettingsEntryRequest | null;
  info: GroupInfo;
  isManager: boolean;
  isLeader: boolean;
  isEditing: boolean;
  titleDraft: string;
  onStartEdit: () => void;
  onCloseEdit: () => void;
  onSave: (changes: EditableGroupInfo) => void;
  // Dashboard가 들고 있는 "탭 전환 confirm 포인터"에 GroupInfoEditor(그룹 정보 변경 패널)가
  // 확인 함수를 등록할 수 있게 그대로 통과시켜준다 — 이 컴포넌트 자신은 그 안의 draft를 몰라도 된다.
  onUnsavedGroupInfoGuardChange: (confirmLeave: (() => boolean) | null) => void;
};

type ToggleSide = { icon: LucideIcon; tooltip: string; onSelect: () => void };

// 개인설정 펼침 안의 "라벨 + 좌우 슬라이드 토글" 한 줄 — GroupInfoEditor의 "참여 신청"과 같은
// .toggle 마크업을 재사용한다. 버튼 안에는 크기가 고정된 아이콘 하나만 두고 설명은 툴팁에 둬서
// 좌우 폭이 항상 같다. 토글을 누르면 호출부가 바로 저장하고, action에는 되돌리기 같은 보조
// 버튼을 넣는다.
function SettingToggleRow({ label, description, isRightSelected, left, right, disabled = false, action }: { label: string; description: string; isRightSelected: boolean; left: ToggleSide; right: ToggleSide; disabled?: boolean; action?: ReactNode }) {
  const [showDescription, setShowDescription] = useState(false);
  return (
    <AppTooltip content={description} placement="right" open={showDescription}>
      <div className={styles.settingRow}>
        <span
          className={styles.settingLabel}
          tabIndex={0}
          onPointerEnter={() => setShowDescription(true)}
          onPointerLeave={() => setShowDescription(false)}
          onFocus={() => setShowDescription(true)}
          onBlur={() => setShowDescription(false)}
        >
          {label} <CircleHelp className={styles.settingHelpIcon} size={14} aria-hidden="true" />
        </span>
        <div className={styles.settingControls}>
          <div className={`${styles.toggle} ${styles.settingToggle}`} role="group" aria-label={label} data-right-selected={isRightSelected}>
            <AppTooltip content={left.tooltip} placement="top">
              <button type="button" className={!isRightSelected ? styles.selected : undefined} aria-pressed={!isRightSelected} disabled={disabled} onClick={left.onSelect}>
                <left.icon size={16} />
              </button>
            </AppTooltip>
            <AppTooltip content={right.tooltip} placement="top">
              <button type="button" className={isRightSelected ? styles.selected : undefined} aria-pressed={isRightSelected} disabled={disabled} onClick={right.onSelect}>
                <right.icon size={16} />
              </button>
            </AppTooltip>
          </div>
          {action}
        </div>
      </div>
    </AppTooltip>
  );
}

// 사용/사용 안 함 같은 이항 설정 공통 아이콘 — O(사용)가 오른쪽에 오도록 통일한다.
function booleanToggleSides(onChange: (value: boolean) => void, onTooltip = "사용", offTooltip = "사용 안 함"): { left: ToggleSide; right: ToggleSide } {
  return {
    left: { icon: X, tooltip: offTooltip, onSelect: () => onChange(false) },
    right: { icon: Circle, tooltip: onTooltip, onSelect: () => onChange(true) },
  };
}

export default function GroupSettings({ onStartTutorial, entryRequest, info, isManager, isLeader, isEditing, titleDraft, onStartEdit, onCloseEdit, onSave, onUnsavedGroupInfoGuardChange }: Props) {
  const preferences = useGroupPagePreferences();
  const action = useGroupAction(info.id);
  const [showStatus, setShowStatus] = useState(false);
  const [showPersonalSettings, setShowPersonalSettings] = useState(false);
  const { data: currentUser } = useCurrentUser();
  const queryClient = useQueryClient();
  const preferenceKey = ["user-preference", currentUser?.id];
  const preferenceQuery = useQuery({ queryKey: preferenceKey, queryFn: UserPublicApi.getPreference, enabled: !!currentUser && showPersonalSettings });
  const personalSettingsReady = !!currentUser && preferenceQuery.isSuccess;
  const [showGithubPrompt, setShowGithubPrompt] = useState(false);
  const [githubRevocationPending, setGithubRevocationPending] = useState(false);
  const githubRevocationKey = currentUser ? `github-revocation-pending:${currentUser.id}` : null;
  useEffect(() => {
    setGithubRevocationPending(!!githubRevocationKey && sessionStorage.getItem(githubRevocationKey) === "true");
  }, [githubRevocationKey]);
  const [showManagerSettings, setShowManagerSettings] = useState(false);

  // 듀얼 윈도우는 누르는 즉시 로컬에 저장한다. 직전 값은 탭을 닫으면 사라지는 sessionStorage에
  // 회원별로 보관하고, 되돌리기는 한 번만 할 수 있다.
  const dualWindowUndoKey = currentUser ? `group-dual-window-undo:${currentUser.id}` : null;
  const [dualWindowUndoValue, setDualWindowUndoValue] = useState<boolean | null>(null);
  useEffect(() => {
    const stored = dualWindowUndoKey ? sessionStorage.getItem(dualWindowUndoKey) : null;
    setDualWindowUndoValue(stored === null ? null : stored === "true");
  }, [dualWindowUndoKey]);

  const selectDualWindow = (value: boolean) => {
    const current = preferences.dualWindowEnabled;
    if (value === current) return;
    if (dualWindowUndoKey) {
      sessionStorage.setItem(dualWindowUndoKey, String(current));
      setDualWindowUndoValue(current);
    }
    groupPagePreferences.update({ dualWindowEnabled: value });
  };

  const undoDualWindow = () => {
    if (dualWindowUndoValue === null) return;
    groupPagePreferences.update({ dualWindowEnabled: dualWindowUndoValue });
    if (dualWindowUndoKey) sessionStorage.removeItem(dualWindowUndoKey);
    setDualWindowUndoValue(null);
  };

  const preferenceMutation = useMutation({
    mutationFn: (usePersonalGithub: boolean) => UserPublicApi.updatePreference({
      usePersonalGithubUsage: usePersonalGithub,
    }),
    onSuccess: (_data, usePersonalGithub) => {
      queryClient.setQueryData<GetUserPreferenceResponseDto>(preferenceKey, (current) => current && {
        ...current,
        usePersonalGithubUsage: usePersonalGithub,
      });
      queryClient.removeQueries({
        predicate: (query) => ["repo-branches", "repo-commits", "repo-tree"].includes(String(query.queryKey[0])),
      });
      toast.success(usePersonalGithub ? "개인 사용량을 켰습니다." : "개인 사용량을 껐습니다. 7일 동안 다시 켤 수 없습니다.");
    },
    // 토글은 서버 값을 그대로 보여주므로, 실패하면 요청 전 값으로 돌아간다.
    onError: (error: Error) => {
      toast.error(extractErrorMessage(error));
      void preferenceQuery.refetch().then(({ data }) => {
        if (isAxiosError(error) && error.response?.status === 409 && data && !data.githubConnected) setShowGithubPrompt(true);
      });
    },
  });

  const githubConnection = useMutation({
    mutationFn: async (enablePersonalUsage: boolean) => {
      if (!currentUser) return;
      const url = await UserPublicApi.createGithubAuthorizationUrl();
      rememberGithubConnection({
        userId: currentUser.id,
        returnPath: window.location.pathname + window.location.search + window.location.hash,
        enablePersonalUsage,
      });
      window.location.assign(url);
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  const githubDisconnection = useMutation({
    mutationFn: UserPublicApi.disconnectGithubIntegration,
    onSuccess: (result) => {
      setGithubRevocationPending(result === "pending");
      if (githubRevocationKey) {
        if (result === "pending") sessionStorage.setItem(githubRevocationKey, "true");
        else sessionStorage.removeItem(githubRevocationKey);
      }
      queryClient.setQueryData<GetUserPreferenceResponseDto>(preferenceKey, { usePersonalGithubUsage: false, githubConnected: false });
      queryClient.removeQueries({
        predicate: (query) => ["repo-branches", "repo-commits", "repo-tree"].includes(String(query.queryKey[0])),
      });
      if (result === "complete") toast.success("GitHub 계정 연동을 해제했습니다.");
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
      if (isAxiosError(error) && error.response?.data?.data?.code === "GITHUB_MANUAL_REVOCATION_REQUIRED") {
        setGithubRevocationPending(false);
        if (githubRevocationKey) sessionStorage.removeItem(githubRevocationKey);
      }
      void preferenceQuery.refetch();
    },
  });

  // 요청 중에는 요청한 값을, 그 외에는 서버 값을 보여준다.
  const usePersonalGithub = preferenceMutation.isPending
    ? preferenceMutation.variables
    : !!preferenceQuery.data?.usePersonalGithubUsage;

  // 켜기는 바로 저장한다. 끄면 7일 동안 다시 켤 수 없으므로 확인을 받은 뒤 저장한다.
  const selectPersonalGithub = (value: boolean) => {
    if (preferenceMutation.isPending || !personalSettingsReady) return;
    if (value === usePersonalGithub) {
      setShowGithubPrompt(false);
      return;
    }
    if (value && !preferenceQuery.data?.githubConnected) {
      setShowGithubPrompt(true);
      return;
    }
    if (!value && !window.confirm("개인 사용량을 끄면 7일 동안 다시 켤 수 없습니다. 끄시겠습니까?")) return;
    setShowGithubPrompt(false);
    preferenceMutation.mutate(value);
  };

  useUnsavedChangesBeforeUnload(preferenceMutation.isPending);

  const handleTogglePersonalSettings = () => {
    setShowGithubPrompt(false);
    setShowPersonalSettings((value) => !value);
  };

  // 그룹 수정은 그룹장이 기본이지만, 운영 카테고리 그룹은 운영진도 할 수 있다
  // (GROUP_BUSINESS_RULES.md §4-2: "그룹장 (운영 카테고리 그룹은 운영진도 가능)").
  const canEditGroupInfo = isLeader || (isManager && info.category === GroupCategory.MANAGE);

  const openEditor = () => {
    if (!canEditGroupInfo) {
      window.alert("그룹장만 그룹 정보를 변경할 수 있습니다.");
      return;
    }
    if (info.status !== GroupStatus.PROGRESS) {
      window.alert("중단되거나 종료된 그룹의 정보는 변경할 수 없습니다.");
      return;
    }
    setShowPersonalSettings(false);
    setShowGithubPrompt(false);
    onStartEdit();
  };

  const toggleStatusActions = () => {
    if (!isLeader && !isManager) {
      window.alert("그룹장 또는 운영진만 그룹 상태를 변경할 수 있습니다.");
      return;
    }
    setShowStatus((value) => !value);
  };

  // 배지 진입도 기존 메뉴와 같은 권한·그룹 상태 검사를 거친다.
  const entryActionsRef = useRef({ openEditor, openStatus: () => undefined as void });
  entryActionsRef.current = {
    openEditor,
    openStatus: () => {
      if (!isLeader && !isManager) {
        window.alert("그룹장 또는 운영진만 그룹 상태를 변경할 수 있습니다.");
        return;
      }
      setShowStatus(true);
    },
  };
  const handledEntryRef = useRef<number | null>(null);
  useEffect(() => {
    if (!entryRequest || handledEntryRef.current === entryRequest.id) return;
    handledEntryRef.current = entryRequest.id;
    if (entryRequest.target === "info") entryActionsRef.current.openEditor();
    else entryActionsRef.current.openStatus();
  }, [entryRequest]);

  // 종료는 진행 중인 그룹만 할 수 있다. 중단 그룹은 먼저 재진행해야 한다.
  const canEndGroup = info.status === GroupStatus.PROGRESS;
  const canProgressGroup = info.status === GroupStatus.STOP || info.status === GroupStatus.SUCCESS || info.status === GroupStatus.FAIL;
  const closeStatusPanels = () => { setShowStatus(false); setShowManagerSettings(false); };

  const endGroup = (status: typeof GroupStatus.SUCCESS | typeof GroupStatus.FAIL) => {
    if (!isLeader && !isManager) {
      window.alert("그룹장 또는 운영진만 그룹 상태를 변경할 수 있습니다.");
      return;
    }
    if (action.isPending || !canEndGroup) return;
    const result = status === GroupStatus.SUCCESS ? "성공" : "실패";
    if (!window.confirm(`"${info.title}" 그룹의 활동을 ${result}으로 종료하시겠습니까?`)) return;
    action.mutate(() => GroupSettingsApi.endGroup(info.id, { status }), {
      onSuccess: closeStatusPanels,
    });
  };

  const progressGroup = () => {
    if (!isLeader && !isManager) {
      window.alert("그룹장 또는 운영진만 그룹 상태를 변경할 수 있습니다.");
      return;
    }
    if (action.isPending || !canProgressGroup) return;
    const recoveredPoints = info.status === GroupStatus.SUCCESS ? 90 : info.status === GroupStatus.FAIL ? 70 : 0;
    const pointNotice = recoveredPoints ? `\n현재 멤버 전체에게서 종료 시 지급한 경험치 ${recoveredPoints}점을 회수합니다.` : "";
    if (!window.confirm(`"${info.title}" 그룹을 진행중으로 변경하시겠습니까?${pointNotice}`)) return;
    action.mutate(() => GroupSettingsApi.progressGroup(info.id), { onSuccess: closeStatusPanels });
  };

  const stopGroup = () => {
    if (!isManager) {
      window.alert("운영진만 그룹을 중단할 수 있습니다.");
      return;
    }
    if (action.isPending || info.status !== GroupStatus.PROGRESS) return;
    if (!window.confirm(`"${info.title}" 그룹의 활동을 중단하시겠습니까?`)) return;
    action.mutate(() => GroupSettingsApi.stopGroup(info.id), { onSuccess: closeStatusPanels });
  };

  const renderStatusActions = (isOpen: boolean, managerActions = false) => (
    <>
      {canEndGroup && <>
        <button type="button" className={`${styles.statusAction} ${styles.successAction}`} disabled={!isOpen || action.isPending} onClick={() => endGroup(GroupStatus.SUCCESS)}>성공으로 활동 종료</button>
        <button type="button" className={`${styles.statusAction} ${styles.failAction}`} disabled={!isOpen || action.isPending} onClick={() => endGroup(GroupStatus.FAIL)}>실패로 활동 종료</button>
      </>}
      {canProgressGroup && <button type="button" className={`${styles.statusAction} ${styles.progressAction}`} disabled={!isOpen || action.isPending} onClick={progressGroup}>진행중으로 변경</button>}
      {managerActions && info.status === GroupStatus.PROGRESS && <button type="button" className={`${styles.statusAction} ${styles.failAction}`} disabled={!isOpen || action.isPending} onClick={stopGroup}>그룹 중단</button>}
    </>
  );

  const canLeaveGroup = info.isMember
    && info.status !== GroupStatus.SUCCESS && info.status !== GroupStatus.FAIL;
  const leaveGroup = () => {
    if (action.isPending || !canLeaveGroup) return;
    if (isLeader && info.category !== GroupCategory.MANAGE) {
      window.alert("다른 멤버에게 그룹장을 위임한 뒤 나갈 수 있습니다.");
      return;
    }
    if (!window.confirm(`"${info.title}" 그룹에서 나가시겠습니까?`)) return;
    action.mutate(() => GroupSettingsApi.leaveGroup(info.id));
  };

  return (
    <div className={styles.container}>
      <div className={`${styles.menu} ${!isEditing ? styles.activePane : ""}`} aria-hidden={isEditing}>
        <button type="button" className={styles.menuButton} onClick={openEditor}><SquarePen size={20} aria-hidden="true" />그룹 정보 변경</button>
        <button type="button" className={styles.menuButton} onClick={toggleStatusActions} aria-expanded={(isLeader || isManager) && showStatus}><RefreshCw size={20} aria-hidden="true" />그룹 상태 변경</button>
        {(isLeader || isManager) && <div className={styles.statusActions} data-open={showStatus} aria-hidden={!showStatus}>
          <div className={styles.statusActionContent}>
            {renderStatusActions(showStatus)}
          </div>
        </div>}
        <button type="button" className={styles.menuButton} onClick={handleTogglePersonalSettings} aria-expanded={showPersonalSettings}><Settings2 size={20} aria-hidden="true" />개인 설정</button>
        <div className={styles.statusActions} data-open={showPersonalSettings} aria-hidden={!showPersonalSettings}>
          <div className={styles.statusActionContent}>
            <p className={styles.statusHint}>변경한 설정은 바로 저장됩니다.</p>
            <SettingToggleRow
              label="듀얼 윈도우 기능 사용"
              description="두 개의 창을 나란히 사용할 수 있습니다. 끄면 한 개의 창만 사용합니다."
              isRightSelected={preferences.dualWindowEnabled}
              {...booleanToggleSides(selectDualWindow)}
              // 비활성 버튼은 포인터 이벤트를 받지 않아 툴팁 기준점을 span으로 둔다.
              action={
                <AppTooltip content={dualWindowUndoValue === null ? "되돌릴 변경이 없습니다." : "직전 설정으로 되돌리기"} placement="top">
                  <span className={styles.undoAnchor}>
                    <button type="button" className={styles.undoButton} aria-label="되돌리기" disabled={dualWindowUndoValue === null} onClick={undoDualWindow}>
                      <Undo2 size={16} aria-hidden="true" />
                    </button>
                  </span>
                </AppTooltip>
              }
            />
            {preferenceQuery.isPending && <p role="status">개인 설정을 불러오는 중입니다.</p>}
            {preferenceQuery.isError && <p role="alert">개인 설정을 불러오지 못했습니다. <button type="button" onClick={() => { void preferenceQuery.refetch(); }}>다시 시도</button></p>}
            <fieldset disabled={!personalSettingsReady || githubDisconnection.isPending || githubConnection.isPending} style={{ border: 0, margin: 0, padding: 0 }}>
            {/* 그룹 단위가 아니라 전역 설정 — 멤버 마이페이지가 아직 마이그레이션 전이라 임시로 여기 둔다. */}
            <SettingToggleRow
              label="깃허브 API 개인 사용량 사용"
              description={"GitHub 계정의 개인 API 한도를 사용합니다. 연결한 GitHub 계정이 접근할 수 있는 비공개 저장소도 조회할 수 있습니다. 단체(organization)의 비공개 저장소는 해당 단체가 OAuth 앱 접근을 승인해야 조회됩니다. 개인 조회 결과는 백엔드에 캐시되지 않습니다. 이 설정을 끄면 7일 동안 다시 켤 수 없습니다."}
              isRightSelected={usePersonalGithub}
              disabled={preferenceMutation.isPending}
              {...booleanToggleSides(selectPersonalGithub)}
            />
            <div className={styles.settingRow} role="group" aria-label="GitHub 계정 연동">
              <span className={styles.settingLabel}>GitHub 계정 연동</span>
              {preferenceQuery.data?.githubConnected ? (
                <button type="button" className={`${styles.settingAction} ${styles.cancelButton}`} onClick={() => {
                  if (window.confirm("GitHub 계정 연동을 해제하시겠습니까? 개인 사용량이 켜져 있으면 함께 꺼집니다.")) githubDisconnection.mutate();
                }}>연동 해제</button>
              ) : githubRevocationPending ? (
                <button type="button" className={`${styles.settingAction} ${styles.cancelButton}`} onClick={() => githubDisconnection.mutate()}>회수 상태 확인</button>
              ) : !showGithubPrompt && (
                <button type="button" className={`${styles.settingAction} ${styles.saveButton}`} onClick={() => githubConnection.mutate(false)}>연동하기</button>
              )}
            </div>
            {!preferenceQuery.data?.githubConnected && githubRevocationPending && (
              <p className={styles.statusHint} role="status">SIGHT 연동을 해제했습니다. GitHub 권한 회수가 진행 중입니다.</p>
            )}
            {showGithubPrompt && (
              <div role="group" aria-label="GitHub 계정 연결 안내">
                <p>개인 GitHub 사용량을 쓰려면 계정을 연결해야 합니다. 지금 연결할까요?</p>
                <button type="button" className={styles.saveButton} disabled={githubConnection.isPending} onClick={() => githubConnection.mutate(true)}>GitHub 연결하고 켜기</button>
                <button type="button" className={styles.cancelButton} disabled={githubConnection.isPending} onClick={() => setShowGithubPrompt(false)}>취소</button>
              </div>
            )}
            </fieldset>
          </div>
        </div>
        {isManager && <>
          <button type="button" className={styles.menuButton} onClick={() => setShowManagerSettings((value) => !value)} aria-expanded={showManagerSettings}><ShieldAlert size={20} aria-hidden="true" />운영진 전용</button>
          <div className={styles.statusActions} data-open={showManagerSettings} aria-hidden={!showManagerSettings}>
            <div className={styles.statusActionContent}>
              {renderStatusActions(showManagerSettings, true)}
            </div>
          </div>
        </>}
        <button type="button" className={styles.menuButton} onClick={onStartTutorial}><BookOpen size={20} aria-hidden="true" />사용법 튜토리얼</button>
        <button type="button" className={styles.menuButton} disabled={action.isPending || !canLeaveGroup} title={isLeader && info.category !== GroupCategory.MANAGE ? "다른 멤버에게 그룹장을 위임한 뒤 나갈 수 있습니다." : undefined} onClick={leaveGroup}><LogOut size={20} aria-hidden="true" />그룹 나가기</button>
      </div>
      <GroupInfoEditor
        info={info}
        isManager={isManager}
        isLeader={isLeader}
        isEditing={isEditing}
        titleDraft={titleDraft}
        onCloseEdit={onCloseEdit}
        onSave={onSave}
        onUnsavedGroupInfoGuardChange={onUnsavedGroupInfoGuardChange}
      />
    </div>
  );
}
