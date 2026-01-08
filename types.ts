
export type Language = 'en' | 'ko' | 'ru' | 'es' | 'ja' | 'zh';
export type Era = '1890s' | '1940s' | '1970s' | '1990s' | '2010s' | '2020s';
export type Difficulty = 'Very Easy' | 'Easy' | 'Normal' | 'Hard' | 'Very Hard';
export type BloodStatus = 'Pure-blood' | 'Half-blood' | 'Muggle-born';
export type EconomicClass = 'Noble' | 'Wealthy' | 'Middle Class' | 'Working Class';
export type House = 'Gryffindor' | 'Slytherin' | 'Ravenclaw' | 'Hufflepuff' | 'Unsorted';
export type MenuType = 'stats' | 'inventory' | 'relationships' | 'closet' | 'mirror' | 'money' | 'timetable' | 'journal' | 'homework' | 'map' | 'none';

export interface Stats {
  magicAttack: number;
  magicDefense: number;
  stamina: number;
  maxStamina: number;
  spellMastery: number;
  potionMaking: number;
  herbology: number;
  magicalCreatures: number;
  historyOfMagic: number;
  darkArtsResistance: number;
  charisma: number;
  empathy: number;
  luck: number;
}

export interface Relationship {
  name: string;
  type: string;
  friendship: number; // -1000 to 1000
  romance: number; // -1000 to 1000
  house: House;
  status: string;
  description: string;
}

export interface JournalEntry {
  id: string;
  type: 'personal' | 'auto';
  title: string;
  content: string;
  turn: number;
}

export interface Homework {
  id: string;
  subject: string;
  description: string;
  dueTurn: number;
  completed: boolean;
}

export interface GameState {
  language: Language;
  era: Era;
  difficulty: Difficulty;
  romanceMode: boolean;
  step: 'landing' | 'language' | 'intro' | 'setup_config' | 'era' | 'character_type' | 'canon_selection' | 'identity' | 'appearance' | 'background' | 'personality' | 'playing' | 'sorting';
  location: string;
  currentNPCs: string[];
  characterType: 'Custom' | 'Canon';
  profileImage?: string;
  character: {
    firstName: string;
    lastName: string;
    bloodStatus: BloodStatus;
    economicClass: EconomicClass;
    origin: string;
    personalGoal: string;
    appearance: {
      hairColor: string;
      eyeColor: string;
      hairStyle: string;
      height: string;
    };
  };
  stats: Stats;
  relationships: Relationship[];
  inventory: string[];
  house: House;
  housePoints: Record<Exclude<House, 'Unsorted'>, number>;
  money: { galleons: number; sickles: number; knuts: number; };
  currentDateTime: { 
    turn: number;
    timeOfDay: 'Morning' | 'Afternoon' | 'Evening' | 'Night'; 
  };
  history: { role: 'user' | 'model'; parts: { text: string }[]; }[];
  journal: JournalEntry[];
  homework: Homework[];
  currentImage?: string;
  currentMapImage?: string;
  activeMenu: MenuType;
  isSidebarOpen: boolean;
  sortingStep: 0;
  sortingAnswers: number[];
}
