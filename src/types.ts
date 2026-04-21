export interface Fraction {
  numerator: number;
  denominator: number;
}

export interface Exercise {
  id: string;
  type: 'multiple-choice' | 'input' | 'visual' | 'comparison';
  question: string;
  options?: string[];
  answer: string;
  explanation: string;
  hint: string;
  context?: string;
  visualData?: {
    numerator: number;
    denominator: number;
  };
}

export interface UserState {
  level: number;
  xp: number;
  completedExercises: string[];
  streak: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}
