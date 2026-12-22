// Verification blueprint for Zombie Cave V3 Firestore rules (Dirty Dozen suite).
// Run against a Firestore emulator with @firebase/rules-unit-testing if installed locally.
export const DIRTY_DOZEN_CASES = [
  { id: 1, op: 'get', path: 'players/userA', as: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 2, op: 'update', path: 'players/userA', as: 'userB', payload: { coins: 999 }, expect: 'PERMISSION_DENIED' },
  { id: 3, op: 'list', path: 'players', as: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 4, op: 'create', path: 'players/userA', as: 'userA', payload: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { id: 5, op: 'create', path: 'players/userA', as: 'userA', payload: { userId: 'victim' }, expect: 'PERMISSION_DENIED' },
  { id: 6, op: 'create', path: 'players/userA', as: 'userA', payload: { createdAt: 1700000000 }, expect: 'PERMISSION_DENIED' },
  { id: 7, op: 'create', path: 'leaderboard/userA', as: 'userA', payload: { email: 'leak@example.com' }, expect: 'PERMISSION_DENIED' },
  { id: 8, op: 'update', path: 'leaderboard/userA', as: 'userB', payload: { kills: 5000 }, expect: 'PERMISSION_DENIED' },
  { id: 9, op: 'update', path: 'players/userA', as: 'userA', payload: { weapon: 'RocketLauncher' }, expect: 'PERMISSION_DENIED' },
  { id: 10, op: 'get', path: `players/${'x'.repeat(200)}`, as: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 11, op: 'update', path: 'players/userA', as: 'userA', payload: { weapons: ['Pistol', 'Shotgun', 'Sniper', 'AK-47', 'Extra'] }, expect: 'PERMISSION_DENIED' },
  { id: 12, op: 'update', path: 'players/userA', as: 'userA', payload: { coins: 99999999999 }, expect: 'PERMISSION_DENIED' },
] as const;
