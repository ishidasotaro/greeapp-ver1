export type Role = "member" | "part_leader" | "admin";
export type MemberStatus = "active" | "on_leave" | "left";
export type EventType = "practice" | "concert" | "other";
export type AttendanceStatus = "present" | "absent" | "undecided" | "late" | "early_leave";

export type Part = {
  id: string;
  name: string;
  sort_order: number;
};

export type Profile = {
  id: string;
  name: string;
  name_kana: string;
  part_id: string | null;
  role: Role;
  status: MemberStatus;
  joined_on: string | null;
};

export type MemberContact = {
  profile_id: string;
  email: string | null;
  phone: string | null;
};

export type EventRow = {
  id: string;
  type: EventType;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  note: string | null;
  rsvp_deadline: string | null;
  target_part_id: string | null;
};

export type Attendance = {
  event_id: string;
  profile_id: string;
  status: AttendanceStatus;
  note: string | null;
  responded_at: string;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  target_part_id: string | null;
  published_at: string | null;
};

/** サーバーアクションの戻り値 */
export type ActionState = { error?: string; message?: string } | null;
