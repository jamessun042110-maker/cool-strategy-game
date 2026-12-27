/** Left and right for a place between -1 and 1, so that nothing gets louder on its way across. */
export const sides = (pan: number): [number, number] => [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
