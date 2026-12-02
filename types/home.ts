export type ActivityWeight = 'quick' | 'standard' | 'major';

export type HomeMode = 'home' | 'work';

export type ChecklistItem = {
  id: string;
  title: string;
  completed: boolean;
  weight: ActivityWeight;
};

export type DailyRecord = {
  date: string;
  startedAt: string;
  homeItems: ChecklistItem[];
  workItems: ChecklistItem[];
  homeScore: number;
  workScore: number;
  compositeScore: number;
  completedAt: string | null;
};
