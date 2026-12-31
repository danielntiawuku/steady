import type { ExercisePhase, MealOption, MealSlot, Reminder, StrengthMove } from './types';

export const SCHEMA_VERSION = 1;
export const WEEKLY_ACTIVE_GOAL_MINUTES = 150;

export const APP_MOTTO = 'No starving, no guilt, just consistency.';

export const MEAL_SLOT_META: Record<
  MealSlot,
  {
    label: string;
    shortLabel: string;
    image: string;
    imageAlt: string;
    guidance: string;
  }
> = {
  breakfast: {
    label: 'Morning breakfast',
    shortLabel: 'Morning',
    image: '/images/meal-morning.jpg',
    imageAlt: 'Warm bowl of Tom Brown porridge with milk beside boiled eggs and sliced banana',
    guidance: 'Start gently after waking with a glass of water and a steady, moderate meal.',
  },
  lunch: {
    label: 'Balanced lunch',
    shortLabel: 'Lunch',
    image: '/images/meal-lunch.jpg',
    imageAlt: 'Steamed rice with seasoned chicken, carrots, broccoli, cucumber and tomatoes',
    guidance: 'Keep portions moderate and aim to include both protein and vegetables.',
  },
  supper: {
    label: 'Satisfying supper',
    shortLabel: 'Supper',
    image: '/images/meal-supper.jpg',
    imageAlt: 'Lightly stewed black-eyed beans with golden ripe plantain slices and fresh salad',
    guidance: 'Choose a satisfying but moderate homemade meal without skipping dinner.',
  },
};

export const MEAL_OPTIONS: MealOption[] = [
  // Morning
  {
    id: 'bf-tom-brown',
    slot: 'breakfast',
    name: 'Tom Brown with milk',
    portionNote: 'Moderate bowl',
    defaultProtein: true,
    defaultVegetables: false,
    tags: ['Warm', 'Filling'],
    description: 'Roasted maize porridge with a light pour of milk to keep energy steady through morning lectures.',
  },
  {
    id: 'bf-eggs-banana',
    slot: 'breakfast',
    name: '2 boiled eggs with a banana',
    portionNote: 'Simple & quick',
    defaultProtein: true,
    defaultVegetables: false,
    tags: ['Quick', 'Protein'],
    description: 'Easy to prep before class — steady protein paired with natural energy and fibre.',
  },
  {
    id: 'bf-eggs-bread',
    slot: 'breakfast',
    name: 'Eggs with a little bread',
    portionNote: 'Moderate portion',
    defaultProtein: true,
    defaultVegetables: false,
    tags: ['Everyday', 'Balanced'],
    description: 'Boiled or lightly cooked eggs with a modest slice or two of bread; go easy on oil or heavy spreads.',
  },

  // Lunch
  {
    id: 'ln-rice-eggs-veg',
    slot: 'lunch',
    name: 'Rice with eggs and vegetables',
    portionNote: 'Moderate plate',
    defaultProtein: true,
    defaultVegetables: true,
    tags: ['Budget-friendly', 'Balanced'],
    description: 'A dependable everyday meal combining steady carbs, egg protein, and colourful vegetables.',
  },
  {
    id: 'ln-rice-beans',
    slot: 'lunch',
    name: 'Rice with beans',
    portionNote: 'Moderate portion',
    defaultProtein: true,
    defaultVegetables: false,
    tags: ['Fibre-rich', 'Filling'],
    description: 'Classic campus favourite — add a side of fresh tomatoes, cucumber, or cabbage when available.',
  },
  {
    id: 'ln-rice-chicken-veg',
    slot: 'lunch',
    name: 'Rice with chicken and vegetables',
    portionNote: 'Moderate plate',
    defaultProtein: true,
    defaultVegetables: true,
    tags: ['Protein', 'Vegetables'],
    description: 'Lean protein with vegetables keeps you comfortably full through afternoon study sessions.',
  },
  {
    id: 'ln-beans-plantain',
    slot: 'lunch',
    name: 'Beans with plantain',
    portionNote: 'Moderate portion',
    defaultProtein: true,
    defaultVegetables: false,
    tags: ['Homemade', 'Satisfying'],
    description: 'Rich in plant protein and fibre — keep oil modest and enjoy a fresh side salad if you can.',
  },

  // Supper
  {
    id: 'sp-beans-plantain',
    slot: 'supper',
    name: 'Beans with ripe plantain',
    portionNote: 'Moderate evening portion',
    defaultProtein: true,
    defaultVegetables: false,
    tags: ['Comforting', 'Plant protein'],
    description: 'A warm, satisfying evening plate without going heavy on excess oil.',
  },
  {
    id: 'sp-rice-veg-eggs',
    slot: 'supper',
    name: 'Rice with vegetables and eggs',
    portionNote: 'Moderate plate',
    defaultProtein: true,
    defaultVegetables: true,
    tags: ['Light', 'Balanced'],
    description: 'Easy to cook in one evening with protein and greens to wind down gently.',
  },
  {
    id: 'sp-chicken-veg',
    slot: 'supper',
    name: 'Chicken with vegetables',
    portionNote: 'Moderate plate',
    defaultProtein: true,
    defaultVegetables: true,
    tags: ['High protein', 'Evening-friendly'],
    description: 'Simple, nourishing supper that satisfies hunger without feeling overly heavy before sleep.',
  },
  {
    id: 'sp-homemade',
    slot: 'supper',
    name: 'Other balanced homemade meal',
    portionNote: 'Moderate portion',
    defaultProtein: true,
    defaultVegetables: true,
    tags: ['Flexible', 'Homemade'],
    description: 'Whatever balanced meal is cooked at home — include protein, add vegetables, and eat until satisfied.',
  },
];

