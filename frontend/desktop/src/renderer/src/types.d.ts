import type {
  ApiConnectionStatus,
  DesktopAuthStatus,
  DesktopLoginResult,
  DesktopStudent,
  DesktopStudentInput,
  DesktopStudentListQuery,
  DesktopStudentListResponse,
} from "../../shared/api";

declare global {
  interface Window {
    desktop: {
      getVersion: () => Promise<string>;
      checkApiHealth: () => Promise<ApiConnectionStatus>;
      login: (email: string, password: string) => Promise<DesktopLoginResult>;
      getAuthStatus: () => Promise<DesktopAuthStatus>;
      logout: () => Promise<DesktopAuthStatus>;
      listStudents: (query: DesktopStudentListQuery) => Promise<DesktopStudentListResponse>;
      createStudent: (input: DesktopStudentInput) => Promise<DesktopStudent>;
      updateStudent: (id: number, input: DesktopStudentInput) => Promise<DesktopStudent>;
      deactivateStudent: (id: number) => Promise<DesktopStudent>;
      onAuthExpired: (callback: () => void) => () => void;
    };
  }
}

export {};
