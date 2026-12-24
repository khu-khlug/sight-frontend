import { lazy, Suspense } from "react";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router-dom";

import MainPage from "./pages/main";
import InfraBluePage from "./pages/manage/infraBlue";
import ManageMemberPage from "./pages/manage/member";
import DiscordRolePage from "./pages/manage/discord-role";
import IntegrateDiscordPage from "./pages/member/integrate-discord";
import IntegrateGithubPage from "./pages/member/integrate-github";
import FinancePage from "./pages/finance";
import GroupMatchingPage from "./pages/member/group-matching";
import GroupMatchingManagementPage from "./pages/manage/group-matching";
import GroupMatchingAnswersPage from "./pages/manage/group-matching-answers";
import GroupMatchingNewPage from "./pages/manage/group-matching-new";
import LoginPage from "./pages/login";
import StuauthErrorGuidePage from "./pages/stuauth-error-guide";
import BookListPage from "./pages/book";
import BookMyPage from "./pages/member/book/my";
import BookDetailPage from "./pages/book/detail";
import BookManagePage from "./pages/manage/book";
import SchedulePage from "./pages/member/schedule";
import SmsManagePage from "./pages/manage/sms";
import SupportRequestListPage from "./pages/support";
import SupportRequestNewPage from "./pages/support/new";
import SupportRequestDetailPage from "./pages/support/detail";
import AttendancePage from "./pages/member/attendance";
import AttendanceResultPage from "./pages/member/attendance/result";
import DoorLockPage from "./pages/door-lock";
import GroupDetailPage from "./pages/member/group/detail";
// QR/바코드 라이브러리가 용량이 커거 지연 로딩 적용
import RequireLogin from "./components/RequireLogin";
const BookScanPage = lazy(() => import("./pages/member/book/scan"));
const ManageAttendancePage = lazy(() => import("./pages/manage/attendance"));
const TiptapPlaygroundPage = lazy(() => import("./pages/playground/tiptap"));

function App() {
  const router = createBrowserRouter(
    createRoutesFromElements(
      <Route path="/">
        <Route index element={<MainPage />} />
        <Route element={<RequireLogin />}>
          <Route
            path="/member/integrate-discord"
            element={<IntegrateDiscordPage />}
          />
          <Route path="/member/integrate-github" element={<IntegrateGithubPage />} />
          <Route path="/dev/group/:groupId" element={<GroupDetailPage />} />
        </Route>
        <Route path="/group-matching" element={<GroupMatchingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/stuauth-error-guide" element={<StuauthErrorGuidePage />} />
        <Route path="/support" element={<SupportRequestListPage />} />
        <Route path="/support/new" element={<SupportRequestNewPage />} />
        <Route path="/support/:supportRequestId" element={<SupportRequestDetailPage />} />
        <Route
          path="/playground/tiptap"
          element={
            <Suspense fallback={null}>
              <TiptapPlaygroundPage />
            </Suspense>
          }
        />

        <Route path="/manage/infra-blue" element={<InfraBluePage />} />
        <Route path="/manage/member" element={<ManageMemberPage />} />
        <Route path="/manage/discord-role" element={<DiscordRolePage />} />
        <Route
          path="/manage/group-matching"
          element={<GroupMatchingManagementPage />}
        />
        <Route
          path="/manage/group-matching-answers"
          element={<GroupMatchingAnswersPage />}
        />
        <Route
          path="/manage/group-matching/new"
          element={<GroupMatchingNewPage />}
        />
        <Route path="/manage/book" element={<BookManagePage />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route
          path="/manage/attendance"
          element={
            <Suspense fallback={null}>
              <ManageAttendancePage />
            </Suspense>
          }
        />
        <Route element={<RequireLogin />}>
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/attendance/:scheduleId" element={<AttendanceResultPage />} />
        </Route>
        <Route path="/manage/sms" element={<SmsManagePage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route path="/book" element={<BookListPage />} />
        <Route path="/book/my" element={<BookMyPage />} />
        <Route path="/book/:bookId" element={<BookDetailPage />} />
        <Route
          path="/book/scan"
          element={
            <Suspense fallback={null}>
              <BookScanPage />
            </Suspense>
          }
        />
        <Route path="/door-lock" element={<DoorLockPage />} />
      </Route>,
    ),
    {
      future: {
        v7_fetcherPersist: true,
        v7_normalizeFormMethod: true,
        v7_partialHydration: true,
        v7_relativeSplatPath: true,
        v7_skipActionErrorRevalidation: true,
      },
    },
  );

  return (
    <RouterProvider future={{ v7_startTransition: true }} router={router} />
  );
}

export default App;
