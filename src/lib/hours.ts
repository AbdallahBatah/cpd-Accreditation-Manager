/** Whole eligible minutes to CPD hours: only the final total is rounded, down to a quarter hour. */
export const cpdHours = (minutes: number[]) => Math.floor(minutes.reduce((a, b) => a + (b > 0 ? b : 0), 0) / 15) / 4;
