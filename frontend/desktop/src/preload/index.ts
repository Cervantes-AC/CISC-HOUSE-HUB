import { contextBridge, ipcRenderer } from "electron";
import type {
  ApiConnectionStatus,
  DesktopAuthStatus,
  DesktopHouse,
  DesktopHouseAssignment,
  DesktopHouseAssignmentInput,
  DesktopHouseAssignmentListResponse,
  DesktopHouseInput,
  DesktopHouseListResponse,
  DesktopLoginResult,
  DesktopStudent,
  DesktopStudentInput,
  DesktopStudentListQuery,
  DesktopStudentListResponse,
} from "../shared/api";

contextBridge.exposeInMainWorld(
  "desktop",
  Object.freeze({
    getVersion: () => ipcRenderer.invoke("app:get-version") as Promise<string>,
    checkApiHealth: () =>
      ipcRenderer.invoke("api:health-check") as Promise<ApiConnectionStatus>,
    login: (email: string, password: string) =>
      ipcRenderer.invoke("auth:login", { email, password }) as Promise<DesktopLoginResult>,
    getAuthStatus: () =>
      ipcRenderer.invoke("auth:status") as Promise<DesktopAuthStatus>,
    logout: () =>
      ipcRenderer.invoke("auth:logout") as Promise<DesktopAuthStatus>,
    listStudents: (query: DesktopStudentListQuery) =>
      ipcRenderer.invoke("students:list", query) as Promise<DesktopStudentListResponse>,
    createStudent: (input: DesktopStudentInput) =>
      ipcRenderer.invoke("students:create", input) as Promise<DesktopStudent>,
    updateStudent: (id: number, input: DesktopStudentInput) =>
      ipcRenderer.invoke("students:update", id, input) as Promise<DesktopStudent>,
    deactivateStudent: (id: number) =>
      ipcRenderer.invoke("students:deactivate", id) as Promise<DesktopStudent>,
    listHouses: (page: number) =>
      ipcRenderer.invoke("houses:list", page) as Promise<DesktopHouseListResponse>,
    createHouse: (input: DesktopHouseInput) =>
      ipcRenderer.invoke("houses:create", input) as Promise<DesktopHouse>,
    updateHouse: (id: number, input: DesktopHouseInput) =>
      ipcRenderer.invoke("houses:update", id, input) as Promise<DesktopHouse>,
    deleteHouse: (id: number) =>
      ipcRenderer.invoke("houses:delete", id) as Promise<void>,
    listStudentAssignments: (studentId: number) =>
      ipcRenderer.invoke("assignments:list", studentId) as Promise<DesktopHouseAssignmentListResponse>,
    assignHouse: (input: DesktopHouseAssignmentInput) =>
      ipcRenderer.invoke("assignments:create", input) as Promise<DesktopHouseAssignment>,
    onAuthExpired: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("auth:expired", handler);
      return () => ipcRenderer.removeListener("auth:expired", handler);
    },
  }),
);
