export type Role = 'admin' | 'house_officer' | 'faculty' | 'student';

export interface StudentProfile {
  id: number;
  student_number: string;
  full_name: string;
  course: string | null;
  year_level: number | null;
  house?: {
    assignment_id: number;
    house_id: number;
    house_name: string | null;
    assigned_at: string | null;
  };
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  officer_house_id: number | null;
  is_active: boolean;
  account_status: string | null;
  student: StudentProfile | null;
}

export interface TokenResponse {
  token: string;
  token_type: string;
  expires_at: string | null;
  user: User;
}