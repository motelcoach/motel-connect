export type AdminPreview = {
  label: string;
  url: string;
};

export type AdminKybItem = {
  id: string;
  fullName: string;
  email: string;
  motelName: string;
  abn: string | null;
  suburb: string | null;
  state: string | null;
  roomCount: number | null;
  kybStatus: string;
  rates: AdminPreview | null;
};

export type AdminManagerItem = {
  id: string;
  fullName: string;
  email: string;
  location: string;
  paygVerified: boolean;
  acicVerified: boolean;
  vevoVerified: boolean;
  bondable: boolean;
  previews: AdminPreview[];
};

export type AdminQuestion = {
  id: string;
  track: string;
  sortOrder: number;
  category: string;
  question: string;
  prepSeconds: number;
  maxAnswerSeconds: number;
  active: boolean;
};

export type AdminPrompt = {
  id: string;
  title: string;
  scenario: string;
  sortOrder: number;
  active: boolean;
};

export type AdminSoftwareRequest = {
  id: string;
  name: string;
  requesterEmail: string;
};

export type AdminQueues = {
  kyb: AdminKybItem[];
  managers: AdminManagerItem[];
  questions: AdminQuestion[];
  prompts: AdminPrompt[];
  promptActiveReady: boolean;
  software: AdminSoftwareRequest[];
};
