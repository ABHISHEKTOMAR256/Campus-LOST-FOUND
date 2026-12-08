import type { UserRole } from "@/types/domain";

export interface DemoAccountDef {
  key: string;
  defaultUid: string;
  email: string;
  password: string;
  name: string;
  registrationNumber: string;
  department: string;
  role: UserRole;
}

export const DEMO_ACCOUNTS: DemoAccountDef[] = [
  {
    key: "student_a",
    defaultUid: "demo-student-a",
    email: "student.owner@lpu-demo.edu.in",
    password: "DemoOwner@2026!",
    name: "Aarav Sharma (Demo Student A - Owner)",
    registrationNumber: "12304512",
    department: "B.Tech CSE (INT335 Prototype)",
    role: "student",
  },
  {
    key: "student_b",
    defaultUid: "demo-student-b",
    email: "student.finder@lpu-demo.edu.in",
    password: "DemoFinder@2026!",
    name: "Priya Verma (Demo Student B - Finder)",
    registrationNumber: "12308841",
    department: "B.Tech ECE (INT335 Prototype)",
    role: "student",
  },
  {
    key: "admin",
    defaultUid: "demo-admin",
    email: "admin.portal@lpu-demo.edu.in",
    password: "DemoAdmin@2026!",
    name: "Dr. Rajesh Kumar (Demo Portal Admin)",
    registrationNumber: "EMP-DEMO-01",
    department: "Campus Recovery Prototype Cell",
    role: "admin",
  },
  {
    key: "security",
    defaultUid: "demo-security",
    email: "security.desk@lpu-demo.edu.in",
    password: "DemoSecurity@2026!",
    name: "Vikram Singh (Demo Security Staff)",
    registrationNumber: "SEC-DEMO-04",
    department: "Prototype Collection Desk Staff",
    role: "security",
  },
];
