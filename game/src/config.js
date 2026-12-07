// Golazo Arena — shared constants for the pitch, the players and the match.
// Everything is measured in world units: the pitch is 1000 x 640, centred on
// (0, 0), Azure FC attack the right-hand goal and Crimson Utd the left one.

export const PITCH_W = 1000;
export const PITCH_H = 640;
export const GOAL_MOUTH = 128; // the gap between the posts
export const GOAL_DEPTH = 30; // how far the net reaches behind the line
export const BOX_W = 150; // penalty box depth
export const BOX_H = 340; // penalty box width
export const SIX_W = 58; // six-yard box depth
export const SIX_H = 180; // six-yard box width

export const PLAYER_R = 13;
export const BALL_R = 7;
export const PLAYER_SPEED = 196;
export const SPRINT_SPEED = 262;
export const PLAYER_ACCEL = 900;
export const BALL_FRICTION = 0.55; // fraction of speed kept per second is exp(-this)
export const TRAP_RADIUS = 17;
export const TACKLE_RADIUS = 13;

export const MATCH_SECONDS = 180; // one three-minute match, then full time
export const KICKOFF_PAUSE = 1.15; // seconds the teams hold before play resumes
export const GOAL_PAUSE = 2.8; // seconds of celebration after a goal
export const DEADBALL_PAUSE = 0.55; // throw-ins, corners and goal kicks

export const TEAM_AZURE = 0;
export const TEAM_CRIMSON = 1;

export const TEAMS = [
  {
    name: 'AZURE FC',
    short: 'AZU',
    kit: '#2f6df6',
    kitDark: '#1c49b8',
    trim: '#ffffff',
    skin: '#f2c79b',
  },
  {
    name: 'CRIMSON UTD',
    short: 'CRI',
    kit: '#e63b3b',
    kitDark: '#b32424',
    trim: '#ffffff',
    skin: '#c68863',
  },
];

// Formation in each team's own half, written for the side attacking right;
// the world mirrors x for the team attacking left. Slot order: keeper, two
// defenders, a midfielder, a striker.
export const FORMATION = [
  { x: -462, y: 0, role: 'GK' },
  { x: -322, y: -148, role: 'DF' },
  { x: -322, y: 148, role: 'DF' },
  { x: -158, y: -6, role: 'MF' },
  { x: -56, y: 26, role: 'FW' },
];