export const IMPORTANT_RULES: { title: string; detail: string }[] = [
  {
    title: 'No starving myself',
    detail: 'Hunger is not a progress sign. Eating enough helps protect your energy, mood, and focus for school.',
  },
  {
    title: 'No deliberately skipping meals',
    detail: 'Skipping breakfast or supper often leads to fatigue and late-night overeating. Keep meals steady.',
  },
  {
    title: 'No extremely tiny food portions',
    detail: 'Aim for moderate, satisfying plates rather than shrinking portions to extremes.',
  },
  {
    title: 'Limit excessive sugary foods and drinks',
    detail: 'Swap sugary drinks for plain or chilled water most days — chilled water is completely fine.',
  },
  {
    title: 'Eat balanced meals consistently',
    detail: 'Build meals around protein, vegetables, and everyday foods cooked with less excess oil.',
  },
  {
    title: 'Get enough sleep',
    detail: 'Good rest supports appetite signals, recovery from walking, and steady energy through lectures.',
  },
  {
    title: 'Be patient and consistent',
    detail: 'Real change takes weeks and months. Quiet everyday habits matter more than any single day.',
  },
];

export const EXERCISE_PHASES: ExercisePhase[] = [
  {
    id: 'phase-1-2',
    weeksLabel: 'Weeks 1–2',
    minWeek: 1,
    maxWeek: 2,
    walkingTarget: '15 min, 5 days a week',
    walkingMinutes: 15,
    walkingDaysPerWeek: 5,
    strengthDaysPerWeek: 2,
    strengthRounds: '1 round',
    defaultRounds: 1,
    guidance: 'Focus on showing up calmly. A relaxed 15-minute walk and one gentle home round builds the habit.',
  },
  {
    id: 'phase-3-4',
    weeksLabel: 'Weeks 3–4',
    minWeek: 3,
    maxWeek: 4,
    walkingTarget: '20 min, 5 days a week',
    walkingMinutes: 20,
    walkingDaysPerWeek: 5,
    strengthDaysPerWeek: 2,
    strengthRounds: '2 rounds',
    defaultRounds: 2,
    guidance: 'Add five extra minutes to your walks and repeat the strength round twice with unhurried rest between.',
  },
  {
    id: 'phase-5-8',
    weeksLabel: 'Weeks 5–8',
    minWeek: 5,
    maxWeek: 8,
    walkingTarget: '25–30 min, 5 days a week',
    walkingMinutes: 25,
    walkingDaysPerWeek: 5,
    strengthDaysPerWeek: 2,
    strengthRounds: '2–3 rounds',
    defaultRounds: 3,
    guidance: 'You are working right around 150 active minutes a week. Adjust briskness to match your energy.',
  },
];

export const STRENGTH_ROUND_MOVES: StrengthMove[] = [
  {
    id: 'chair-squats',
    name: 'Chair squats',
    reps: '8–10 reps',
    tip: 'Sit back softly until you lightly touch the chair, then stand tall with feet steady.',
  },
  {
    id: 'wall-pushups',
    name: 'Wall push-ups',
    reps: '8–10 reps',
    tip: 'Hands slightly wider than shoulders against a sturdy wall; lower chest smoothly and press back.',
  },
  {
    id: 'glute-bridges',
    name: 'Glute bridges',
    reps: '8–10 reps',
    tip: 'Lie on your back with knees bent, lift hips softly into a straight line, pause, and lower slowly.',
  },
  {
    id: 'march-spot',
    name: 'March on the spot',
    reps: '45–60 seconds',
    tip: 'Easy swinging arms and gentle knees — keep breathing smoothly to finish the round.',
  },
];

export const DEFAULT_REMINDERS: Reminder[] = [
  {
    id: 'rem-morning-water',
    type: 'morning_water',
    label: 'Morning water',
    description: 'Drink a glass of water right after waking up.',
    time: '06:45',
    enabled: true,
  },
  {
    id: 'rem-breakfast',
    type: 'breakfast',
    label: 'Breakfast',
    description: 'Enjoy a steady morning meal before lectures.',
    time: '07:30',
    enabled: true,
  },
  {
    id: 'rem-lunch',
    type: 'lunch',
    label: 'Lunch',
    description: 'Pause for a balanced plate with protein and vegetables.',
    time: '13:00',
    enabled: true,
  },
  {
    id: 'rem-exercise',
    type: 'exercise',
    label: 'Walk or gentle movement',
    description: '10–20 minutes of walking or home exercises.',
    time: '17:30',
    enabled: true,
  },
  {
    id: 'rem-supper',
    type: 'supper',
    label: 'Supper',
    description: 'Have a satisfying, moderate homemade meal.',
    time: '19:00',
    enabled: true,
  },
  {
    id: 'rem-stretch',
    type: 'stretch',
    label: 'Evening stretch',
    description: 'A few quiet minutes to loosen shoulders, hips, and back.',
    time: '20:30',
    enabled: false,
  },
  {
    id: 'rem-sleep',
    type: 'sleep',
    label: 'Wind down for sleep',
    description: 'Wrap up screens and aim for enough restful sleep.',
    time: '22:00',
    enabled: true,
  },
];

export const HEALTH_GUIDANCE_NOTE =
  'Speak with a doctor or registered dietitian before making diet or exercise changes if you are pregnant, breastfeeding, or living with a medical condition.';

export const SPOT_REDUCTION_NOTE =
  'Gentle note: Exercise cannot target fat from one spot alone. Waist measurements gradually ease as overall body fat lowers through steady meals, regular movement, water, and sleep.';

export const TARGET_WEIGHT_NOTE =
  'Weight is optional and there is no fixed target weight built into this app — a healthy weight depends on height, build, and overall health.';
