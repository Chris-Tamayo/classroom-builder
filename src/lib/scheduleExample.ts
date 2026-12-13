import { ClassEntry, newId } from '@/types/schedule';

/** A realistic starter week so the tool is never an empty grid. Fresh ids on every call. */
const EXAMPLE: Omit<ClassEntry, 'id'>[] = [
  { name: 'Calculus II', instructor: 'Dr. Rivera', location: 'Science Hall 204', days: ['Mon', 'Wed', 'Fri'], startTime: '09:00', endTime: '09:50', color: '220 90% 56%' },
  { name: 'Intro to Psychology', instructor: 'Prof. Chen', location: 'Brooks 110', days: ['Tue', 'Thu'], startTime: '10:00', endTime: '11:15', color: '350 80% 55%' },
  { name: 'English Composition', instructor: 'Ms. Okafor', location: 'Humanities 3', days: ['Mon', 'Wed', 'Fri'], startTime: '11:00', endTime: '11:50', color: '160 84% 39%' },
  { name: 'Spanish 101', location: 'Language Lab', days: ['Tue', 'Thu'], startTime: '13:00', endTime: '14:15', color: '270 76% 53%' },
  { name: 'Chemistry Lab', instructor: 'Dr. Patel', location: 'Chem Bldg 12', days: ['Wed'], startTime: '14:00', endTime: '16:50', color: '38 92% 50%' },
];

export const exampleClasses = (): ClassEntry[] => EXAMPLE.map((c) => ({ ...c, id: newId() }));
